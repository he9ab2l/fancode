import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  applyConfigToDom,
  createDefaultEnabledMap,
  DEFAULT_NAV_ORDER,
  getDefaultAppConfig,
  type AppConfig,
} from '../core/config'
import { getModuleDef, type ModuleId } from '../core/modules'

const VISUAL_CONFIG_KEYS: readonly (keyof AppConfig)[] = [
  'themeMode',
  'accentPreset',
  'customAccentHex',
  'radius',
  'density',
  'codeFontSize',
  'codeLineHeight',
]

function hasVisualChange(patch: Partial<AppConfig>): boolean {
  return VISUAL_CONFIG_KEYS.some((key) => patch[key] !== undefined)
}

interface ConfigStoreState {
  config: AppConfig
  resolvedTheme: 'light' | 'dark'
  updateConfig: (patch: Partial<AppConfig>) => void
  updateBackend: (patch: Partial<AppConfig['backend']>) => void
  updateAi: (patch: Partial<AppConfig['ai']>) => void
  toggleModule: (id: ModuleId, enabled?: boolean) => void
  moveNavModule: (id: ModuleId, direction: 'up' | 'down') => void
  resetConfig: () => void
  importConfigJson: (raw: string) => boolean
  exportConfigJson: () => string
  syncThemeFromSystem: () => void
}

function mergeWithDefaultConfig(raw: Partial<AppConfig> | undefined): AppConfig {
  const def = getDefaultAppConfig()
  if (!raw || typeof raw !== 'object') return def

  const enabledModules = { ...createDefaultEnabledMap(), ...(raw.enabledModules ?? {}) }
  // 锁定模块不允许被外部配置禁用
  for (const key of Object.keys(enabledModules) as ModuleId[]) {
    if (getModuleDef(key)?.locked) enabledModules[key] = true
  }

  const rawOrder = Array.isArray(raw.navOrder) ? raw.navOrder : DEFAULT_NAV_ORDER
  const validSet = new Set(DEFAULT_NAV_ORDER)
  const navOrder = [
    ...rawOrder.filter((id): id is ModuleId => validSet.has(id)),
    ...DEFAULT_NAV_ORDER.filter((id) => !rawOrder.includes(id)),
  ]

  return {
    ...def,
    ...raw,
    enabledModules,
    navOrder,
    backend: { ...def.backend, ...(raw.backend ?? {}) },
    ai: { ...def.ai, ...(raw.ai ?? {}) },
  }
}

const initialConfig = getDefaultAppConfig()

export const useConfigStore = create<ConfigStoreState>()(
  persist(
    (set, get) => ({
      config: initialConfig,
      resolvedTheme: applyConfigToDom(initialConfig, false),

      updateConfig: (patch) => {
        set((state) => {
          const next = mergeWithDefaultConfig({ ...state.config, ...patch })
          if (!hasVisualChange(patch)) {
            return { config: next }
          }
          const resolvedTheme = applyConfigToDom(next, patch.themeMode !== undefined)
          return { config: next, resolvedTheme }
        })
      },

      updateBackend: (patch) => {
        set((state) => ({
          config: { ...state.config, backend: { ...state.config.backend, ...patch } },
        }))
      },

      updateAi: (patch) => {
        set((state) => ({
          config: { ...state.config, ai: { ...state.config.ai, ...patch } },
        }))
      },

      toggleModule: (id, enabled) => {
        const def = getModuleDef(id)
        if (def?.locked) return
        set((state) => {
          const current = state.config.enabledModules[id] ?? def?.defaultEnabled ?? true
          const nextVal = enabled ?? !current
          return {
            config: {
              ...state.config,
              enabledModules: { ...state.config.enabledModules, [id]: nextVal },
            },
          }
        })
      },

      moveNavModule: (id, direction) => {
        if (id === 'settings') return
        set((state) => {
          const movable: ModuleId[] = state.config.navOrder.filter((item) => item !== 'settings')
          const idx = movable.indexOf(id)
          if (idx === -1) return state
          const targetIdx = direction === 'up' ? idx - 1 : idx + 1
          if (targetIdx < 0 || targetIdx >= movable.length) return state
          const nextMovable = [...movable]
          const [picked] = nextMovable.splice(idx, 1)
          nextMovable.splice(targetIdx, 0, picked)
          return {
            config: {
              ...state.config,
              navOrder: [...nextMovable, 'settings'],
            },
          }
        })
      },

      resetConfig: () => {
        const fresh = getDefaultAppConfig()
        const resolvedTheme = applyConfigToDom(fresh, true)
        set({ config: fresh, resolvedTheme })
      },

      importConfigJson: (raw) => {
        try {
          const parsed = JSON.parse(raw) as Partial<AppConfig>
          const merged = mergeWithDefaultConfig(parsed)
          // 配置文件不含凭据时保留本机已填写的 Key 与后端令牌，避免导回配置把连接断掉
          if (!merged.ai.apiKey.trim()) merged.ai.apiKey = get().config.ai.apiKey
          if (!(merged.backend.apiToken ?? '').trim()) merged.backend.apiToken = get().config.backend.apiToken ?? ''
          const resolvedTheme = applyConfigToDom(merged, true)
          set({ config: merged, resolvedTheme })
          return true
        } catch {
          return false
        }
      },

      // 导出会离开本机（文件/剪贴板），不携带 API Key 与后端访问令牌
      exportConfigJson: () => {
        const { ai, backend, ...rest } = get().config
        return JSON.stringify(
          {
            ...rest,
            backend: { ...backend, apiToken: '' },
            ai: { ...ai, apiKey: '' },
          },
          null,
          2,
        )
      },

      syncThemeFromSystem: () => {
        const { config } = get()
        if (config.themeMode === 'system') {
          set({ resolvedTheme: applyConfigToDom(config, true) })
        }
      },
    }),
    {
      name: 'fancode-config-v1',
      partialize: (state) => ({ config: state.config }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          const merged = mergeWithDefaultConfig(state.config)
          state.config = merged
          state.resolvedTheme = applyConfigToDom(merged, false)
        }
      },
    },
  ),
)
