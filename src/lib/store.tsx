import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useStore as useZustandStore } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import type { CanvasBoard, ProblemEntry } from '../types/domain'
import { createWorkspaceStore, type WorkspaceStoreApi } from './store/createWorkspaceStore'
import {
  getDefaultState,
  loadInitialState,
  repairPersistedState,
  SAVE_DEBOUNCE_MS,
  savePersistedState,
} from './store/persistence'
import type { PersistedState, RunResult, StoreValue, WorkspacePreferences, WorkspaceStoreState } from './store/types'

export { getDefaultState, loadInitialState, repairPersistedState }
export type { PersistedState, RunResult, StoreValue, WorkspacePreferences, WorkspaceStoreState }

export function selectActiveProblem(state: Pick<WorkspaceStoreState, 'problems' | 'activeProblemId'>): ProblemEntry {
  return state.problems.find((p) => p.id === state.activeProblemId) ?? state.problems[0]
}

export function selectActiveBoard(state: Pick<WorkspaceStoreState, 'problems' | 'activeProblemId'>): CanvasBoard {
  const active = selectActiveProblem(state)
  return active.boards.find((b) => b.id === active.activeBoardId) ?? active.boards[0]
}

const StoreApiContext = createContext<WorkspaceStoreApi | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const storeRef = useRef<WorkspaceStoreApi | null>(null)
  if (!storeRef.current) {
    storeRef.current = createWorkspaceStore()
  }
  const store = storeRef.current

  useEffect(() => {
    let persistTimer: number | null = null
    let savingTimer: number | null = null
    let dirty = false

    const flush = () => {
      if (persistTimer !== null) {
        window.clearTimeout(persistTimer)
        persistTimer = null
      }
      if (!dirty) return
      dirty = false
      savePersistedState(store.getState())
    }

    const unsubscribe = store.subscribe((state, prevState) => {
      if (state.persistedRevision !== prevState.persistedRevision) {
        dirty = true
        if (persistTimer !== null) window.clearTimeout(persistTimer)
        persistTimer = window.setTimeout(() => {
          persistTimer = null
          dirty = false
          savePersistedState(store.getState())
        }, SAVE_DEBOUNCE_MS)
      }

      if (state.saving && !prevState.saving) {
        if (savingTimer !== null) window.clearTimeout(savingTimer)
        savingTimer = window.setTimeout(() => {
          savingTimer = null
          store.getState().setSaving(false)
        }, 600)
      }
    })

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush()
    }

    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      unsubscribe()
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVisibility)
      if (persistTimer !== null) window.clearTimeout(persistTimer)
      if (savingTimer !== null) window.clearTimeout(savingTimer)
    }
  }, [store])

  return <StoreApiContext.Provider value={store}>{children}</StoreApiContext.Provider>
}

function useWorkspaceStoreApi(): WorkspaceStoreApi {
  const api = useContext(StoreApiContext)
  if (!api) throw new Error('useStore must be used inside StoreProvider')
  return api
}

/** 细粒度订阅，仅当 selector 返回值变化时触发当前组件重渲染 */
export function useStoreSelector<T>(selector: (state: WorkspaceStoreState) => T): T {
  const api = useWorkspaceStoreApi()
  return useZustandStore(api, selector)
}

/** 浅比较细粒度订阅，适合一次取多个字段或 action 组合 */
export function useStoreShallow<T>(selector: (state: WorkspaceStoreState) => T): T {
  const api = useWorkspaceStoreApi()
  return useZustandStore(api, useShallow(selector))
}

/** 完整状态兼容入口（新组件优先使用 useStoreSelector / useStoreShallow） */
export function useStore(): StoreValue {
  const state = useStoreSelector((s) => s)
  const activeProblem = useMemo(() => selectActiveProblem(state), [state.problems, state.activeProblemId])
  const activeBoard = useMemo(
    () => activeProblem.boards.find((b) => b.id === activeProblem.activeBoardId) ?? activeProblem.boards[0],
    [activeProblem.boards, activeProblem.activeBoardId],
  )
  return useMemo(
    () => ({
      ...state,
      activeProblem,
      activeBoard,
    }),
    [state, activeProblem, activeBoard],
  )
}
