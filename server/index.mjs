import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { executeCppRequest, probeEnvironment } from './runner.mjs'

const MAX_BODY_BYTES = 1024 * 1024 // 1 MB

function isAllowedOrigin(origin) {
  if (!origin) return true
  try {
    const url = new URL(origin)
    return url.hostname === '127.0.0.1' || url.hostname === 'localhost' || url.hostname === '[::1]'
  } catch {
    return false
  }
}

function buildCorsHeaders(origin) {
  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Private-Network': 'true',
    'Access-Control-Max-Age': '600',
  }
  if (origin && isAllowedOrigin(origin)) {
    headers['Access-Control-Allow-Origin'] = origin
    headers['Vary'] = 'Origin'
  } else if (!origin) {
    headers['Access-Control-Allow-Origin'] = '*'
  }
  return headers
}

function sendJson(res, statusCode, payload, origin) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...buildCorsHeaders(origin),
  }
  res.writeHead(statusCode, headers)
  res.end(JSON.stringify(payload))
}

async function readJsonBody(req) {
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

export function createFancodeServer() {
  return createServer(async (req, res) => {
    const origin = req.headers.origin
    if (origin && !isAllowedOrigin(origin)) {
      sendJson(res, 403, { ok: false, error: '仅允许本地回环来源访问' })
      return
    }

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Cache-Control': 'no-store',
        ...buildCorsHeaders(origin),
      })
      res.end()
      return
    }

    const path = (req.url || '/').split('?')[0]

    try {
      if (req.method === 'GET' && path === '/api/health') {
        const health = await probeEnvironment()
        sendJson(res, 200, health, origin)
        return
      }

      if (req.method === 'POST' && path === '/api/execute') {
        const body = await readJsonBody(req)
        const result = await executeCppRequest(body)
        sendJson(res, 200, result, origin)
        return
      }

      if (req.method === 'POST' && path === '/api/ai/chat') {
        const body = await readJsonBody(req)
        const proxied = await handleAiProxy(body)
        sendJson(res, proxied.status, proxied.data, origin)
        return
      }

      sendJson(res, 404, { ok: false, error: `未知接口：${path}` }, origin)
    } catch (err) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 500
      sendJson(res, status, { ok: false, error: err instanceof Error ? err.message : '服务端异常' }, origin)
    }
  })
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]
if (isMain) {
  const port = Number(process.env.PORT || 3456)
  const host = '127.0.0.1'
  const server = createFancodeServer()
  server.listen(port, host, () => {
    console.log(`[fancode-server] listening on http://${host}:${port}`)
  })
}
