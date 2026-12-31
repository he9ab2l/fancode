import { afterEach, describe, expect, it, vi } from 'vitest'
import { initialProblems } from '../lib/data'
import { checkBackendHealth, executeCode, resolveCompilerCommand } from './execution'

describe('execution service', () => {
  const sample = initialProblems[0]

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('编译器命令归一化不会产出 gcc++ 或 g++++', () => {
    expect(resolveCompilerCommand('GCC 14', 'C++20', '-O2')).toBe('g++ -std=c++20 -O2 main.cpp')
    expect(resolveCompilerCommand('Clang 19', 'C++17', '-O2 -Wall')).toBe('clang++ -std=c++17 -O2 -Wall main.cpp')
    expect(resolveCompilerCommand('g++', 'C++20', '')).toBe('g++ -std=c++20 main.cpp')
    expect(resolveCompilerCommand('clang++', 'C++20', '-O2')).toBe('clang++ -std=c++20 -O2 main.cpp')
  })

  it('空源码与语法错误会真实判为预检失败', async () => {
    const emptyRes = await executeCode(
      {
        problemId: sample.id,
        code: '   ',
        language: 'C++20',
        compiler: 'Clang 19',
        flags: '-O2',
        timeLimitMs: 1000,
        memLimitMb: 256,
        cases: sample.cases,
      },
      { mode: 'local-browser', apiBaseUrl: '' },
    )
    expect(emptyRes.compileOk).toBe(false)
    expect(emptyRes.mode).toBe('local-preview')
    expect(emptyRes.passed).toBe(0)

    const unclosedRes = await executeCode(
      {
        problemId: sample.id,
        code: 'int main() { return 0;',
        language: 'C++20',
        compiler: 'Clang 19',
        flags: '-O2',
        timeLimitMs: 1000,
        memLimitMb: 256,
        cases: sample.cases,
      },
      { mode: 'local-browser', apiBaseUrl: '' },
    )
    expect(unclosedRes.compileOk).toBe(false)
    expect(unclosedRes.stderr).toContain('大括号')
  })

  it('语法预检通过时不伪造通过结果，只把目标用例标为 skipped', async () => {
    const res = await executeCode(
      {
        problemId: sample.id,
        code: sample.files[0].content,
        language: sample.standard,
        compiler: sample.compiler,
        flags: sample.flags,
        timeLimitMs: sample.timeLimitMs,
        memLimitMb: sample.memLimitMb,
        cases: sample.cases,
        singleCaseId: sample.cases[0].id,
      },
      { mode: 'local-browser', apiBaseUrl: '' },
    )
    expect(res.compileOk).toBe(true)
    expect(res.verified).toBe(false)
    expect(res.total).toBe(1)
    expect(res.passed).toBe(0)
    expect(res.ms).toBe(0)
    expect(res.stdout).toBe('')
    expect(res.caseResults).toEqual([{ caseId: sample.cases[0].id, status: 'skipped', actual: '—', ms: 0, mem: '—' }])
    expect(res.notice).toContain('未执行任何用例')
  })

  it('不指定 singleCaseId 时覆盖全部用例，且一条都不判通过', async () => {
    const res = await executeCode(
      {
        problemId: sample.id,
        code: sample.files[0].content,
        language: sample.standard,
        compiler: sample.compiler,
        flags: sample.flags,
        timeLimitMs: sample.timeLimitMs,
        memLimitMb: sample.memLimitMb,
        cases: sample.cases,
      },
      { mode: 'local-browser', apiBaseUrl: '' },
    )
    expect(res.total).toBe(sample.cases.length)
    expect(res.passed).toBe(0)
    expect(res.caseResults).toHaveLength(sample.cases.length)
    expect(res.caseResults.every((c) => c.status === 'skipped')).toBe(true)
  })

  it('api-server 模式与健康检查正确处理正常响应与异常', async () => {
    const localHealth = await checkBackendHealth({ mode: 'local-browser', apiBaseUrl: '' })
    expect(localHealth.ok).toBe(true)

    const emptyUrlHealth = await checkBackendHealth({ mode: 'api-server', apiBaseUrl: '   ' })
    expect(emptyUrlHealth.ok).toBe(false)

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, statusText: 'clang++ ready', compilers: ['clang++'] }), { status: 200 }),
    )
    const remoteHealth = await checkBackendHealth({
      mode: 'api-server',
      apiBaseUrl: 'http://127.0.0.1:3456/',
      apiToken: 'tok-health-secret',
    })
    expect(remoteHealth.ok).toBe(true)
    expect(remoteHealth.compilers).toEqual(['clang++'])
    expect((fetchSpy.mock.calls[0]?.[1]?.headers as Record<string, string>)?.Authorization).toBe('Bearer tok-health-secret')

    fetchSpy.mockResolvedValueOnce(new Response(JSON.stringify({ ok: false }), { status: 401 }))
    const unauthorizedHealth = await checkBackendHealth({
      mode: 'api-server',
      apiBaseUrl: 'http://127.0.0.1:3456',
      apiToken: 'tok-wrong-secret',
    })
    expect(unauthorizedHealth.ok).toBe(false)
    expect(unauthorizedHealth.statusText).toContain('401')
    expect(unauthorizedHealth.statusText).not.toContain('tok-wrong-secret')

    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          mode: 'api-server',
          compileOk: true,
          compileCommand: 'clang++ -std=c++20 -O2 main.cpp',
          diagnostics: [],
          stdout: '[0, 1]',
          stderr: '',
          passed: 1,
          total: 1,
          ms: 4,
          mem: '2.1 MB',
          caseResults: [{ caseId: sample.cases[0].id, status: 'pass', actual: '[0, 1]', ms: 4, mem: '2.1 MB' }],
          notice: '',
        }),
        { status: 200 },
      ),
    )

    const apiRes = await executeCode(
      {
        problemId: sample.id,
        code: sample.files[0].content,
        language: sample.standard,
        compiler: 'Clang 19',
        flags: '-O2',
        timeLimitMs: 1000,
        memLimitMb: 256,
        cases: [sample.cases[0]],
      },
      { mode: 'api-server', apiBaseUrl: 'http://127.0.0.1:3456', apiToken: 'tok-exec-secret' },
    )
    expect(apiRes.verified).toBe(true)
    expect(apiRes.passed).toBe(1)
    expect(apiRes.caseResults[0].status).toBe('pass')
    expect((fetchSpy.mock.calls[2]?.[1]?.headers as Record<string, string>)?.Authorization).toBe('Bearer tok-exec-secret')
  })
})
