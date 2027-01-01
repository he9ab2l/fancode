// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { request as httpRequest } from 'node:http'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
// @ts-expect-error ESM server modules are plain JS
import { createFancodeServer } from './index.mjs'
// @ts-expect-error ESM server modules are plain JS
import {
  executeCppRequest,
  executeRequest,
  probeEnvironment,
  sanitizeRelativePath,
  stageWorkspaceFiles,
} from './runner.mjs'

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
  })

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
    expect(tleRes.runOk).toBe(false)
    expect(tleRes.timedOut).toBe(true)
    expect(tleRes.stderr).toContain('超时')
  })

  it('runMode 为 stdin 时即使存在测试用例也仅使用自定义 stdin 执行一次，并返回 runOk/exitCode', async () => {
    const code = [
      '#include <iostream>',
      '#include <string>',
      'int main() {',
      '  std::string a, b;',
      '  std::getline(std::cin, a);',
      '  std::getline(std::cin, b);',
      '  std::cout << a << "|" << b;',
      '  return 0;',
      '}',
    ].join('\n')

    const res = await executeCppRequest({
      problemId: 'test-stdin-mode',
      code,
      language: 'C++20',
      compiler: 'GCC 14',
      flags: '-O2',
      timeLimitMs: 1500,
      memLimitMb: 256,
      runMode: 'stdin',
      stdin: 'line-one\nline-two\n',
      cases: [{ id: 'c1', label: '样例 1', input: 'ignored\n', expect: 'ignored' }],
    })

    expect(res.compileOk).toBe(true)
    expect(res.runOk).toBe(true)
    expect(res.timedOut).toBe(false)
    expect(res.exitCode).toBe(0)
    expect(res.total).toBe(0)
    expect(res.caseResults).toEqual([])
    expect(res.stdout).toBe('line-one|line-two')

    const pyStdinRes = await executeRequest({
      problemId: 'test-py-stdin',
      code: 'import sys\nprint("echo:" + sys.stdin.read().strip())\n',
      language: 'python',
      entryFile: 'main.py',
      timeLimitMs: 1500,
      memLimitMb: 256,
      runMode: 'stdin',
      stdin: 'custom-py',
      cases: [{ id: 'c1', label: '样例 1', input: 'case-input', expect: 'echo:case-input' }],
    })
    expect(pyStdinRes.compileOk).toBe(true)
    expect(pyStdinRes.runOk).toBe(true)
    expect(pyStdinRes.total).toBe(0)
    expect(pyStdinRes.stdout.trim()).toBe('echo:custom-py')
  })

  it('单文件运行期非零退出返回 compileOk: true、runOk: false、timedOut: false 与具体 exitCode', async () => {
    const res = await executeCppRequest({
      problemId: 'test-re',
      code: '#include <iostream>\nint main() { std::cerr << "boom\\n"; return 42; }\n',
      language: 'C++20',
      compiler: 'GCC 14',
      flags: '-O0',
      timeLimitMs: 1500,
      memLimitMb: 256,
      runMode: 'stdin',
      stdin: '',
      cases: [],
    })

    expect(res.compileOk).toBe(true)
    expect(res.runOk).toBe(false)
    expect(res.timedOut).toBe(false)
    expect(res.exitCode).toBe(42)
    expect(res.stderr).toContain('boom')
  })
})

