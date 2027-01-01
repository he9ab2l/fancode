import { randomBytes, timingSafeEqual } from 'node:crypto'
import { lookup as dnsLookup } from 'node:dns/promises'
import { createServer, request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { isIP } from 'node:net'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { createGzip } from 'node:zlib'
import { executeRequest, probeEnvironment } from './runner.mjs'
import { createWorkspaceStorage } from './storage.mjs'

const MAX_BODY_BYTES = 1024 * 1024 // 1 MB
const MAX_WORKSPACE_BYTES = 10 * 1024 * 1024 // 10 MB for workspace snapshots & whiteboards
const MAX_UPSTREAM_RESPONSE_BYTES = 4 * 1024 * 1024 // 4 MB cap for upstream AI proxy responses
const DEFAULT_ALLOWED_ORIGINS = ['http://127.0.0.1:5180', 'http://127.0.0.1:5181']
const DEFAULT_OPENAI_BASE_URL = 'https://api.openai.com/v1'
const MAX_ERROR_MESSAGE_LENGTH = 300

const DEFAULT_ALLOWED_AI_HOSTS = new Set([
  'api.openai.com',
  'api.anthropic.com',
  'api.deepseek.com',
  'generativelanguage.googleapis.com',
  'openrouter.ai',
  'api.groq.com',
  'api.mistral.ai',
  'api.together.xyz',
  'api.x.ai',
  'dashscope.aliyuncs.com',
  'ark.cn-beijing.volces.com',
  'api.moonshot.cn',
  'open.bigmodel.cn',
  'api.siliconflow.cn',
])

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

function parseAllowedHosts(rawHosts) {
  const list = Array.isArray(rawHosts)
    ? rawHosts
    : typeof rawHosts === 'string'
      ? rawHosts.split(',')
      : []
  return new Set(list.map((h) => String(h).trim().toLowerCase()).filter(Boolean))
}

function isAllowedHost(hostHeader, port, extraAllowedHosts) {
  if (typeof hostHeader !== 'string' || typeof port !== 'number') return false
  const normalized = hostHeader.trim().toLowerCase()
  if (
    normalized === `127.0.0.1:${port}` ||
    normalized === `localhost:${port}` ||
    normalized === `[::1]:${port}`
  ) {
    return true
  }
  if (extraAllowedHosts && extraAllowedHosts.size > 0) {
    const bareHost = normalized.split(':')[0]
    return extraAllowedHosts.has(normalized) || extraAllowedHosts.has(bareHost)
  }
  return false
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
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, If-None-Match',
    'Access-Control-Expose-Headers': 'ETag',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin, Accept-Encoding',
  }
}

function stripWeakPrefix(etag) {
  const trimmed = etag.trim()
  return trimmed.startsWith('W/') || trimmed.startsWith('w/') ? trimmed.slice(2).trim() : trimmed
}

function matchesIfNoneMatch(ifNoneMatchHeader, currentEtag) {
  if (typeof ifNoneMatchHeader !== 'string' || !ifNoneMatchHeader.trim() || !currentEtag) {
    return false
  }
  const target = stripWeakPrefix(currentEtag)
  return ifNoneMatchHeader.split(',').some((candidate) => {
    const trimmed = candidate.trim()
    return trimmed === '*' || stripWeakPrefix(trimmed) === target
  })
}

