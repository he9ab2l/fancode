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
}

export const ACCENT_PRESETS: AccentPreset[] = [
  { id: 'emerald', label: '翡翠绿', light: '#0e8064', dark: '#10a37f' },
  { id: 'graphite', label: '石墨灰', light: '#18181b', dark: '#e4e4e7' },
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
  useLocalProxy?: boolean
}

export interface AppConfig {
  brandName: string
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
  sidebarWidth: number
  dailyGoalMinutes: number
  weeklyGoalMinutes: number
  dailyProblemGoal: number
  enabledModules: Record<ModuleId, boolean>
  navOrder: ModuleId[]
  backend: BackendConfig
  ai: AiConfig
}

export const SURFACE_LIGHT = '#ffffff'
export const SURFACE_DARK = '#121316'
export const BG_LIGHT = '#f5f6f8'
export const BG_DARK = '#0b0c0e'
const AA_TEXT = 4.5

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
    defaultRoute: '/overview',
    themeMode: 'system',
    accentPreset: 'emerald',
    customAccentHex: '#0e8064',
    radius: 'balanced',
    density: 'compact',
    codeFontSize: 13,
    codeLineHeight: 1.6,
    showLineNumbers: true,
    codeFolding: true,
    sidebarCollapsed: false,
    sidebarWidth: 184,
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
      useLocalProxy: false,
    },
  }
}

export function resolveThemeMode(mode: ThemeMode): ResolvedTheme {
  return resolveTheme(mode)
}

function normalizeHex(hex: string): string {
  const clean = hex.trim()
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean
  return '#0e8064'
}

export function relativeLuminance(hex: string): number {
  const clean = normalizeHex(hex).slice(1)
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(clean.slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** 按比例向目标色混合，在保持色相的前提下按需加深或提亮 */
export function mixHex(hex: string, target: string, amount: number): string {
  const from = normalizeHex(hex)
    .slice(1)
    .match(/../g)!
    .map((c) => parseInt(c, 16))
  const to = normalizeHex(target)
    .slice(1)
    .match(/../g)!
    .map((c) => parseInt(c, 16))
  const mixed = from.map((v, i) => Math.round(v + (to[i] - v) * amount))
  return `#${mixed.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

/** 实心强调色底上的文字：白或纯黑二选一，取对比度更高者（任意色相下均 >= 4.58:1） */
export function resolveOnAccent(accent: string): string {
  return contrastRatio(accent, '#ffffff') >= contrastRatio(accent, '#000000') ? '#ffffff' : '#000000'
}

/** 强调色作为文字时的颜色：按需向黑/白混色直至满足 WCAG AA（>= 4.6:1） */
export function resolveAccentInk(accent: string, resolvedTheme: ResolvedTheme): string {
  const surface = resolvedTheme === 'dark' ? SURFACE_DARK : SURFACE_LIGHT
  const toward = resolvedTheme === 'dark' ? '#ffffff' : '#000000'
  for (let step = 0; step <= 100; step += 1) {
    const candidate = mixHex(accent, toward, step / 100)
    if (contrastRatio(candidate, surface) >= AA_TEXT + 0.1) return candidate
  }
  return resolvedTheme === 'dark' ? '#ffffff' : '#000000'
}

export function resolveAccentHex(
  config: Pick<AppConfig, 'accentPreset' | 'customAccentHex'>,
  resolvedTheme: ResolvedTheme,
): string {
  if (config.accentPreset === 'custom') return normalizeHex(config.customAccentHex)
  const preset = ACCENT_PRESETS.find((p) => p.id === config.accentPreset) ?? ACCENT_PRESETS[0]
  return resolvedTheme === 'dark' ? preset.dark : preset.light
}

export interface AccentTokens {
  accent: string
  accentInk: string
  onAccent: string
}

export function resolveAccentTokens(
  config: Pick<AppConfig, 'accentPreset' | 'customAccentHex'>,
  resolvedTheme: ResolvedTheme,
): AccentTokens {
  const accent = resolveAccentHex(config, resolvedTheme)
  return {
    accent,
    accentInk: resolveAccentInk(accent, resolvedTheme),
    onAccent: resolveOnAccent(accent),
  }
}

/** 将可调外观配置同步到 DOM 属性与 CSS 自定义变量（唯一主题链路） */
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

  const { accent, accentInk, onAccent } = resolveAccentTokens(config, resolved)

  root.style.setProperty('--accent', accent)
  root.style.setProperty('--accent-ink', accentInk)
  root.style.setProperty('--on-accent', onAccent)
  root.style.setProperty('--code-size', `${config.codeFontSize}px`)
  root.style.setProperty('--code-lh', String(config.codeLineHeight))

  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', resolved === 'dark' ? BG_DARK : BG_LIGHT)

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
