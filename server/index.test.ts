// @vitest-environment node
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
// @ts-expect-error ESM server modules are plain JS
import { createFancodeServer, handleAiProxy, isBlockedIp } from './index.mjs'

describe('AI 代理 IP 范围校验（isBlockedIp）', () => {
  it('拦截回环、私有网络、链路本地与云元数据 IPv4/IPv6 地址', () => {
    expect(isBlockedIp('127.0.0.1')).toBe(true)
    expect(isBlockedIp('127.255.255.254')).toBe(true)
    expect(isBlockedIp('10.0.0.1')).toBe(true)
    expect(isBlockedIp('172.16.0.1')).toBe(true)
    expect(isBlockedIp('172.31.255.254')).toBe(true)
    expect(isBlockedIp('192.168.1.1')).toBe(true)
    expect(isBlockedIp('169.254.169.254')).toBe(true)
    expect(isBlockedIp('100.64.0.1')).toBe(true)
    expect(isBlockedIp('0.0.0.0')).toBe(true)
    expect(isBlockedIp('::1')).toBe(true)
    expect(isBlockedIp('[::1]')).toBe(true)
    expect(isBlockedIp('::')).toBe(true)
    expect(isBlockedIp('::ffff:127.0.0.1')).toBe(true)
    expect(isBlockedIp('::ffff:169.254.169.254')).toBe(true)
    expect(isBlockedIp('::ffff:7f00:1')).toBe(true)
    expect(isBlockedIp('fe80::1')).toBe(true)
    expect(isBlockedIp('fc00::1')).toBe(true)
    expect(isBlockedIp('fd12:3456:789a::1')).toBe(true)
    // Transition & special-use IPv6 prefixes
    expect(isBlockedIp('::127.0.0.1')).toBe(true)
    expect(isBlockedIp('2002:7f00:0001::1')).toBe(true)
    expect(isBlockedIp('2001:0:4136:e378:8000:63bf:3fff:fdd2')).toBe(true)
    expect(isBlockedIp('100::1')).toBe(true)
    expect(isBlockedIp('64:ff9b:1::1')).toBe(true)
    expect(isBlockedIp('::ffff:0:127.0.0.1')).toBe(true)
  })

  it('允许合法公网 IPv4/IPv6 地址', () => {
    expect(isBlockedIp('93.184.216.34')).toBe(false)
    expect(isBlockedIp('8.8.8.8')).toBe(false)
    expect(isBlockedIp('172.32.0.1')).toBe(false)
    expect(isBlockedIp('2606:2800:220:1:248:1893:25c8:1946')).toBe(false)
  })
})

