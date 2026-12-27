// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { AddressInfo } from 'node:net'
// @ts-expect-error ESM server modules are plain JS
import { createFancodeServer } from './index.mjs'
// @ts-expect-error ESM server modules are plain JS
import { executeCppRequest, probeEnvironment, sanitizeRelativePath } from './runner.mjs'

describe('本地 C/C++ 编译运行服务（F1 & F2）', () => {
  it('probeEnvironment 能探测到本机 g++ / clang++', async () => {
    const health = await probeEnvironment()
    expect(health.ok).toBe(true)
    expect(Array.isArray(health.compilers)).toBe(true)
    expect(health.compilers.length).toBeGreaterThan(0)
  })

  it('sanitizeRelativePath 拦截路径穿越与绝对路径', () => {
    expect(sanitizeRelativePath('src/main.cpp')).toBe('src/main.cpp')
    expect(sanitizeRelativePath('../etc/passwd')).toBeNull()
    expect(sanitizeRelativePath('/etc/passwd')).toBeNull()
    expect(sanitizeRelativePath('a/../../b.cpp')).toBeNull()
    expect(sanitizeRelativePath('src\\main.cpp')).toBeNull()
  })

  it('能真实编译运行单文件 C++ 并比对通过/失败用例', async () => {
    const code = [
      '#include <iostream>',
      'using namespace std;',
      'int main() {',
      '  int a, b;',
      '  if (cin >> a >> b) cout << (a + b) << "\\n";',
      '  return 0;',
      '}',
    ].join('\n')

    const res = await executeCppRequest({
      problemId: 'test-add',
      code,
      language: 'C++20',
      compiler: 'GCC 14',
      flags: '-O2 -Wall',
      timeLimitMs: 1500,
      memLimitMb: 256,
      cases: [
        { id: 'c1', label: '样例 1', input: '3 4\n', expect: '7' },
        { id: 'c2', label: '样例 2', input: '10 20\n', expect: '99' },
      ],
    })

    expect(res.mode).toBe('api-server')
    expect(res.verified).toBe(true)
    expect(res.compileOk).toBe(true)
    expect(res.passed).toBe(1)
    expect(res.total).toBe(2)
    expect(res.caseResults[0]).toMatchObject({ caseId: 'c1', status: 'pass', actual: '7' })
    expect(res.caseResults[1]).toMatchObject({ caseId: 'c2', status: 'fail', actual: '30' })
  }, 15000)

  it('F2：支持多文件与自定义头文件 #include "helper.h" 联编', async () => {
    const res = await executeCppRequest({
      problemId: 'test-multi',
      entryFile: 'src/main.cpp',
      code: '',
      files: [
        { path: 'src/helper.h', content: '#pragma once\nint mul2(int x);\n' },
        { path: 'src/helper.cpp', content: '#include "helper.h"\nint mul2(int x) { return x * 2; }\n' },
        {
          path: 'src/main.cpp',
          content:
            '#include <iostream>\n#include "helper.h"\nint main(){ int x; std::cin >> x; std::cout << mul2(x) << "\\n"; return 0; }\n',
        },
      ],
      language: 'C++20',
      compiler: 'GCC 14',
      flags: '-O2',
      timeLimitMs: 1500,
      memLimitMb: 256,
      cases: [{ id: 'c1', label: '联编样例', input: '21\n', expect: '42' }],
    })

    expect(res.compileOk).toBe(true)
    expect(res.verified).toBe(true)
    expect(res.passed).toBe(1)
    expect(res.caseResults[0].actual).toBe('42')
  })

  it('编译报错时返回结构化 diagnostics 与 compileOk: false', async () => {
    const res = await executeCppRequest({
      problemId: 'test-ce',
      code: 'int main() { int x = ; return 0; }',
      language: 'C++20',
      compiler: 'GCC 14',
      flags: '',
      timeLimitMs: 1000,
      memLimitMb: 256,
      cases: [{ id: 'c1', label: '样例 1', input: '', expect: '' }],
    })

    expect(res.compileOk).toBe(false)
    expect(res.verified).toBe(true)
    expect(res.diagnostics.length).toBeGreaterThan(0)
    expect(res.passed).toBe(0)
  })

  it('死循环会被超时强制终止并返回 TLE，未授权编译参数会被拦截', async () => {
    const badFlagRes = await executeCppRequest({
      problemId: 'test-flag',
      code: 'int main() { return 0; }',
      language: 'C++20',
      compiler: 'GCC 14',
      flags: '-O2 -Wl,--evil',
      timeLimitMs: 1000,
      memLimitMb: 256,
      cases: [],
    })
    expect(badFlagRes.compileOk).toBe(false)
    expect(badFlagRes.stderr).toContain('白名单')

    const tleRes = await executeCppRequest({
      problemId: 'test-tle',
      code: 'int main() { while (true) {} return 0; }',
      language: 'C++20',
      compiler: 'GCC 14',
      flags: '-O0',
      timeLimitMs: 250,
      memLimitMb: 256,
      stdin: '',
      cases: [],
    })
    expect(tleRes.compileOk).toBe(true)
    expect(tleRes.stderr).toContain('超时')
  })
})

describe('HTTP 服务端路由集成测试', () => {
  let server: ReturnType<typeof createFancodeServer>
  let baseUrl = ''

  beforeAll(async () => {
    server = createFancodeServer()
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo
        baseUrl = `http://127.0.0.1:${addr.port}`
        resolve()
      })
    })
  })

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()))
  })

  it('GET /api/health 与 POST /api/execute 端到端通过', async () => {
    const healthRes = await fetch(`${baseUrl}/api/health`)
    expect(healthRes.status).toBe(200)
    const health = (await healthRes.json()) as { ok: boolean; compilers: string[] }
    expect(health.ok).toBe(true)
    expect(health.compilers.length).toBeGreaterThan(0)

    const execRes = await fetch(`${baseUrl}/api/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        problemId: 'pg',
        code: '#include <iostream>\nint main(){ std::string s; std::cin >> s; std::cout << "hi " << s; }\n',
        language: 'C++20',
        compiler: 'GCC 14',
        flags: '-O2',
        timeLimitMs: 1000,
        memLimitMb: 256,
        stdin: 'fancode',
        cases: [],
      }),
    })
    expect(execRes.status).toBe(200)
    const data = (await execRes.json()) as { compileOk: boolean; stdout: string; verified: boolean }
    expect(data.verified).toBe(true)
    expect(data.compileOk).toBe(true)
    expect(data.stdout).toBe('hi fancode')
  })

  it('CORS 校验允许本地回环来源与 OPTIONS 预检，拒绝外部站点来源', async () => {
    const preflight = await fetch(`${baseUrl}/api/execute`, {
      method: 'OPTIONS',
      headers: { Origin: 'http://127.0.0.1:5181' },
    })
    expect(preflight.status).toBe(204)
    expect(preflight.headers.get('access-control-allow-origin')).toBe('http://127.0.0.1:5181')
    expect(preflight.headers.get('access-control-allow-methods')).toContain('POST')

    const noOrigin = await fetch(`${baseUrl}/api/health`)
    expect(noOrigin.status).toBe(200)
    expect(noOrigin.headers.get('access-control-allow-origin')).toBe('*')

    const blocked = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://evil.example.com' },
    })
    expect(blocked.status).toBe(403)
  })
})
