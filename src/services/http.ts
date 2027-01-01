export function normalizeBaseUrl(baseUrl?: string): string {
  return (baseUrl ?? '').trim().replace(/\/+$/, '')
}

export function resolveBackendUrl(baseUrl: string | undefined, path: string): string {
  return `${normalizeBaseUrl(baseUrl)}${path}`
}

export function buildBearerHeaders(
  token?: string,
  options?: { json?: boolean; extra?: Record<string, string> },
): Record<string, string> {
  const headers: Record<string, string> = { ...(options?.extra ?? {}) }
  if (options?.json) {
    headers['Content-Type'] = 'application/json'
  }
  const cleanToken = token?.trim()
  if (cleanToken) {
    headers.Authorization = `Bearer ${cleanToken}`
  }
  return headers
}

export interface TimeoutFetchOptions extends Omit<RequestInit, 'signal'> {
  timeoutMs: number
  signal?: AbortSignal
  keepalive?: boolean
}

export interface TimeoutFetchResult {
  response: Response
}

export class RequestTimeoutError extends Error {
  readonly timeoutMs: number

  constructor(timeoutMs: number, message?: string) {
    super(message ?? `请求超时（>${Math.round(timeoutMs / 1000)}s）`)
    this.name = 'RequestTimeoutError'
    this.timeoutMs = timeoutMs
  }
}

export async function fetchWithTimeout(
  url: string,
  options: TimeoutFetchOptions,
): Promise<Response> {
  const { timeoutMs, signal: externalSignal, keepalive, ...rest } = options
  if (keepalive) {
    return fetch(url, { ...rest, keepalive: true })
  }

  const controller = new AbortController()
  let timedOut = false
  const timer = globalThis.setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  const onExternalAbort = () => controller.abort()
  if (externalSignal?.aborted) {
    controller.abort()
  } else {
    externalSignal?.addEventListener('abort', onExternalAbort, { once: true })
  }

  try {
    return await fetch(url, { ...rest, signal: controller.signal })
  } catch (err) {
    if (timedOut && !externalSignal?.aborted) {
      throw new RequestTimeoutError(timeoutMs)
    }
    throw err
  } finally {
    globalThis.clearTimeout(timer)
    externalSignal?.removeEventListener('abort', onExternalAbort)
  }
}