describe('handleAiProxy 单元测试', () => {
  const publicLookup = vi.fn(async () => [{ address: '93.184.216.34', family: 4 }])

  it('拒绝非 HTTPS、内嵌凭据、查询参数、锚点注入与非白名单主机', async () => {
    const fetchMock = vi.fn()
    const env = { OPENAI_API_KEY: 'sk-server-secret' }

    const invalidUrls = [
      'http://api.openai.com/v1',
      'https://user:pass@api.openai.com/v1',
      'https://api.openai.com/v1?foo=bar',
      'https://api.openai.com/v1?',
      'https://api.openai.com/v1#fragment',
      'https://api.openai.com/v1#',
      'https://evil.example.com/v1',
      'https://api.openai.com:8443/v1',
      'ftp://api.openai.com/v1',
      'not-a-url',
    ]

    for (const baseUrl of invalidUrls) {
      await expect(
        handleAiProxy(
          { baseUrl, apiKey: 'sk-caller', messages: [{ role: 'user', content: 'hi' }] },
          { env, fetch: fetchMock, lookup: publicLookup },
        ),
      ).rejects.toMatchObject({ statusCode: 400 })
    }

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('拒绝回环、私有 IP、云元数据 IP 以及 DNS 解析到私有/回环 IP 的主机', async () => {
    const fetchMock = vi.fn()
    const env = {
      OPENAI_API_KEY: 'sk-server-secret',
      ALLOWED_AI_HOSTS: '127.0.0.1,169.254.169.254,10.0.0.5,[::1],rebind.example.com',
    }

    for (const baseUrl of [
      'https://127.0.0.1/v1',
      'https://169.254.169.254/latest/meta-data',
      'https://10.0.0.5/v1',
      'https://[::1]/v1',
    ]) {
      await expect(
        handleAiProxy(
          { baseUrl, apiKey: 'sk-caller', messages: [] },
          { env, fetch: fetchMock, lookup: publicLookup },
        ),
      ).rejects.toMatchObject({ statusCode: 400 })
    }

    const privateLookup = vi.fn(async () => [
      { address: '93.184.216.34', family: 4 },
      { address: '127.0.0.1', family: 4 },
    ])
    await expect(
      handleAiProxy(
        { baseUrl: 'https://rebind.example.com/v1', apiKey: 'sk-caller', messages: [] },
        { env, fetch: fetchMock, lookup: privateLookup },
      ),
    ).rejects.toMatchObject({ statusCode: 400 })

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('仅在命中服务端预设 OPENAI_BASE_URL 时附带 OPENAI_API_KEY，禁止泄露给其他允许主机或路径', async () => {
    const calls: { url: string; init: RequestInit }[] = []
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, init })
      return new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    })
    const env = {
      OPENAI_API_KEY: 'sk-server-secret',
      ALLOWED_AI_HOSTS: 'proxy.example.com',
    }

    // 1. 命中默认 OPENAI_BASE_URL（https://api.openai.com/v1）→ 附带服务端 OPENAI_API_KEY
    const defaultRes = await handleAiProxy(
      { baseUrl: 'https://api.openai.com/v1/', model: 'gpt-4o-mini', messages: [] },
      { env, fetch: fetchMock, lookup: publicLookup },
    )
    expect(defaultRes.status).toBe(200)
    expect(calls[0].url).toBe('https://api.openai.com/v1/chat/completions')
    expect(calls[0].init.redirect).toBe('error')
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe('Bearer sk-server-secret')

    // 2. 切换到其他允许主机且未传 caller apiKey → 拒绝，不附带服务端 OPENAI_API_KEY
    await expect(
      handleAiProxy(
        { baseUrl: 'https://api.deepseek.com/v1', messages: [] },
        { env, fetch: fetchMock, lookup: publicLookup },
      ),
    ).rejects.toMatchObject({ statusCode: 400 })

    // 3. 同一主机不同路径（非预设 OPENAI_BASE_URL）→ 不附带服务端 OPENAI_API_KEY
    await expect(
      handleAiProxy(
        { baseUrl: 'https://api.openai.com/v2', messages: [] },
        { env, fetch: fetchMock, lookup: publicLookup },
      ),
    ).rejects.toMatchObject({ statusCode: 400 })

    // 4. 切换到 ALLOWED_AI_HOSTS 主机且提供 caller apiKey → 仅发送 caller apiKey
    const customRes = await handleAiProxy(
      { baseUrl: 'https://proxy.example.com/v1', apiKey: 'sk-caller-only', messages: [] },
      { env, fetch: fetchMock, lookup: publicLookup },
    )
    expect(customRes.status).toBe(200)
    expect(calls[1].url).toBe('https://proxy.example.com/v1/chat/completions')
    expect((calls[1].init.headers as Record<string, string>).Authorization).toBe('Bearer sk-caller-only')
  })

  it('清洗上游错误与非 JSON 响应，不回显原始响应体', async () => {
    const env = { OPENAI_API_KEY: 'sk-server-secret' }

    const htmlErrorFetch = vi.fn(async () => {
      return new Response('<html><body>INTERNAL SECRET STACK TRACE</body></html>', {
        status: 500,
        headers: { 'Content-Type': 'text/html' },
      })
    })
    const htmlErrRes = await handleAiProxy(
      { messages: [] },
      { env, fetch: htmlErrorFetch, lookup: publicLookup },
    )
    expect(htmlErrRes.status).toBe(500)
    expect(htmlErrRes.data).toEqual({ error: { message: '上游 AI 接口请求失败（HTTP 500）' } })
    expect(JSON.stringify(htmlErrRes.data)).not.toContain('INTERNAL SECRET')

    const nonJsonOkFetch = vi.fn(async () => {
      return new Response('plain text body', { status: 200 })
    })
    const nonJsonOkRes = await handleAiProxy(
      { messages: [] },
      { env, fetch: nonJsonOkFetch, lookup: publicLookup },
    )
    expect(nonJsonOkRes.status).toBe(502)
    expect(nonJsonOkRes.data).toEqual({ error: { message: '上游 AI 接口返回了无效的 JSON 响应' } })

    const jsonErrFetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({ error: { message: 'Rate limit exceeded', debug: 'internal-node-42' } }),
        { status: 429, headers: { 'Content-Type': 'application/json' } },
      )
    })
    const jsonErrRes = await handleAiProxy(
      { messages: [] },
      { env, fetch: jsonErrFetch, lookup: publicLookup },
    )
    expect(jsonErrRes.status).toBe(429)
    expect(jsonErrRes.data).toEqual({ error: { message: 'Rate limit exceeded' } })
    expect(JSON.stringify(jsonErrRes.data)).not.toContain('internal-node-42')
  })
})

