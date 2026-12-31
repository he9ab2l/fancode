import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  applyConfigToDocument,
  CONFIG_STORAGE_KEY,
  DEFAULT_CONFIG,
  mergeConfig,
  resolveTheme,
  type AppConfig,
} from '../core/config'

interface ConfigStoreState {
  config: AppConfig
  resolvedTheme: 'light' | 'dark'
  updateConfig: (patch: Partial<AppConfig>) => void
  updateBackend: (patch: Partial<AppConfig['backend']>) => void
  updateAi: (patch: Partial<AppConfig['ai']>) => void
  cycleTheme: () => void
  resetConfig: () => void
}

export const useConfigStore = create<ConfigStoreState>()(
  persist(
    (set, get) => ({
      config: structuredClone(DEFAULT_CONFIG),
      resolvedTheme: resolveTheme(DEFAULT_CONFIG.themeMode),

      updateConfig: (patch) => {
        const next = mergeConfig({ ...get().config, ...patch })
        const resolved = applyConfigToDocument(next)
        set({ config: next, resolvedTheme: resolved })
      },

      updateBackend: (patch) => {
        const cur = get().config
        const next = mergeConfig({ ...cur, backend: { ...cur.backend, ...patch } })
        set({ config: next })
      },

      updateAi: (patch) => {
        const cur = get().config
        const next = mergeConfig({ ...cur, ai: { ...cur.ai, ...patch } })
        set({ config: next })
      },

      cycleTheme: () => {
        const cur = get().config.themeMode
        const nextMode = cur === 'dark' ? 'light' : cur === 'light' ? 'system' : 'dark'
        get().updateConfig({ themeMode: nextMode })
      },

      resetConfig: () => {
        const next = structuredClone(DEFAULT_CONFIG)
        const resolved = applyConfigToDocument(next)
        set({ config: next, resolvedTheme: resolved })
      },
    }),
    {
      name: CONFIG_STORAGE_KEY,
      partialize: (state) => ({ config: state.config }),
      onRehydrateStorage: () => (state) => {
        if (!state) return
        const merged = mergeConfig(state.config)
        state.config = merged
        state.resolvedTheme = applyConfigToDocument(merged)
      },
    },
  ),
)

if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
  const mql = window.matchMedia('(prefers-color-scheme: dark)')
  const syncSystem = () => {
    const { config } = useConfigStore.getState()
    if (config.themeMode === 'system') {
      useConfigStore.setState({ resolvedTheme: applyConfigToDocument(config) })
    }
  }
  mql.addEventListener?.('change', syncSystem)
}
