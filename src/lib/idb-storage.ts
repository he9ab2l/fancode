import type { WorkspaceSnapshot } from '../types/ide'

const DB_NAME = 'fancode-ide-db'
const DB_VERSION = 1
const STORE_NAME = 'kv'
const WORKSPACE_KEY = 'workspace-v3'

/**
 * 统一工作区持久化抽象层：当前使用异步 IndexedDB（大容量、不阻塞主线程），
 * 后续接入个人云服务器文件/SQLite 同步时只需实现同一接口。
 */
export interface WorkspaceRepository {
  load(): Promise<WorkspaceSnapshot | null>
  save(snapshot: WorkspaceSnapshot): Promise<void>
  clear(): Promise<void>
}

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'))
  })
}

let memoryFallback: WorkspaceSnapshot | null = null

export const indexedDbWorkspaceRepository: WorkspaceRepository = {
  async load() {
    if (!hasIndexedDb()) return memoryFallback
    try {
      const db = await openDb()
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
      const db = await openDb()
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
    if (!hasIndexedDb()) return
    try {
      const db = await openDb()
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite')
        tx.objectStore(STORE_NAME).delete(WORKSPACE_KEY)
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error ?? new Error('IndexedDB clear failed'))
      })
    } catch {
      // ignore
    }
  },
}
