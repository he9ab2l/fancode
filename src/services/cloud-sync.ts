import type { BackendConfig } from '../core/config'
import type { WorkspaceSnapshot } from '../types/ide'

const SYNC_TIMEOUT_MS = 10000

function resolveApiEndpoint(backend: BackendConfig, path: string): string {
  const base = backend.apiBaseUrl.trim().replace(/\/+$/, '')
  return `${base}${path}`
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
): Promise<{ ok: boolean; snapshot: WorkspaceSnapshot | null; updatedAt: string | null; error?: string }> {
  if (!isCloudSyncReady(backend)) {
    return { ok: false, snapshot: null, updatedAt: null, error: '未配置云端令牌' }
  }
  const controller = new AbortController()
  const timer = globalThis.setTimeout(() => controller.abort(), SYNC_TIMEOUT_MS)
  try {
    const res = await fetch(resolveApiEndpoint(backend, '/api/workspace'), {
      method: 'GET',
      headers: buildHeaders(backend),
      signal: controller.signal,
    })
    if (!res.ok) {
      return {
        ok: false,
        snapshot: null,
        updatedAt: null,
        error: res.status === 401 ? '访问令牌无效 (HTTP 401)' : `HTTP ${res.status}`,
      }
    }
    const data = (await res.json()) as {
      ok?: boolean
      snapshot?: WorkspaceSnapshot | null
      updatedAt?: string | null
    }
    return {
      ok: true,
      snapshot: data.snapshot && data.snapshot.version === 3 ? data.snapshot : null,
      updatedAt: data.updatedAt ?? null,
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
): Promise<{ ok: boolean; updatedAt?: string; error?: string }> {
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
    const data = (await res.json()) as { updatedAt?: string }
    return { ok: true, updatedAt: data.updatedAt }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : '网络异常' }
  } finally {
    if (timer !== null) globalThis.clearTimeout(timer)
  }
}