function acceptsGzip(acceptEncodingHeader) {
  if (typeof acceptEncodingHeader !== 'string' || !acceptEncodingHeader) {
    return false
  }
  for (const part of acceptEncodingHeader.split(',')) {
    const [rawEncoding, ...params] = part.trim().toLowerCase().split(';')
    if (rawEncoding.trim() !== 'gzip') continue
    const qParam = params.map((p) => p.trim()).find((p) => p.startsWith('q='))
    if (!qParam) return true
    const q = Number.parseFloat(qParam.slice(2))
    if (!Number.isNaN(q) && q > 0) return true
  }
  return false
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

async function readJsonBody(req, maxBytes = MAX_BODY_BYTES) {
  const rawContentType = typeof req.headers['content-type'] === 'string' ? req.headers['content-type'] : ''
  const mediaType = rawContentType.split(';')[0].trim().toLowerCase()
  if (mediaType !== 'application/json') {
    throw Object.assign(new Error('仅支持 Content-Type: application/json 请求'), { statusCode: 415 })
  }

  const declaredLength = Number(req.headers['content-length'])
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    throw Object.assign(new Error(`请求体超出 ${Math.round(maxBytes / (1024 * 1024))}MB 限制`), { statusCode: 413 })
  }

  const chunks = []
  let total = 0
  for await (const chunk of req) {
    total += chunk.length
    if (total > maxBytes) {
      throw Object.assign(new Error(`请求体超出 ${Math.round(maxBytes / (1024 * 1024))}MB 限制`), { statusCode: 413 })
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

function createHttpError(message, statusCode) {
  return Object.assign(new Error(message), { statusCode })
}

function stripIpv6Brackets(hostname) {
  return hostname.startsWith('[') && hostname.endsWith(']') ? hostname.slice(1, -1) : hostname
}

function isBlockedIpv4(ip) {
  const parts = ip.split('.').map(Number)
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true
  }
  const [a, b, c] = parts
  if (a === 0) return true // 0.0.0.0/8 unspecified
  if (a === 10) return true // 10.0.0.0/8 private
  if (a === 100 && b >= 64 && b <= 127) return true // 100.64.0.0/10 CGNAT
  if (a === 127) return true // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true // 169.254.0.0/16 link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true // 172.16.0.0/12 private
  if (a === 192 && b === 0 && c === 0) return true // 192.0.0.0/24 IETF protocol
  if (a === 192 && b === 0 && c === 2) return true // 192.0.2.0/24 TEST-NET-1
  if (a === 192 && b === 168) return true // 192.168.0.0/16 private
  if (a === 198 && (b === 18 || b === 19)) return true // 198.18.0.0/15 benchmarking
  if (a === 198 && b === 51 && c === 100) return true // 198.51.100.0/24 TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true // 203.0.113.0/24 TEST-NET-3
  if (a >= 224) return true // 224.0.0.0/4 multicast & 240.0.0.0/4 reserved/broadcast
  return false
}

function parseIpv6ToHextets(rawIp) {
  const ip = rawIp.split('%')[0].toLowerCase()
  const halves = ip.split('::')
  if (halves.length > 2) return null

  const parsePart = (part) => {
    if (!part) return []
    const tokens = part.split(':')
    const result = []
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i]
      if (token.includes('.')) {
        if (i !== tokens.length - 1 || isIP(token) !== 4) return null
        const octets = token.split('.').map(Number)
        result.push((octets[0] << 8) | octets[1], (octets[2] << 8) | octets[3])
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(token)) return null
        result.push(parseInt(token, 16))
      }
    }
    return result
  }

  const left = parsePart(halves[0])
  if (!left) return null
  if (halves.length === 1) {
    return left.length === 8 ? left : null
  }
  const right = parsePart(halves[1])
  if (!right) return null
  const missing = 8 - (left.length + right.length)
  if (missing < 1) return null
  return [...left, ...Array(missing).fill(0), ...right]
}

