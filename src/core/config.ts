import { resolveTheme, type ResolvedTheme, type ThemeMode } from '../lib/theme'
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
  /** 浅色表面上的强调文字色（满足 >= 4.5:1 对比度） */
  inkLight: string
  /** 深色表面上的强调文字色（满足 >= 4.5:1 对比度） */
  inkDark: string
}

export const ACCENT_PRESETS: AccentPreset[] = [
  { id: 'emerald', label: '翡翠绿', light: '#10a37f', dark: '#10a37f', inkLight: '#0b7a5f', inkDark: '#34d399' },
  { id: 'graphite', label: '石墨灰', light: '#18181b', dark: '#e4e4e7', inkLight: '#18181b', inkDark: '#e4e4e7' },
  { id: 'cobalt', label: '精密钴蓝', light: '#2563eb', dark: '#3b82f6', inkLight: '#1d4ed8', inkDark: '#60a5fa' },
  { id: 'indigo', label: '克制靛蓝', light: '#4f46e5', dark: '#6366f1', inkLight: '#4338ca', inkDark: '#818cf8' },
  { id: 'amber', label: '暖琥珀', light: '#b45309', dark: '#d97706', inkLight: '#92400e', inkDark: '#fbbf24' },
  { id: 'rose', label: '深玫红', light: '#be123c', dark: '#e11d48', inkLight: '#9f1239', inkDark: '#fb7185' },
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

export function resolveThemeMode(mode: ThemeMode): ResolvedTheme {
  return resolveTheme(mode)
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

function shiftHexLightness(hex: string, factor: number): string {
  const clean = normalizeHex(hex).slice(1)
  const channels = [0, 2, 4].map((i) => {
    const v = parseInt(clean.slice(i, i + 2), 16)
    const next = factor >= 0 ? Math.round(v + (255 - v) * factor) : Math.round(v * (1 + factor))
    return Math.max(0, Math.min(255, next)).toString(16).padStart(2, '0')
  })
  return `#${channels.join('')}`
}

export function resolveAccentHex(
  config: Pick<AppConfig, 'accentPreset' | 'customAccentHex'>,
  resolvedTheme: ResolvedTheme,
): string {
  if (config.accentPreset === 'custom') return normalizeHex(config.customAccentHex)
  const preset = ACCENT_PRESETS.find((p) => p.id === config.accentPreset) ?? ACCENT_PRESETS[0]
  return resolvedTheme === 'dark' ? preset.dark : preset.light
}

export function resolveAccentInkHex(
  config: Pick<AppConfig, 'accentPreset' | 'customAccentHex'>,
  resolvedTheme: ResolvedTheme,
): string {
  if (config.accentPreset === 'custom') {
    const hex = normalizeHex(config.customAccentHex)
    const lum = relativeLuminance(hex)
    if (resolvedTheme === 'light' && lum > 0.22) return shiftHexLightness(hex, -0.24)
    if (resolvedTheme === 'dark' && lum < 0.28) return shiftHexLightness(hex, 0.32)
    return hex
  }
  const preset = ACCENT_PRESETS.find((p) => p.id === config.accentPreset) ?? ACCENT_PRESETS[0]
  return resolvedTheme === 'dark' ? preset.inkDark : preset.inkLight
}

/** 将可调外观配置同步到 DOM 属性与 CSS 自定义变量 */
export function applyConfigToDom(config: AppConfig, suppressTransitions = false): ResolvedTheme {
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
  const accentInk = resolveAccentInkHex(config, resolved)
  const lum = relativeLuminance(accent)
  const onAccent = lum > 0.42 ? '#09090b' : '#ffffff'

  root.style.setProperty('--accent', accent)
  root.style.setProperty('--accent-ink', accentInk)
  root.style.setProperty('--on-accent', onAccent)
  root.style.setProperty('--code-size', `${config.codeFontSize}px`)
  root.style.setProperty('--code-lh', String(config.codeLineHeight))

  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', resolved === 'dark' ? '#09090b' : '#f6f6f7')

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
