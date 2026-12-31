import { randomBytes, timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { executeCppRequest, probeEnvironment } from './runner.mjs'

const MAX_BODY_BYTES = 1024 * 1024 // 1 MB
const DEFAULT_ALLOWED_ORIGINS = ['http://127.0.0.1:5180', 'http://127.0.0.1:5181']

function normalizeOrigin(raw) {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.origin
  } catch {
    return null
  }
}

export function resolveAllowedOrigins(rawOrigins) {
  const list = Array.isArray(rawOrigins)
    ? rawOrigins
    : typeof rawOrigins === 'string'
      ? rawOrigins.split(',')
      : []
  const normalized = list.map(normalizeOrigin).filter(Boolean)
  return new Set(normalized.length > 0 ? normalized : DEFAULT_ALLOWED_ORIGINS)
}

function isAllowedOrigin(origin, allowedOrigins) {
  if (typeof origin !== 'string' || !origin) return false
  return allowedOrigins.has(origin)
}

function isAllowedHost(hostHeader, port) {
  if (typeof hostHeader !== 'string' || typeof port !== 'number') return false
  const normalized = hostHeader.trim().toLowerCase()
  return (
    normalized === `127.0.0.1:${port}` ||
    normalized === `localhost:${port}` ||
    normalized === `[::1]:${port}`
  )
}

function isAuthorizedRequest(req, expectedToken) {
  const header = req.headers.authorization
  if (typeof header !== 'string') return false
  if (!header.startsWith('Bearer ')) return false
  const provided = header.slice('Bearer '.length)
  if (!provided || !expectedToken) return false
  const providedBuf = Buffer.from(provided, 'utf8')
  const expectedBuf = Buffer.from(expectedToken, 'utf8')
  if (providedBuf.length !== expectedBuf.length) return false
  return timingSafeEqual(providedBuf, expectedBuf)
}

function buildCorsHeaders(origin, allowedOrigins) {
  if (!isAllowedOrigin(origin, allowedOrigins)) {
    return {}
  }
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  }
}

function sendJson(res, statusCode, payload, corsHeaders = {}) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...corsHeaders,
  }
  res.writeHead(statusCode, headers)
  res.end(JSON.stringify(payload))
}

async function readJsonBody(req) {
  const rawContentType = typeof req.headers['content-type'] === 'string' ? req.headers['content-type'] : ''
  const mediaType = rawContentType.split(';')[0].trim().toLowerCase()
  if (mediaType !== 'application/json') {
    throw Object.assign(new Error('仅支持 Content-Type: application/json 请求'), { statusCode: 415 })
  }

  const chunks = []
  let total = 0
  for await (const chunk of req) {
    total += chunk.length
    if (total > MAX_BODY_BYTES) {
      throw Object.assign(new Error('请求体超出 1MB 限制'), { statusCode: 413 })
    }
    chunks.push(chunk)
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim()
  if (!raw) return {}
  try {
    return JSON.parse(raw)
  } catch {
    throw Object.assign(new Error('无效的 JSON 请求体'), { statusCode: 400 })
  }
}

async function handleAiProxy(body) {
  const baseUrl = String(body?.baseUrl ?? process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1')
    .trim()
    .replace(/\/+$/, '')
  if (!/^https?:\/\//i.test(baseUrl)) {
    throw Object.assign(new Error('AI 接口地址必须以 http:// 或 https:// 开头'), { statusCode: 400 })
  }
  const apiKey = String(process.env.OPENAI_API_KEY || body?.apiKey || '').trim()
  if (!apiKey) {
    throw Object.assign(new Error('未配置 API Key（可在服务端设置 OPENAI_API_KEY 或在设置页填写）'), {
      statusCode: 400,
    })
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 30000)
  try {
    const upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: String(body?.model || 'gpt-4o-mini'),
        temperature: typeof body?.temperature === 'number' ? body.temperature : 0.2,
        messages: Array.isArray(body?.messages) ? body.messages : [],
      }),
    })
    const text = await upstream.text()
    let parsed
    try {
      parsed = JSON.parse(text)
    } catch {
      parsed = { error: { message: text || `HTTP ${upstream.status}` } }
    }
    return { status: upstream.status, data: parsed }
  } finally {
    clearTimeout(timer)
  }
}

export function createFancodeServer(options = {}) {
  const configuredToken = String(options.apiToken ?? process.env.FANCODE_API_TOKEN ?? '').trim()
  const apiToken = configuredToken || randomBytes(32).toString('hex')
  const allowedOrigins = resolveAllowedOrigins(options.allowedOrigins ?? process.env.FANCODE_ALLOWED_ORIGINS)

  const server = createServer(async (req, res) => {
    const addr = server.address()
    const boundPort = addr && typeof addr === 'object' ? addr.port : null
    if (!isAllowedHost(req.headers.host, boundPort)) {
      sendJson(res, 403, { ok: false, error: '仅允许本地回环 Host 访问' })
      return
    }

    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : ''
    if (origin && !isAllowedOrigin(origin, allowedOrigins)) {
      sendJson(res, 403, { ok: false, error: '仅允许白名单内的本地来源访问' })
      return
    }

    if (req.method === 'OPTIONS') {
      if (!origin || !isAllowedOrigin(origin, allowedOrigins)) {
        sendJson(res, 403, { ok: false, error: '拒绝未授权来源的预检请求' })
        return
      }
      res.writeHead(204, {
        'Cache-Control': 'no-store',
        ...buildCorsHeaders(origin, allowedOrigins),
      })
      res.end()
      return
    }

    const corsHeaders = buildCorsHeaders(origin, allowedOrigins)
    const path = (req.url || '/').split('?')[0]

    const isProtectedRoute =
      (req.method === 'GET' && path === '/api/health') ||
      (req.method === 'POST' && path === '/api/execute') ||
      (req.method === 'POST' && path === '/api/ai/chat')

    if (isProtectedRoute && !isAuthorizedRequest(req, apiToken)) {
      sendJson(res, 401, { ok: false, error: '缺少或无效的访问令牌（Authorization: Bearer）' }, corsHeaders)
      return
    }

    try {
      if (req.method === 'GET' && path === '/api/health') {
        const health = await probeEnvironment()
        sendJson(res, 200, health, corsHeaders)
        return
      }

      if (req.method === 'POST' && path === '/api/execute') {
        const body = await readJsonBody(req)
        const result = await executeCppRequest(body)
        sendJson(res, 200, result, corsHeaders)
        return
      }

      if (req.method === 'POST' && path === '/api/ai/chat') {
        const body = await readJsonBody(req)
        const proxied = await handleAiProxy(body)
        sendJson(res, proxied.status, proxied.data, corsHeaders)
        return
      }

      sendJson(res, 404, { ok: false, error: `未知接口：${path}` }, corsHeaders)
    } catch (err) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 500
      sendJson(
        res,
        status,
        { ok: false, error: err instanceof Error ? err.message : '服务端异常' },
        corsHeaders,
      )
    }
  })

  server.apiToken = apiToken
  return server
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]
if (isMain) {
  const port = Number(process.env.PORT || 3456)
  const host = '127.0.0.1'
  const server = createFancodeServer()
  server.listen(port, host, () => {
    console.log(`[fancode-server] listening on http://${host}:${port}`)
    console.log(`[fancode-server] api token: ${server.apiToken}`)
  })
}
