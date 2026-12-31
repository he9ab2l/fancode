import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_CONFIG } from '../core/config'
import { checkBackendHealth, executeCode, resolveCompilerCommand } from './execution'

describe('execution service', () => {
  it('resolves multi-language commands cleanly', () => {
    expect(resolveCompilerCommand('g++', 'cpp', '-O2', 'main.cpp')).toBe('g++ -std=c++20 -O2 main.cpp')
    expect(resolveCompilerCommand('', 'python', '', 'lis.py')).toBe('python3 lis.py')
    expect(resolveCompilerCommand('', 'rust', '', 'main.rs')).toBe('rustc main.rs')
    expect(resolveCompilerCommand('', 'go', '', 'main.go')).toBe('go run main.go')
  })

  it('honestly marks local preview mode as verified: false', async () => {
    const res = await executeCode(
      {
        problemId: 'p1',
        code: 'int main() { return 0; }',
        language: 'cpp',
        compiler: 'g++',
        flags: '-O2',
        timeLimitMs: 2000,
        memLimitMb: 256,
        cases: [{ id: 'c1', name: 's1', input: '', expect: '' }],
      },
      DEFAULT_CONFIG.backend,
    )
    expect(res.verified).toBe(false)
    expect(res.compileOk).toBe(true)
    expect(res.caseResults[0].status).toBe('skipped')
  })

  it('attaches Bearer token for health check and execute calls in api-server mode', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true, statusText: 'ok' }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            compileOk: true,
            passed: 1,
            total: 1,
            ms: 12,
            mem: '4 MB',
            stdout: '0 1',
            stderr: '',
            caseResults: [{ caseId: 'c1', status: 'pass', actual: '0 1', ms: 12, mem: '4 MB' }],
          }),
          { status: 200 },
        ),
      )

    try {
      const backend = {
        mode: 'api-server' as const,
        apiBaseUrl: 'http://127.0.0.1:3456',
        apiToken: 'tok-xyz',
      }
      const health = await checkBackendHealth(backend)
      expect(health.ok).toBe(true)
      expect((fetchSpy.mock.calls[0][1]?.headers as Record<string, string>).Authorization).toBe(
        'Bearer tok-xyz',
      )

      const run = await executeCode(
        {
          problemId: 'p1',
          code: 'int main() {}',
          language: 'cpp',
          compiler: 'g++',
          flags: '-O2',
          timeLimitMs: 2000,
          memLimitMb: 256,
          cases: [{ id: 'c1', name: 's1', input: '1', expect: '0 1' }],
        },
        backend,
      )
      expect(run.verified).toBe(true)
      expect(run.passed).toBe(1)
      expect((fetchSpy.mock.calls[1][1]?.headers as Record<string, string>).Authorization).toBe(
        'Bearer tok-xyz',
      )
    } finally {
      fetchSpy.mockRestore()
    }
  })

  it('normalizes runOk, timedOut, exitCode and forwards runMode: stdin', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          compileOk: true,
          runOk: false,
          timedOut: true,
          exitCode: 1,
          passed: 0,
          total: 0,
          ms: 251,
          stdout: '',
          stderr: '运行超时',
          caseResults: [],
          notice: '运行超时（>250 ms）',
        }),
        { status: 200 },
      ),
    )

    try {
      const backend = {
        mode: 'api-server' as const,
        apiBaseUrl: 'http://127.0.0.1:3456',
        apiToken: 'tok-xyz',
      }
      const res = await executeCode(
        {
          problemId: 'p1',
          code: 'int main() { while (true) {} }',
          language: 'cpp',
          compiler: 'g++',
          flags: '-O2',
          timeLimitMs: 250,
          memLimitMb: 256,
          runMode: 'stdin',
          stdin: 'hello',
          cases: [{ id: 'c1', name: 's1', input: '1', expect: '2' }],
        },
        backend,
      )
      expect(res.compileOk).toBe(true)
      expect(res.runOk).toBe(false)
      expect(res.timedOut).toBe(true)
      expect(res.exitCode).toBe(1)
      expect(res.total).toBe(0)
      const body = JSON.parse(String(fetchSpy.mock.calls[0][1]?.body)) as { runMode?: string }
      expect(body.runMode).toBe('stdin')
    } finally {
      fetchSpy.mockRestore()
    }
  })
})