function hextetsToIpv4(hi, lo) {
  return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`
}

function isBlockedIpv6(ip) {
  const hextets = parseIpv6ToHextets(ip)
  if (!hextets) return true

  const isAllZeroPrefix = (count) => {
    for (let i = 0; i < count; i++) {
      if (hextets[i] !== 0) return false
    }
    return true
  }

  // ::/96 deprecated IPv4-compatible IPv6 (also covers :: and ::1)
  if (isAllZeroPrefix(6)) {
    return true
  }

  // ::ffff:0:0/96 IPv4-mapped IPv6
  if (isAllZeroPrefix(5) && hextets[5] === 0xffff) {
    return isBlockedIpv4(hextetsToIpv4(hextets[6], hextets[7]))
  }

  // ::ffff:0:0:0/96 IPv4-translated IPv6
  if (isAllZeroPrefix(4) && hextets[4] === 0xffff && hextets[5] === 0) {
    return isBlockedIpv4(hextetsToIpv4(hextets[6], hextets[7]))
  }

  // 64:ff9b::/96 NAT64 well-known prefix
  if (hextets[0] === 0x0064 && hextets[1] === 0xff9b && hextets[2] === 0 && hextets[3] === 0 && hextets[4] === 0 && hextets[5] === 0) {
    return isBlockedIpv4(hextetsToIpv4(hextets[6], hextets[7]))
  }

  // 64:ff9b:1::/48 local-use NAT64
  if (hextets[0] === 0x0064 && hextets[1] === 0xff9b && hextets[2] === 0x0001) {
    return true
  }

  // 100::/64 Discard-Only Address Block
  if (hextets[0] === 0x0100 && hextets[1] === 0 && hextets[2] === 0 && hextets[3] === 0) {
    return true
  }

  // 2001::/32 Teredo tunneling
  if (hextets[0] === 0x2001 && hextets[1] === 0) {
    return true
  }

  // 2001:2::/48 Benchmarking
  if (hextets[0] === 0x2001 && hextets[1] === 0x0002 && hextets[2] === 0) {
    return true
  }

  // 2001:10::/28 ORCHID and 2001:20::/28 ORCHIDv2
  if (hextets[0] === 0x2001 && ((hextets[1] & 0xfff0) === 0x0010 || (hextets[1] & 0xfff0) === 0x0020)) {
    return true
  }

  // 2002::/16 6to4 transition prefix
  if (hextets[0] === 0x2002) {
    return true
  }

  // fc00::/7 unique local address
  if ((hextets[0] & 0xfe00) === 0xfc00) return true
  // fe80::/10 link-local
  if ((hextets[0] & 0xffc0) === 0xfe80) return true
  // fec0::/10 deprecated site-local
  if ((hextets[0] & 0xffc0) === 0xfec0) return true
  // ff00::/8 multicast
  if ((hextets[0] & 0xff00) === 0xff00) return true
  // 2001:db8::/32 documentation
  if (hextets[0] === 0x2001 && hextets[1] === 0x0db8) return true

  return false
}

export function isBlockedIp(rawIp) {
  const ip = stripIpv6Brackets(String(rawIp || '').trim())
  const version = isIP(ip)
  if (version === 4) return isBlockedIpv4(ip)
  if (version === 6) return isBlockedIpv6(ip)
  return true
}

function parseStrictBaseUrl(rawValue, errorStatus = 400) {
  const raw = String(rawValue ?? '').trim()
  if (!raw) {
    throw createHttpError('AI 接口地址不能为空', errorStatus)
  }
  if (raw.includes('?') || raw.includes('#')) {
    throw createHttpError('AI 接口地址不允许包含查询参数或锚点', errorStatus)
  }
  let parsed
  try {
    parsed = new URL(raw)
  } catch {
    throw createHttpError('无效的 AI 接口地址', errorStatus)
  }
  if (parsed.username || parsed.password) {
    throw createHttpError('AI 接口地址不允许包含内嵌认证信息', errorStatus)
  }
  if (parsed.search || parsed.hash) {
    throw createHttpError('AI 接口地址不允许包含查询参数或锚点', errorStatus)
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw createHttpError('AI 接口地址仅支持 HTTPS 协议', errorStatus)
  }
  const normalizedPathname = parsed.pathname.replace(/\/+$/, '')
  return {
    url: parsed,
    normalizedPathname,
    canonical: `${parsed.origin}${normalizedPathname}`,
  }
}

function parseAllowedAiHosts(envValue) {
  const hosts = new Set()
  for (const entry of String(envValue || '').split(',')) {
    const cleaned = entry.trim().toLowerCase()
    if (cleaned) hosts.add(cleaned)
  }
  return hosts
}

async function assertPublicTargetHost(hostname, lookupFn) {
  const bareHost = stripIpv6Brackets(hostname)
  const ipVer = isIP(bareHost)
  if (ipVer !== 0) {
    if (isBlockedIp(bareHost)) {
      throw createHttpError('拒绝访问本地回环、私有网络或云元数据地址', 400)
    }
    return { address: bareHost, family: ipVer }
  }

  let addresses
  try {
    addresses = await lookupFn(bareHost, { all: true, verbatim: true })
  } catch {
    throw createHttpError('无法解析目标 AI 接口域名', 502)
  }

  if (!Array.isArray(addresses) || addresses.length === 0) {
    throw createHttpError('无法解析目标 AI 接口域名', 502)
  }

  let firstPinned = null
  for (const entry of addresses) {
    const addr = typeof entry === 'string' ? entry : entry?.address
    if (!addr || isBlockedIp(addr)) {
      throw createHttpError('目标 AI 接口解析到受限网络地址，已拒绝连接', 400)
    }
    if (!firstPinned) {
      const fam = typeof entry === 'object' && entry?.family ? entry.family : isIP(addr)
      firstPinned = { address: addr, family: fam || 4 }
    }
  }
  return firstPinned
}

function pinnedPostJson(endpointUrl, pinned, { headers, body, signal }) {
  return new Promise((resolvePromise, rejectPromise) => {
    const isHttps = endpointUrl.protocol === 'https:'
    const reqFn = isHttps ? httpsRequest : httpRequest
    const req = reqFn(
      endpointUrl,
      {
        method: 'POST',
        headers,
        signal,
        servername: isHttps ? stripIpv6Brackets(endpointUrl.hostname) : undefined,
        lookup: (_host, opts, cb) => {
          const callback = typeof opts === 'function' ? opts : cb
          if (typeof opts === 'object' && opts?.all) {
            callback(null, [{ address: pinned.address, family: pinned.family }])
          } else {
            callback(null, pinned.address, pinned.family)
          }
        },
      },
      (res) => {
        const status = res.statusCode ?? 502
        if (status >= 300 && status < 400) {
          res.resume()
          rejectPromise(Object.assign(new Error('unexpected redirect'), { isRedirect: true }))
          return
        }
        const chunks = []
        let totalBytes = 0
        let abortedForSize = false
        res.on('data', (c) => {
          if (abortedForSize) return
          totalBytes += c.length
          if (totalBytes > MAX_UPSTREAM_RESPONSE_BYTES) {
            abortedForSize = true
            res.destroy()
            req.destroy()
            rejectPromise(Object.assign(new Error('upstream response too large'), { isTooLarge: true }))
            return
          }
          chunks.push(c)
        })
        res.on('error', (err) => {
          if (!abortedForSize) rejectPromise(err)
        })
        res.on('end', () => {
          if (abortedForSize) return
          resolvePromise({
            ok: status >= 200 && status < 300,
            status,
            text: async () => Buffer.concat(chunks).toString('utf8'),
          })
        })
      },
    )
    req.on('error', rejectPromise)
    req.end(body)
  })
}

function sanitizeErrorMessage(rawMessage, fallback) {
  if (typeof rawMessage !== 'string') return fallback
  const cleaned = rawMessage
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .trim()
    .slice(0, MAX_ERROR_MESSAGE_LENGTH)
  return cleaned || fallback
}

function normalizeUpstreamError(status, parsed) {
  const fallback = `上游 AI 接口请求失败（HTTP ${status}）`
  if (!parsed || typeof parsed !== 'object') {
    return { error: { message: fallback } }
  }
  const candidate =
    typeof parsed?.error?.message === 'string'
      ? parsed.error.message
      : typeof parsed?.error === 'string'
        ? parsed.error
        : typeof parsed?.message === 'string'
          ? parsed.message
          : null
  return { error: { message: sanitizeErrorMessage(candidate, fallback) } }
}

function isRedirectFetchError(err) {
  const message = String(err?.message || '')
  const causeMessage = String(err?.cause?.message || '')
  return /redirect/i.test(message) || /redirect/i.test(causeMessage)
}

export async function handleAiProxy(body, options = {}) {
  const env = options.env || process.env
  const fetchFn = options.fetch || globalThis.fetch
  const lookupFn = options.lookup || dnsLookup

  const explicitServerBaseUrl = String(env.OPENAI_BASE_URL || '').trim()
  const configuredBase = parseStrictBaseUrl(explicitServerBaseUrl || DEFAULT_OPENAI_BASE_URL, 500)
  const rawTargetBase =
    body?.baseUrl !== undefined && body?.baseUrl !== null
      ? String(body.baseUrl)
      : configuredBase.canonical
  const target = parseStrictBaseUrl(rawTargetBase, 400)

  const matchesConfiguredBase = target.canonical === configuredBase.canonical
  const matchesExplicitServerBase = Boolean(explicitServerBaseUrl) && matchesConfiguredBase

  if (target.url.protocol !== 'https:' && !matchesExplicitServerBase) {
    throw createHttpError('AI 接口地址必须使用 https:// 协议', 400)
  }

  const extraAllowedHosts = parseAllowedAiHosts(env.ALLOWED_AI_HOSTS)
  const targetHostname = target.url.hostname.toLowerCase()
  const targetHost = target.url.host.toLowerCase()
  const isStandardHttpsPort = target.url.port === '' || target.url.port === '443'

  const isHostAllowed =
    matchesConfiguredBase ||
    (isStandardHttpsPort && DEFAULT_ALLOWED_AI_HOSTS.has(targetHostname)) ||
    extraAllowedHosts.has(targetHost) ||
    (isStandardHttpsPort && extraAllowedHosts.has(targetHostname))

  if (!isHostAllowed) {
    throw createHttpError('目标 AI 接口主机不在允许列表中', 400)
  }

  let pinnedTarget = null
  if (!matchesExplicitServerBase) {
    pinnedTarget = await assertPublicTargetHost(target.url.hostname, lookupFn)
  }

  const serverApiKey = String(env.OPENAI_API_KEY || '').trim()
  const callerApiKey = String(body?.apiKey || '').trim()
  const apiKey = matchesConfiguredBase ? serverApiKey || callerApiKey : callerApiKey

  if (!apiKey) {
    const message = matchesConfiguredBase
      ? '未配置 API Key（可在服务端设置 OPENAI_API_KEY 或在设置页填写）'
      : '使用自定义 AI 接口地址时必须由请求提供 API Key（服务端 OPENAI_API_KEY 仅用于预设接口）'
    throw createHttpError(message, 400)
  }

  const endpointUrl = new URL(target.url.href)
  endpointUrl.pathname = `${target.normalizedPathname}/chat/completions`

  const requestBody = JSON.stringify({
    model: String(body?.model || 'gpt-4o-mini'),
    temperature: typeof body?.temperature === 'number' ? body.temperature : 0.2,
    messages: Array.isArray(body?.messages) ? body.messages : [],
  })
  const requestHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 30000)
  try {
    let upstream
    try {
      if (!options.fetch && pinnedTarget) {
        upstream = await pinnedPostJson(endpointUrl, pinnedTarget, {
          headers: requestHeaders,
          body: requestBody,
          signal: controller.signal,
        })
      } else {
        upstream = await fetchFn(endpointUrl.href, {
          method: 'POST',
          redirect: 'error',
          signal: controller.signal,
          headers: requestHeaders,
          body: requestBody,
        })
      }
    } catch (err) {
      if (err?.name === 'AbortError' || err?.code === 'ABORT_ERR') {
        throw createHttpError('上游 AI 接口请求超时', 504)
      }
      if (err?.isRedirect || isRedirectFetchError(err)) {
        throw createHttpError('上游 AI 接口尝试重定向，已出于安全策略拦截', 502)
      }
      if (err?.isTooLarge) {
        throw createHttpError('上游 AI 接口返回内容过大，已拦截', 502)
      }
      throw createHttpError('上游 AI 接口连接失败', 502)
    }

    const text = await upstream.text()
    let parsed = null
    try {
      parsed = JSON.parse(text)
    } catch {
      parsed = null
    }

    if (!upstream.ok) {
      return { status: upstream.status, data: normalizeUpstreamError(upstream.status, parsed) }
    }

    if (!parsed || typeof parsed !== 'object') {
      return {
        status: 502,
        data: { error: { message: '上游 AI 接口返回了无效的 JSON 响应' } },
      }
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
  const extraAllowedHosts = parseAllowedHosts(options.allowedHosts ?? process.env.FANCODE_ALLOWED_HOSTS)
  const storage = options.storage ?? createWorkspaceStorage(options.dataDir ?? process.env.FANCODE_DATA_DIR)

  const server = createServer(async (req, res) => {
    const addr = server.address()
    const boundPort = addr && typeof addr === 'object' ? addr.port : null
    if (!isAllowedHost(req.headers.host, boundPort, extraAllowedHosts)) {
      sendJson(res, 403, { ok: false, error: '仅允许本地回环或白名单 Host 访问' })
      return
    }

    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : ''
    if (origin && !isAllowedOrigin(origin, allowedOrigins)) {
      sendJson(res, 403, { ok: false, error: '仅允许白名单内的来源访问' })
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
      (req.method === 'POST' && path === '/api/ai/chat') ||
      ((req.method === 'GET' || req.method === 'PUT') && path === '/api/workspace')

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
        const result = await executeRequest(body)
        sendJson(res, 200, result, corsHeaders)
        return
      }

      if (req.method === 'GET' && path === '/api/workspace') {
        const meta = await storage.getMetadata()
        if (!meta) {
          sendJson(
            res,
            200,
            { ok: true, updatedAt: null, snapshot: null },
            {
              'Cache-Control': 'private, no-cache',
              Vary: 'Origin, Accept-Encoding',
              ...corsHeaders,
            },
          )
          return
        }

        if (matchesIfNoneMatch(req.headers['if-none-match'], meta.etag)) {
          res.writeHead(304, {
            'Cache-Control': 'private, no-cache',
            ETag: meta.etag,
            Vary: 'Origin, Accept-Encoding',
            ...corsHeaders,
          })
          res.end()
          return
        }

        const opened = await storage.openEnvelopeStream()
        if (!opened) {
          sendJson(
            res,
            200,
            { ok: true, updatedAt: null, snapshot: null },
            {
              'Cache-Control': 'private, no-cache',
              Vary: 'Origin, Accept-Encoding',
              ...corsHeaders,
            },
          )
          return
        }

        const useGzip = acceptsGzip(req.headers['accept-encoding'])
        const responseHeaders = {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'private, no-cache',
          ETag: opened.etag,
          Vary: 'Origin, Accept-Encoding',
          ...corsHeaders,
        }
        if (useGzip) {
          responseHeaders['Content-Encoding'] = 'gzip'
        } else if (typeof opened.size === 'number') {
          responseHeaders['Content-Length'] = String(opened.size)
        }

        res.writeHead(200, responseHeaders)
        if (useGzip) {
          await pipeline(opened.stream, createGzip(), res)
        } else {
          await pipeline(opened.stream, res)
        }
        return
      }

      if (req.method === 'PUT' && path === '/api/workspace') {
        const body = await readJsonBody(req, MAX_WORKSPACE_BYTES)
        const snapshot = body && typeof body === 'object' && body.snapshot ? body.snapshot : body
        const saved = await storage.save(snapshot)
        const extraHeaders = saved.etag ? { ...corsHeaders, ETag: saved.etag } : corsHeaders
        sendJson(res, 200, { ok: true, updatedAt: saved.updatedAt }, extraHeaders)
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
      if (!res.headersSent) {
        const status = typeof err?.statusCode === 'number' ? err.statusCode : 500
        sendJson(
          res,
          status,
          { ok: false, error: err instanceof Error ? err.message : '服务端异常' },
          corsHeaders,
        )
      } else if (!res.writableEnded) {
        res.destroy()
      }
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
    const envToken = String(process.env.FANCODE_API_TOKEN ?? '').trim()
    if (envToken) {
      console.log('[fancode-server] api token: <configured via FANCODE_API_TOKEN>')
    } else {
      console.log(`[fancode-server] api token: ${server.apiToken}`)
    }
  })
}