describe('stageWorkspaceFiles 与非 C++ 语言分发', () => {
  it('合法多文件会按相对路径落盘，并保留入口与源文件列表', async () => {
    const workDir = await mkdtemp(join(tmpdir(), 'fancode-stage-test-'))
    try {
      const staged = await stageWorkspaceFiles(
        workDir,
        {
          entryFile: 'src/main.txt',
          code: 'fallback',
          files: [
            { path: 'src/main.txt', content: 'hello' },
            { path: 'data/extra.txt', content: 'extra' },
          ],
        },
        { defaultEntry: 'main.txt', compileCommandLabel: 'node' },
      )
      expect(staged.ok).toBe(true)
      expect(staged.errorResult).toBeNull()
      expect(staged.safeEntry).toBe('src/main.txt')
      expect(staged.sourceFiles).toEqual(['src/main.txt', 'data/extra.txt'])
      expect(await readFile(join(workDir, 'src/main.txt'), 'utf8')).toBe('hello')
      expect(await readFile(join(workDir, 'data/extra.txt'), 'utf8')).toBe('extra')
    } finally {
      await rm(workDir, { recursive: true, force: true }).catch(() => {})
    }
  })

  it('未提供 files 时会将 req.code 写入 safeEntry', async () => {
    const workDir = await mkdtemp(join(tmpdir(), 'fancode-stage-test-'))
    try {
      const staged = await stageWorkspaceFiles(
        workDir,
        { entryFile: 'custom/app.txt', code: 'single code' },
        { defaultEntry: 'main.txt', compileCommandLabel: 'node' },
      )
      expect(staged.ok).toBe(true)
      expect(staged.safeEntry).toBe('custom/app.txt')
      expect(staged.sourceFiles).toEqual(['custom/app.txt'])
      expect(await readFile(join(workDir, 'custom/app.txt'), 'utf8')).toBe('single code')
    } finally {
      await rm(workDir, { recursive: true, force: true }).catch(() => {})
    }
  })

  it('非法路径与路径穿越会被拦截并返回 errorResult', async () => {
    const workDir = await mkdtemp(join(tmpdir(), 'fancode-stage-test-'))
    try {
      for (const badPath of ['../evil.txt', '/etc/passwd', 'a/../../b.txt', 'src\\evil.txt']) {
        const staged = await stageWorkspaceFiles(
          workDir,
          { files: [{ path: badPath, content: 'x' }] },
          { defaultEntry: 'main.txt', compileCommandLabel: 'node', targetCases: [{ id: 'c1' }] },
        )
        expect(staged.ok).toBe(false)
        expect(staged.errorResult).not.toBeNull()
        expect(staged.errorResult.compileOk).toBe(false)
        expect(staged.errorResult.stderr).toContain('非法文件路径')
        expect(staged.errorResult.total).toBe(1)
      }
    } finally {
      await rm(workDir, { recursive: true, force: true }).catch(() => {})
    }
  })

  it('collectSources 只收集匹配的源文件，没有源文件时回退写入 req.code', async () => {
    const workDir = await mkdtemp(join(tmpdir(), 'fancode-stage-test-'))
    try {
      const staged = await stageWorkspaceFiles(
        workDir,
        {
          entryFile: 'src/main.cpp',
          code: 'int main(){return 0;}',
          files: [{ path: 'src/helper.h', content: '#pragma once' }],
        },
        {
          defaultEntry: 'main.cpp',
          compileCommandLabel: 'g++ -std=c++20',
          targetCases: [],
          collectSources: (rel: string) => /\.(cpp|cc|cxx)$/.test(rel),
        },
      )
      expect(staged.ok).toBe(true)
      expect(staged.sourceFiles).toEqual(['src/main.cpp'])
      expect(await readFile(join(workDir, 'src/main.cpp'), 'utf8')).toBe('int main(){return 0;}')
    } finally {
      await rm(workDir, { recursive: true, force: true }).catch(() => {})
    }
  })

  it('executeRequest 按语言分发表执行 javascript 与 python', async () => {
    const jsRes = await executeRequest({
      language: 'javascript',
      code: 'import { readFileSync } from "node:fs";\nconst [a, b] = readFileSync(0, "utf8").trim().split(/\\s+/).map(Number);\nconsole.log(a * b);\n',
      timeLimitMs: 1500,
      cases: [
        { id: 'c1', input: '3 4\n', expect: '12' },
        { id: 'c2', input: '5 6\n', expect: '30' },
      ],
    })
    expect(jsRes.compileOk).toBe(true)
    expect(jsRes.passed).toBe(2)
    expect(jsRes.total).toBe(2)
    expect(jsRes.compileCommand).toBe('node main.mjs')

    const pyRes = await executeRequest({
      language: 'python',
      code: 'import sys\na, b = map(int, sys.stdin.read().split())\nprint(a + b)\n',
      timeLimitMs: 1500,
      cases: [
        { id: 'c1', input: '2 3\n', expect: '5' },
        { id: 'c2', input: '10 20\n', expect: '30' },
      ],
    })
    expect(pyRes.compileOk).toBe(true)
    expect(pyRes.passed).toBe(2)
    expect(pyRes.total).toBe(2)
    expect(pyRes.compileCommand).toBe('python3 main.py')
  })
})

function sendRawHttpRequest(options: {
  port: number
  method: string
  path: string
  headers?: Record<string, string>
  body?: string
}): Promise<{ statusCode: number; headers: Record<string, string | string[] | undefined>; body: string }> {
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      {
        hostname: '127.0.0.1',
        port: options.port,
        method: options.method,
        path: options.path,
        headers: options.headers,
      },
      (res) => {
        const chunks: Buffer[] = []
        res.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)))
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          })
        })
      },
    )
    req.on('error', reject)
    if (options.body) req.write(options.body)
    req.end()
  })
}

