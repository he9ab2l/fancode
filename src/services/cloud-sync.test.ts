import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BackendConfig } from '../core/config'
import { useConfigStore } from '../stores/useConfigStore'
import { useIdeStore } from '../stores/useIdeStore'
import {
  clearStoredWorkspaceEtag,
  fetchCloudWorkspace,
  getStoredWorkspaceEtag,
  pushCloudWorkspace,
  setStoredWorkspaceEtag,
} from './cloud-sync'

const TEST_BACKEND: BackendConfig = {
  mode: 'api-server',
  apiBaseUrl: 'https://code.fan666.tech',
  apiToken: 'test-token-123',
}

describe('cloud-sync ETag & 304 Not Modified handling', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    clearStoredWorkspaceEtag()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    clearStoredWorkspaceEtag()
  })

  it('stores ETag on 200 OK, sends If-None-Match on subsequent GET, and handles 304 Not Modified', async () => {
    const calls: { url: string; headers: Record<string, string> }[] = []
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = (init?.headers ?? {}) as Record<string, string>
      calls.push({ url: String(input), headers })
      if (calls.length === 1) {
        return new Response(
          JSON.stringify({
            ok: true,
            updatedAt: '2026-01-01T00:00:00.000Z',
            snapshot: { version: 3, folders: ['cloud'], files: [], problems: [] },
          }),
          {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              ETag: 'W/"1024-1700000000000"',
            },
          },
        )
      }
      return new Response(null, {
        status: 304,
        headers: {
          ETag: 'W/"1024-1700000000000"',
        },
      })
    }) as typeof fetch

    const first = await fetchCloudWorkspace(TEST_BACKEND)
    expect(first.ok).toBe(true)
    expect(first.notModified).toBe(false)
    expect(first.etag).toBe('W/"1024-1700000000000"')
    expect(first.snapshot?.folders).toEqual(['cloud'])
    expect(calls[0].headers['If-None-Match']).toBeUndefined()
    expect(getStoredWorkspaceEtag(TEST_BACKEND)).toBe('W/"1024-1700000000000"')

    const second = await fetchCloudWorkspace(TEST_BACKEND)
    expect(second.ok).toBe(true)
    expect(second.notModified).toBe(true)
    expect(second.snapshot).toBeNull()
    expect(second.etag).toBe('W/"1024-1700000000000"')
    expect(calls[1].headers['If-None-Match']).toBe('W/"1024-1700000000000"')
  })

  it('updates stored ETag after pushCloudWorkspace succeeds', async () => {
    globalThis.fetch = vi.fn(async () => {
      return new Response(JSON.stringify({ ok: true, updatedAt: '2026-01-02T00:00:00.000Z' }), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          ETag: 'W/"2048-1700000001000"',
        },
      })
    }) as typeof fetch

    const snap = {
      version: 3 as const,
      folders: ['updated'],
      files: [],
      problems: [],
      notes: [],
      whiteboards: [],
      templates: [],
      runHistory: [],
      openTabs: [],
      activeTabId: null,
      splitTabId: null,
      sidebarView: 'files' as const,
    }

    const res = await pushCloudWorkspace(snap, TEST_BACKEND)
    expect(res.ok).toBe(true)
    expect(res.etag).toBe('W/"2048-1700000001000"')
    expect(getStoredWorkspaceEtag(TEST_BACKEND)).toBe('W/"2048-1700000001000"')
  })

  it('treats 304 Not Modified as a no-op sync hit in useIdeStore.syncFromCloud()', async () => {
    const prevConfig = useConfigStore.getState().config
    useConfigStore.setState({
      config: {
        ...prevConfig,
        backend: TEST_BACKEND,
      },
    })
    setStoredWorkspaceEtag(TEST_BACKEND, 'W/"555-1700000005000"')

    const beforeFolders = [...useIdeStore.getState().folders]
    const fetchSpy = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.method).toBe('GET')
      const headers = (init?.headers ?? {}) as Record<string, string>
      expect(headers['If-None-Match']).toBe('W/"555-1700000005000"')
      return new Response(null, {
        status: 304,
        headers: { ETag: 'W/"555-1700000005000"' },
      })
    })
    globalThis.fetch = fetchSpy as typeof fetch

    try {
      const result = await useIdeStore.getState().syncFromCloud()
      expect(result.ok).toBe(true)
      expect(useIdeStore.getState().cloudSyncState).toBe('synced')
      expect(useIdeStore.getState().folders).toEqual(beforeFolders)
      // Must not trigger a fallback PUT when server returns 304
      expect(fetchSpy).toHaveBeenCalledTimes(1)
    } finally {
      useConfigStore.setState({ config: prevConfig })
    }
  })
})
