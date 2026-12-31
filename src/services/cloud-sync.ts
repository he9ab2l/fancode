import type { BackendConfig } from '../core/config'
import type { WorkspaceSnapshot } from '../types/ide'

const SYNC_TIMEOUT_MS = 10000
const WORKSPACE_ETAG_STORAGE_KEY = 'fancode-cloud-workspace-etag-v1'

let memoryWorkspaceEtag: { endpoint: string; etag: string } | null = null

function resolveApiEndpoint(backend: BackendConfig, path: string): string {
  const base = backend.apiBaseUrl.trim().replace(/\/+$/, '')
  return `${base}${path}`
}

export function getStoredWorkspaceEtag(backend: BackendConfig): string | null {
  const endpoint = resolveApiEndpoint(backend, '/api/workspace')
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      const raw = globalThis.localStorage.getItem(WORKSPACE_ETAG_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as { endpoint?: string; etag?: string }
        if (parsed && parsed.endpoint === endpoint && typeof parsed.etag === 'string' && parsed.etag) {
          return parsed.etag
        }
      }
    }
  } catch {
    // Ignore storage access errors and fall back to memory cache
  }
  if (memoryWorkspaceEtag && memoryWorkspaceEtag.endpoint === endpoint) {
    return memoryWorkspaceEtag.etag
  }
  return null
}

export function setStoredWorkspaceEtag(backend: BackendConfig, etag: string | null): void {
  const endpoint = resolveApiEndpoint(backend, '/api/workspace')
  const cleaned = typeof etag === 'string' ? etag.trim() : ''
  if (!cleaned) {
    clearStoredWorkspaceEtag()
    return
  }
  memoryWorkspaceEtag = { endpoint, etag: cleaned }
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      globalThis.localStorage.setItem(
        WORKSPACE_ETAG_STORAGE_KEY,
        JSON.stringify({ endpoint, etag: cleaned }),
      )
    }
  } catch {
    // Ignore storage write errors
  }
}

export function clearStoredWorkspaceEtag(): void {
  memoryWorkspaceEtag = null
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      globalThis.localStorage.removeItem(WORKSPACE_ETAG_STORAGE_KEY)
    }
  } catch {
    // Ignore storage removal errors
  }
}

function buildHeaders(backend: BackendConfig, withJson = false): Record<string, string> {
  const headers: Record<string, string> = {}
  if (withJson) headers['Content-Type'] = 'application/json'
  const token = backend.apiToken.trim()
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

export function isCloudSyncReady(backend: BackendConfig): boolean {
  return backend.mode === 'api-server' && Boolean(backend.apiToken.trim())
}

export async function fetchCloudWorkspace(
  backend: BackendConfig,
  options?: { etag?: string | null },
): Promise<{
  ok: boolean
  notModified?: boolean
  snapshot: WorkspaceSnapshot | null
  updatedAt: string | null
  etag?: string | null
  error?: string
}> {
  if (!isCloudSyncReady(backend)) {
    return { ok: false, snapshot: null, updatedAt: null, error: '未配置云端令牌' }
  }
  const controller = new AbortController()
  const timer = globalThis.setTimeout(() => controller.abort(), SYNC_TIMEOUT_MS)
  try {
    const headers = buildHeaders(backend)
    const etagToSend =
      options && 'etag' in options ? (options.etag ?? null) : getStoredWorkspaceEtag(backend)
    if (etagToSend) {
      headers['If-None-Match'] = etagToSend
    }
    const res = await fetch(resolveApiEndpoint(backend, '/api/workspace'), {
      method: 'GET',
      headers,
      signal: controller.signal,
    })
    if (res.status === 304) {
      const responseEtag = res.headers.get('etag') ?? etagToSend ?? null
      if (responseEtag) {
        setStoredWorkspaceEtag(backend, responseEtag)
      }
      return {
        ok: true,
        notModified: true,
        snapshot: null,
        updatedAt: null,
        etag: responseEtag,
      }
    }
    if (!res.ok) {
      return {
        ok: false,
        snapshot: null,
        updatedAt: null,
        error: res.status === 401 ? '访问令牌无效 (HTTP 401)' : `HTTP ${res.status}`,
      }
    }
    const responseEtag = res.headers.get('etag')
    if (responseEtag) {
      setStoredWorkspaceEtag(backend, responseEtag)
    }
    const data = (await res.json()) as {
      ok?: boolean
      snapshot?: WorkspaceSnapshot | null
      updatedAt?: string | null
    }
    return {
      ok: true,
      notModified: false,
      snapshot: data.snapshot && data.snapshot.version === 3 ? data.snapshot : null,
      updatedAt: data.updatedAt ?? null,
      etag: responseEtag ?? null,
    }
  } catch (err) {
    return {
      ok: false,
      snapshot: null,
      updatedAt: null,
      error: err instanceof Error ? err.message : '网络异常',
    }
  } finally {
    globalThis.clearTimeout(timer)
  }
}

const KEEPALIVE_MAX_BYTES = 60 * 1024

export async function pushCloudWorkspace(
  snapshot: WorkspaceSnapshot,
  backend: BackendConfig,
  options?: { keepalive?: boolean },
): Promise<{ ok: boolean; updatedAt?: string; etag?: string | null; error?: string }> {
  if (!isCloudSyncReady(backend)) {
    return { ok: false, error: '未配置云端令牌' }
  }
  const body = JSON.stringify({ snapshot })
  const keepalive = Boolean(options?.keepalive)
  if (keepalive) {
    const byteLength =
      typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(body).byteLength : body.length
    if (byteLength > KEEPALIVE_MAX_BYTES) {
      return { ok: false, error: '快照体积超过 keepalive 限制，已保留本地副本' }
    }
  }
  const controller = keepalive ? null : new AbortController()
  const timer = controller ? globalThis.setTimeout(() => controller.abort(), SYNC_TIMEOUT_MS) : null
  try {
    const res = await fetch(resolveApiEndpoint(backend, '/api/workspace'), {
      method: 'PUT',
      headers: buildHeaders(backend, true),
      body,
      keepalive,
      signal: controller?.signal,
    })
    if (!res.ok) {
      return {
        ok: false,
        error: res.status === 401 ? '访问令牌无效 (HTTP 401)' : `HTTP ${res.status}`,
      }
    }
    const responseEtag = res.headers.get('etag')
    setStoredWorkspaceEtag(backend, responseEtag)
    const data = (await res.json()) as { updatedAt?: string }
    return { ok: true, updatedAt: data.updatedAt, etag: responseEtag ?? null }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : '网络异常' }
  } finally {
    if (timer !== null) globalThis.clearTimeout(timer)
  }
}