describe('HTTP 服务端路由与安全边界集成测试', () => {
  let server: ReturnType<typeof createFancodeServer> & { apiToken: string }
  let baseUrl = ''
  let port = 0
  let authHeader: Record<string, string> = {}

  beforeAll(async () => {
    server = createFancodeServer()
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo
        port = addr.port
        baseUrl = `http://127.0.0.1:${port}`
        authHeader = { Authorization: `Bearer ${server.apiToken}` }
        resolve()
      })
    })
  })

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()))
  })

  it('启动时生成高熵随机令牌，并允许携带正确 Bearer 令牌与 JSON 头的请求通过', async () => {
    expect(server.apiToken).toMatch(/^[0-9a-f]{64}$/)

    const healthRes = await fetch(`${baseUrl}/api/health`, {
      headers: {
        Origin: 'http://127.0.0.1:5180',
        ...authHeader,
      },
    })
    expect(healthRes.status).toBe(200)
    expect(healthRes.headers.get('access-control-allow-origin')).toBe('http://127.0.0.1:5180')
    expect(healthRes.headers.get('access-control-allow-private-network')).toBeNull()
    const health = (await healthRes.json()) as { ok: boolean; compilers: string[] }
    expect(health.ok).toBe(true)
    expect(health.compilers.length).toBeGreaterThan(0)

    const execRes = await fetch(`${baseUrl}/api/execute`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        Origin: 'http://127.0.0.1:5180',
        ...authHeader,
      },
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

  it('缺少或错误 Bearer 令牌时拒绝 /api/health、/api/execute 与 /api/ai/chat（HTTP 401）', async () => {
    const noAuthHealth = await fetch(`${baseUrl}/api/health`)
    expect(noAuthHealth.status).toBe(401)
    expect(noAuthHealth.headers.get('access-control-allow-origin')).toBeNull()
    expect(noAuthHealth.headers.get('access-control-allow-private-network')).toBeNull()

    const wrongAuthHealth = await fetch(`${baseUrl}/api/health`, {
      headers: { Authorization: 'Bearer wrong-token', Origin: 'http://127.0.0.1:5180' },
    })
    expect(wrongAuthHealth.status).toBe(401)
    expect(wrongAuthHealth.headers.get('access-control-allow-origin')).toBe('http://127.0.0.1:5180')

    const noAuthExec = await fetch(`${baseUrl}/api/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: 'C++20', code: 'int main(){return 0;}', cases: [] }),
    })
    expect(noAuthExec.status).toBe(401)

    const wrongAuthAi = await fetch(`${baseUrl}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer invalid' },
      body: JSON.stringify({ messages: [] }),
    })
    expect(wrongAuthAi.status).toBe(401)
  })

  it('拒绝非本地回环 Host 头（防 DNS Rebinding，HTTP 403 且无 CORS 头）', async () => {
    const badHost = await sendRawHttpRequest({
      port,
      method: 'GET',
      path: '/api/health',
      headers: { Host: `example.invalid:${port}` },
    })
    expect(badHost.statusCode).toBe(403)
    expect(badHost.headers['access-control-allow-origin']).toBeUndefined()
    expect(badHost.headers['access-control-allow-private-network']).toBeUndefined()

    const wrongPortHost = await sendRawHttpRequest({
      port,
      method: 'GET',
      path: '/api/health',
      headers: { Host: '127.0.0.1:9999', ...authHeader },
    })
    expect(wrongPortHost.statusCode).toBe(403)
    expect(wrongPortHost.headers['access-control-allow-origin']).toBeUndefined()
  })

  it('严格校验 Origin 白名单与 OPTIONS 预检，拒绝未列出的本地端口与外部来源', async () => {
    const preflight = await fetch(`${baseUrl}/api/execute`, {
      method: 'OPTIONS',
      headers: { Origin: 'http://127.0.0.1:5181' },
    })
    expect(preflight.status).toBe(204)
    expect(preflight.headers.get('access-control-allow-origin')).toBe('http://127.0.0.1:5181')
    expect(preflight.headers.get('access-control-allow-methods')).toContain('POST')
    expect(preflight.headers.get('access-control-allow-private-network')).toBeNull()

    const noOriginHealth = await fetch(`${baseUrl}/api/health`, { headers: authHeader })
    expect(noOriginHealth.status).toBe(200)
    expect(noOriginHealth.headers.get('access-control-allow-origin')).toBeNull()
    expect(noOriginHealth.headers.get('access-control-allow-private-network')).toBeNull()

    const unlistedLoopbackPreflight = await fetch(`${baseUrl}/api/execute`, {
      method: 'OPTIONS',
      headers: { Origin: 'http://localhost:9999' },
    })
    expect(unlistedLoopbackPreflight.status).toBe(403)
    expect(unlistedLoopbackPreflight.headers.get('access-control-allow-origin')).toBeNull()

    const noOriginPreflight = await fetch(`${baseUrl}/api/execute`, {
      method: 'OPTIONS',
    })
    expect(noOriginPreflight.status).toBe(403)
    expect(noOriginPreflight.headers.get('access-control-allow-origin')).toBeNull()

    const unlistedLoopbackPost = await fetch(`${baseUrl}/api/execute`, {
      method: 'POST',
      headers: {
        Origin: 'http://localhost:9999',
        'Content-Type': 'text/plain',
      },
      body: JSON.stringify({ language: 'c++20', code: 'int main(){return 0;}', cases: [] }),
    })
    expect(unlistedLoopbackPost.status).toBe(403)
    expect(unlistedLoopbackPost.headers.get('access-control-allow-origin')).toBeNull()

    const externalBlocked = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://evil.example.com', ...authHeader },
    })
    expect(externalBlocked.status).toBe(403)
    expect(externalBlocked.headers.get('access-control-allow-origin')).toBeNull()
  })

  it('POST 路由强制要求 Content-Type: application/json，拒绝 text/plain 或缺失头（HTTP 415）', async () => {
    const textPlainExec = await fetch(`${baseUrl}/api/execute`, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain',
        ...authHeader,
      },
      body: JSON.stringify({ language: 'C++20', code: 'int main(){return 0;}', cases: [] }),
    })
    expect(textPlainExec.status).toBe(415)

    const missingTypeAi = await sendRawHttpRequest({
      port,
      method: 'POST',
      path: '/api/ai/chat',
      headers: {
        Host: `127.0.0.1:${port}`,
        ...authHeader,
      },
      body: JSON.stringify({ messages: [] }),
    })
    expect(missingTypeAi.statusCode).toBe(415)
  })

  it('支持通过参数自定义 apiToken 与 allowedOrigins', async () => {
    const customServer = createFancodeServer({
      apiToken: 'custom-fixed-token',
      allowedOrigins: 'http://localhost:4173, http://127.0.0.1:4174/',
    }) as ReturnType<typeof createFancodeServer> & { apiToken: string }

    await new Promise<void>((resolve) => customServer.listen(0, '127.0.0.1', () => resolve()))
    try {
      const addr = customServer.address() as AddressInfo
      const customBase = `http://127.0.0.1:${addr.port}`

      const allowed = await fetch(`${customBase}/api/health`, {
        headers: {
          Origin: 'http://localhost:4173',
          Authorization: 'Bearer custom-fixed-token',
        },
      })
      expect(allowed.status).toBe(200)
      expect(allowed.headers.get('access-control-allow-origin')).toBe('http://localhost:4173')

      const defaultOriginBlocked = await fetch(`${customBase}/api/health`, {
        headers: {
          Origin: 'http://127.0.0.1:5180',
          Authorization: 'Bearer custom-fixed-token',
        },
      })
      expect(defaultOriginBlocked.status).toBe(403)
    } finally {
      await new Promise<void>((resolve) => customServer.close(() => resolve()))
    }
  })

  it('拒绝单次执行附带超过 64 个文件的恶意请求体', async () => {
    const tooManyFiles = Array.from({ length: 65 }, (_, i) => ({
      path: `f${i}.h`,
      content: `// ${i}`,
    }))
    const res = await fetch(`${baseUrl}/api/execute`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeader,
      },
      body: JSON.stringify({
        problemId: 'limit-test',
        code: 'int main(){return 0;}',
        entryFile: 'main.cpp',
        files: tooManyFiles,
        language: 'c++20',
        compiler: 'g++',
        flags: '-O2',
        timeLimitMs: 1000,
        memLimitMb: 256,
        cases: [],
      }),
    })
    expect(res.status).toBe(200)
    const data = (await res.json()) as { compileOk: boolean; stderr: string }
    expect(data.compileOk).toBe(false)
    expect(data.stderr).toContain('64')
  })
})
