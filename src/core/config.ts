import type { ThemeMode } from '../lib/theme'
import { MODULE_REGISTRY, type ModuleDefinition, type ModuleId } from './modules'

export type AccentPresetId = 'emerald' | 'graphite' | 'cobalt' | 'indigo' | 'amber' | 'rose' | 'custom'
export type RadiusScale = 'sharp' | 'balanced' | 'soft'
export type DensityMode = 'compact' | 'comfortable'
export type DefaultLandingRoute = '/overview' | '/workspace' | '/problems'

export interface AccentPreset {
  id: Exclude<AccentPresetId, 'custom'>
  label: string
  light: string
  dark: string
}

export const ACCENT_PRESETS: AccentPreset[] = [
  { id: 'emerald', label: '翡翠绿 (Linear / OpenAI)', light: '#10a37f', dark: '#10a37f' },
  { id: 'graphite', label: '极简石墨', light: '#18181b', dark: '#e4e4e7' },
  { id: 'cobalt', label: '精密钴蓝', light: '#2563eb', dark: '#3b82f6' },
  { id: 'indigo', label: '克制靛蓝', light: '#4f46e5', dark: '#6366f1' },
  { id: 'amber', label: '暖琥珀', light: '#b45309', dark: '#d97706' },
  { id: 'rose', label: '深玫红', light: '#be123c', dark: '#e11d48' },
]

export interface BackendConfig {
  mode: 'local-browser' | 'api-server'
  apiBaseUrl: string
}

export interface AiConfig {
  provider: 'offline-heuristic' | 'openai-compatible'
  baseUrl: string
  model: string
  apiKey: string
}

export interface AppConfig {
  brandName: string
  brandSubtitle: string
  defaultRoute: DefaultLandingRoute
  themeMode: ThemeMode
  accentPreset: AccentPresetId
  customAccentHex: string
  radius: RadiusScale
  density: DensityMode
  codeFontSize: 12 | 13 | 14 | 15
  codeLineHeight: 1.5 | 1.6 | 1.75
  showLineNumbers: boolean
  codeFolding: boolean
  sidebarCollapsed: boolean
  autoSave: boolean
  dailyGoalMinutes: number
  weeklyGoalMinutes: number
  dailyProblemGoal: number
  enabledModules: Record<ModuleId, boolean>
  navOrder: ModuleId[]
  backend: BackendConfig
  ai: AiConfig
}

export function createDefaultEnabledMap(): Record<ModuleId, boolean> {
  const map = {} as Record<ModuleId, boolean>
  for (const mod of MODULE_REGISTRY) {
    map[mod.id] = mod.defaultEnabled
  }
  return map
}

export const DEFAULT_NAV_ORDER: ModuleId[] = MODULE_REGISTRY.filter((m) => m.category === 'nav')
  .sort((a, b) => a.defaultOrder - b.defaultOrder)
  .map((m) => m.id)

export function getDefaultAppConfig(): AppConfig {
  return {
    brandName: 'fancode',
    brandSubtitle: '算法工作台',
    defaultRoute: '/overview',
    themeMode: 'system',
    accentPreset: 'emerald',
    customAccentHex: '#10a37f',
    radius: 'balanced',
    density: 'compact',
    codeFontSize: 13,
    codeLineHeight: 1.6,
    showLineNumbers: true,
    codeFolding: true,
    sidebarCollapsed: false,
    autoSave: true,
    dailyGoalMinutes: 120,
    weeklyGoalMinutes: 600,
    dailyProblemGoal: 3,
    enabledModules: createDefaultEnabledMap(),
    navOrder: [...DEFAULT_NAV_ORDER],
    backend: {
      mode: 'local-browser',
      apiBaseUrl: 'http://127.0.0.1:3456',
    },
    ai: {
      provider: 'offline-heuristic',
      baseUrl: 'https://api.openai.com/v1',
      model: 'gpt-4o-mini',
      apiKey: '',
    },
  }
}

export function resolveThemeMode(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'light' || mode === 'dark') return mode
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return 'light'
}

function normalizeHex(hex: string): string {
  const clean = hex.trim()
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean
  return '#10a37f'
}

function relativeLuminance(hex: string): number {
  const clean = normalizeHex(hex).slice(1)
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(clean.slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function resolveAccentHex(config: Pick<AppConfig, 'accentPreset' | 'customAccentHex'>, resolvedTheme: 'light' | 'dark'): string {
  if (config.accentPreset === 'custom') return normalizeHex(config.customAccentHex)
  const preset = ACCENT_PRESETS.find((p) => p.id === config.accentPreset) ?? ACCENT_PRESETS[0]
  return resolvedTheme === 'dark' ? preset.dark : preset.light
}

/** 把可调配置立即同步到 DOM CSS 自定义属性与数据集 */
export function applyConfigToDom(config: AppConfig, suppressTransitions = false): 'light' | 'dark' {
  const resolved = resolveThemeMode(config.themeMode)
  if (typeof document === 'undefined') return resolved

  const root = document.documentElement
  if (suppressTransitions) {
    root.classList.add('theme-switching')
  }

  root.dataset.theme = resolved
  root.classList.toggle('dark', resolved === 'dark')
  root.style.colorScheme = resolved
  root.dataset.radius = config.radius
  root.dataset.density = config.density

  const accent = resolveAccentHex(config, resolved)
  const lum = relativeLuminance(accent)
  const onAccent = lum > 0.42 ? '#09090b' : '#ffffff'

  root.style.setProperty('--accent', accent)
  root.style.setProperty('--accent-ink', accent)
  root.style.setProperty('--on-accent', onAccent)
  root.style.setProperty('--code-size', `${config.codeFontSize}px`)
  root.style.setProperty('--code-lh', String(config.codeLineHeight))

  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', resolved === 'dark' ? '#09090b' : '#f5f5f7')

  try {
    localStorage.setItem('fancode-theme', config.themeMode)
  } catch {
    // Ignore storage errors
  }

  if (suppressTransitions) {
    window.setTimeout(() => root.classList.remove('theme-switching'), 40)
  }

  return resolved
}

export function isModuleEnabled(config: AppConfig, id: ModuleId): boolean {
  const def = MODULE_REGISTRY.find((m) => m.id === id)
  if (def?.locked) return true
  return config.enabledModules[id] ?? def?.defaultEnabled ?? true
}

export function getOrderedNavModules(config: AppConfig): ModuleDefinition[] {
  const navDefs = MODULE_REGISTRY.filter((m) => m.category === 'nav')
  const orderIndex = new Map(config.navOrder.map((id, idx) => [id, idx]))
  return [...navDefs]
    .sort((a, b) => (orderIndex.get(a.id) ?? a.defaultOrder) - (orderIndex.get(b.id) ?? b.defaultOrder))
    .filter((m) => m.id !== 'settings' && isModuleEnabled(config, m.id))
}
