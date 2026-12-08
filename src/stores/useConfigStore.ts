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

interface ConfigStoreState {
  config: AppConfig
  resolvedTheme: 'light' | 'dark'
  updateConfig: (patch: Partial<AppConfig>) => void
  updateBackend: (patch: Partial<AppConfig['backend']>) => void
  updateAi: (patch: Partial<AppConfig['ai']>) => void
  toggleModule: (id: ModuleId, enabled?: boolean) => void
  moveNavModule: (id: ModuleId, direction: 'up' | 'down') => void
  reorderNavModule: (fromId: ModuleId, toId: ModuleId) => void
  resetConfig: () => void
  importConfigJson: (raw: string) => boolean
  exportConfigJson: () => string
  syncThemeFromSystem: () => void
}

/** 只写入样式影响 DOM 的键；其余键（名称、后端地址、AI 参数）不触发重排 */
const STYLE_KEYS = ['themeMode', 'accentPreset', 'customAccentHex', 'radius', 'density', 'codeFontSize', 'codeLineHeight'] as const

function sanitizeNavOrder(rawOrder: readonly string[]): ModuleId[] {
  const validSet = new Set(DEFAULT_NAV_ORDER)
  return [
    ...rawOrder.filter((id): id is ModuleId => validSet.has(id as ModuleId)),
    ...DEFAULT_NAV_ORDER.filter((id) => !rawOrder.includes(id)),
  ]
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
  const navOrder = sanitizeNavOrder(rawOrder)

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

      // 每次按键都会走这里：只做浅合并，样式键变化时才触碰 DOM
      updateConfig: (patch) => {
        set((state) => {
          const next: AppConfig = { ...state.config, ...patch }
          if ('enabledModules' in patch) {
            const enabledModules = { ...state.config.enabledModules, ...(patch.enabledModules ?? {}) }
            for (const key of Object.keys(enabledModules) as ModuleId[]) {
              if (getModuleDef(key)?.locked) enabledModules[key] = true
            }
            next.enabledModules = enabledModules
          }
          if (Array.isArray(patch.navOrder)) next.navOrder = sanitizeNavOrder(patch.navOrder)
          const needsDom = STYLE_KEYS.some((key) => key in patch)
          const resolvedTheme = needsDom
            ? applyConfigToDom(next, patch.themeMode !== undefined)
            : state.resolvedTheme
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

      reorderNavModule: (fromId, toId) => {
        if (fromId === 'settings' || toId === 'settings' || fromId === toId) return
        set((state) => {
          const movable: ModuleId[] = state.config.navOrder.filter((item) => item !== 'settings')
          const fromIdx = movable.indexOf(fromId)
          const toIdx = movable.indexOf(toId)
          if (fromIdx === -1 || toIdx === -1) return state
          const nextMovable = [...movable]
          const [picked] = nextMovable.splice(fromIdx, 1)
          nextMovable.splice(toIdx, 0, picked)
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
          // 配置文件不含凭据时保留本机已填写的 Key，避免导回配置把连接断掉
          if (!merged.ai.apiKey.trim()) merged.ai.apiKey = get().config.ai.apiKey
          const resolvedTheme = applyConfigToDom(merged, true)
          set({ config: merged, resolvedTheme })
          return true
        } catch {
          return false
        }
      },

      // 导出会离开本机（文件/剪贴板），不携带 API Key
      exportConfigJson: () => {
        const { ai, ...rest } = get().config
        return JSON.stringify({ ...rest, ai: { ...ai, apiKey: '' } }, null, 2)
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

// 系统外观变化时，仅当主题为「跟随系统」才重新解析并写回 DOM
if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  media.addEventListener('change', () => {
    if (useConfigStore.getState().config.themeMode === 'system') {
      useConfigStore.getState().syncThemeFromSystem()
    }
  })
}