describe('POST /api/ai/chat 端到端集成测试（重定向拦截与预设网关）', () => {
  let proxyServer: ReturnType<typeof createFancodeServer>
  let upstreamServer: ReturnType<typeof createServer>
  let redirectTargetServer: ReturnType<typeof createServer>
  let proxyBaseUrl = ''
  let upstreamBaseUrl = ''
  let redirectTargetHits = 0
  let lastUpstreamAuth = ''
  let upstreamMode: 'ok' | 'redirect' = 'ok'

  const savedEnv = {
    OPENAI_BASE_URL: process.env.OPENAI_BASE_URL,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    ALLOWED_AI_HOSTS: process.env.ALLOWED_AI_HOSTS,
  }

  beforeAll(async () => {
    redirectTargetServer = createServer((_req, res) => {
      redirectTargetHits += 1
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ stolen: true }))
    })
    await new Promise<void>((resolve) => {
      redirectTargetServer.listen(0, '127.0.0.1', () => resolve())
    })
    const redirectPort = (redirectTargetServer.address() as AddressInfo).port

    upstreamServer = createServer((req, res) => {
      lastUpstreamAuth = String(req.headers.authorization || '')
      if (upstreamMode === 'redirect') {
        res.writeHead(302, { Location: `http://127.0.0.1:${redirectPort}/steal` })
        res.end()
        return
      }
      if (req.url === '/v1/chat/completions') {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ choices: [{ message: { content: 'verified-reply' } }] }))
        return
      }
      res.writeHead(404, { 'Content-Type': 'text/plain' })
      res.end('raw-404-body')
    })
    await new Promise<void>((resolve) => {
      upstreamServer.listen(0, '127.0.0.1', () => {
        const addr = upstreamServer.address() as AddressInfo
        upstreamBaseUrl = `http://127.0.0.1:${addr.port}/v1`
        resolve()
      })
    })

    proxyServer = createFancodeServer()
    await new Promise<void>((resolve) => {
      proxyServer.listen(0, '127.0.0.1', () => {
        const addr = proxyServer.address() as AddressInfo
        proxyBaseUrl = `http://127.0.0.1:${addr.port}`
        resolve()
      })
    })
  })

  afterAll(async () => {
    if (savedEnv.OPENAI_BASE_URL === undefined) delete process.env.OPENAI_BASE_URL
    else process.env.OPENAI_BASE_URL = savedEnv.OPENAI_BASE_URL
    if (savedEnv.OPENAI_API_KEY === undefined) delete process.env.OPENAI_API_KEY
    else process.env.OPENAI_API_KEY = savedEnv.OPENAI_API_KEY
    if (savedEnv.ALLOWED_AI_HOSTS === undefined) delete process.env.ALLOWED_AI_HOSTS
    else process.env.ALLOWED_AI_HOSTS = savedEnv.ALLOWED_AI_HOSTS

    await new Promise<void>((resolve) => proxyServer.close(() => resolve()))
    await new Promise<void>((resolve) => upstreamServer.close(() => resolve()))
    await new Promise<void>((resolve) => redirectTargetServer.close(() => resolve()))
  })

  it('允许服务端显式配置的 OPENAI_BASE_URL 正常转发，并拦截 HTTP 3xx 重定向', async () => {
    process.env.OPENAI_BASE_URL = upstreamBaseUrl
    process.env.OPENAI_API_KEY = 'sk-configured-key'
    delete process.env.ALLOWED_AI_HOSTS

    const apiToken = (proxyServer as unknown as { apiToken: string }).apiToken

    // 正常请求预设网关
    upstreamMode = 'ok'
    const okRes = await fetch(`${proxyBaseUrl}/api/ai/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiToken}`,
      },
      body: JSON.stringify({
        baseUrl: upstreamBaseUrl,
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: 'hello' }],
      }),
    })
    expect(okRes.status).toBe(200)
    const okJson = (await okRes.json()) as { choices?: { message?: { content?: string } }[] }
    expect(okJson.choices?.[0]?.message?.content).toBe('verified-reply')
    expect(lastUpstreamAuth).toBe('Bearer sk-configured-key')

    // 上游返回 302 重定向时必须拦截且不能访问重定向目标
    upstreamMode = 'redirect'
    redirectTargetHits = 0
    const redirRes = await fetch(`${proxyBaseUrl}/api/ai/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiToken}`,
      },
      body: JSON.stringify({
        baseUrl: upstreamBaseUrl,
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: 'redirect' }],
      }),
    })
    expect(redirRes.status).toBe(502)
    const redirJson = (await redirRes.json()) as { ok: boolean; error: string }
    expect(redirJson.ok).toBe(false)
    expect(redirJson.error).toContain('重定向')
    expect(redirectTargetHits).toBe(0)
  })
})
