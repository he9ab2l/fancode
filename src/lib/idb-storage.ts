import type { WorkspaceSnapshot } from '../types/ide'

const DB_NAME = 'fancode-ide-db'
const DB_VERSION = 1
const STORE_NAME = 'kv'
const WORKSPACE_KEY = 'workspace-v3'
const SYNC_META_KEY = 'workspace-sync-meta-v1'

export interface WorkspaceSyncMeta {
  localUpdatedAt: string | null
  lastSyncedRemoteAt: string | null
  hasUnsyncedChanges: boolean
}

const DEFAULT_SYNC_META: WorkspaceSyncMeta = {
  localUpdatedAt: null,
  lastSyncedRemoteAt: null,
  hasUnsyncedChanges: false,
}

/**
 * 统一工作区持久化抽象层：使用复用的异步 IndexedDB 连接（不泄漏句柄、不阻塞主线程）。
 */
export interface WorkspaceRepository {
  load(): Promise<WorkspaceSnapshot | null>
  save(snapshot: WorkspaceSnapshot): Promise<void>
  clear(): Promise<void>
  loadSyncMeta(): Promise<WorkspaceSyncMeta>
  saveSyncMeta(meta: WorkspaceSyncMeta): Promise<void>
  clearSyncMeta(): Promise<void>
}

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null
}

let dbPromise: Promise<IDBDatabase> | null = null

function getDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME)
        }
      }
      req.onsuccess = () => {
        const db = req.result
        db.onversionchange = () => {
          db.close()
          dbPromise = null
        }
        db.onclose = () => {
          dbPromise = null
        }
        resolve(db)
      }
      req.onerror = () => {
        dbPromise = null
        reject(req.error ?? new Error('Failed to open IndexedDB'))
      }
      req.onblocked = () => {
        dbPromise = null
        reject(new Error('IndexedDB open blocked'))
      }
    })
  }
  return dbPromise
}

let memoryFallback: WorkspaceSnapshot | null = null
let memorySyncMeta: WorkspaceSyncMeta = { ...DEFAULT_SYNC_META }

function normalizeSyncMeta(raw: unknown): WorkspaceSyncMeta {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SYNC_META }
  const obj = raw as Partial<WorkspaceSyncMeta>
  return {
    localUpdatedAt: typeof obj.localUpdatedAt === 'string' ? obj.localUpdatedAt : null,
    lastSyncedRemoteAt: typeof obj.lastSyncedRemoteAt === 'string' ? obj.lastSyncedRemoteAt : null,
    hasUnsyncedChanges: Boolean(obj.hasUnsyncedChanges),
  }
}

export const indexedDbWorkspaceRepository: WorkspaceRepository = {
  async load() {
    if (!hasIndexedDb()) return memoryFallback
    try {
      const db = await getDb()
      return await new Promise<WorkspaceSnapshot | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly')
        const req = tx.objectStore(STORE_NAME).get(WORKSPACE_KEY)
        req.onsuccess = () => {
          const val = req.result as WorkspaceSnapshot | undefined
          resolve(val && val.version === 3 ? val : null)
        }
        req.onerror = () => reject(req.error ?? new Error('IndexedDB read failed'))
      })
    } catch {
      return memoryFallback
    }
  },

  async save(snapshot) {
    memoryFallback = snapshot
    if (!hasIndexedDb()) return
    try {
      const db = await getDb()
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite')
        tx.objectStore(STORE_NAME).put(snapshot, WORKSPACE_KEY)
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed'))
      })
    } catch {
      // Fallback kept in memoryFallback
    }
  },

  async clear() {
    memoryFallback = null
    memorySyncMeta = { ...DEFAULT_SYNC_META }
    if (!hasIndexedDb()) return
    try {
      const db = await getDb()
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite')
        const store = tx.objectStore(STORE_NAME)
        store.delete(WORKSPACE_KEY)
        store.delete(SYNC_META_KEY)
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error ?? new Error('IndexedDB clear failed'))
      })
    } catch {
      // ignore
    }
  },

  async loadSyncMeta() {
    if (!hasIndexedDb()) return { ...memorySyncMeta }
    try {
      const db = await getDb()
      return await new Promise<WorkspaceSyncMeta>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly')
        const req = tx.objectStore(STORE_NAME).get(SYNC_META_KEY)
        req.onsuccess = () => resolve(normalizeSyncMeta(req.result))
        req.onerror = () => reject(req.error ?? new Error('IndexedDB meta read failed'))
      })
    } catch {
      return { ...memorySyncMeta }
    }
  },

  async saveSyncMeta(meta) {
    const clean = normalizeSyncMeta(meta)
    memorySyncMeta = clean
    if (!hasIndexedDb()) return
    try {
      const db = await getDb()
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite')
        tx.objectStore(STORE_NAME).put(clean, SYNC_META_KEY)
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error ?? new Error('IndexedDB meta write failed'))
      })
    } catch {
      // Fallback kept in memorySyncMeta
    }
  },

  async clearSyncMeta() {
    memorySyncMeta = { ...DEFAULT_SYNC_META }
    if (!hasIndexedDb()) return
    try {
      const db = await getDb()
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite')
        tx.objectStore(STORE_NAME).delete(SYNC_META_KEY)
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error ?? new Error('IndexedDB meta clear failed'))
      })
    } catch {
      // ignore
    }
  },
}
