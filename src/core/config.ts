export type ThemeMode = 'light' | 'dark' | 'system'

export interface BackendConfig {
  mode: 'local-browser' | 'api-server'
  apiBaseUrl: string
  apiToken: string
}

export interface AiConfig {
  provider: 'offline-heuristic' | 'openai-compatible'
  baseUrl: string
  apiKey: string
  model: string
  useLocalProxy: boolean
}

export interface AppConfig {
  themeMode: ThemeMode
  sidebarCollapsed: boolean
  sidebarWidth: number
  splitRatio: number
  codeFontSize: number
  codeLineHeight: number
  showLineNumbers: boolean
  codeFolding: boolean
  backend: BackendConfig
  ai: AiConfig
}

export const CONFIG_STORAGE_KEY = 'fancode-winc-config-v1'

function isHostedProductionOrigin(): boolean {
  if (typeof window === 'undefined') return false
  const host = window.location.hostname
  return Boolean(host && host !== 'localhost' && host !== '127.0.0.1' && host !== '::1')
}

export const DEFAULT_CONFIG: AppConfig = {
  themeMode: 'dark',
  sidebarCollapsed: false,
  sidebarWidth: 256,
  splitRatio: 0.5,
  codeFontSize: 13,
  codeLineHeight: 1.55,
  showLineNumbers: true,
  codeFolding: true,
  backend: {
    mode: isHostedProductionOrigin() ? 'api-server' : 'local-browser',
    apiBaseUrl: isHostedProductionOrigin() ? '' : 'http://127.0.0.1:3456',
    apiToken: '',
  },
  ai: {
    provider: 'offline-heuristic',
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    model: 'gpt-4o-mini',
    useLocalProxy: false,
  },
}

export function resolveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'light' || mode === 'dark') return mode
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return 'dark'
}

export function mergeConfig(partial?: Partial<AppConfig> | null): AppConfig {
  if (!partial || typeof partial !== 'object') return structuredClone(DEFAULT_CONFIG)
  return {
    themeMode:
      partial.themeMode === 'light' || partial.themeMode === 'dark' || partial.themeMode === 'system'
        ? partial.themeMode
        : DEFAULT_CONFIG.themeMode,
    sidebarCollapsed:
      typeof partial.sidebarCollapsed === 'boolean'
        ? partial.sidebarCollapsed
        : DEFAULT_CONFIG.sidebarCollapsed,
    sidebarWidth:
      typeof partial.sidebarWidth === 'number' && Number.isFinite(partial.sidebarWidth)
        ? Math.min(400, Math.max(190, Math.round(partial.sidebarWidth)))
        : DEFAULT_CONFIG.sidebarWidth,
    splitRatio:
      typeof partial.splitRatio === 'number' && Number.isFinite(partial.splitRatio)
        ? Math.min(0.75, Math.max(0.25, Number(partial.splitRatio.toFixed(3))))
        : DEFAULT_CONFIG.splitRatio,
    codeFontSize:
      typeof partial.codeFontSize === 'number' && Number.isFinite(partial.codeFontSize)
        ? Math.min(20, Math.max(11, Math.round(partial.codeFontSize)))
        : DEFAULT_CONFIG.codeFontSize,
    codeLineHeight:
      typeof partial.codeLineHeight === 'number' && Number.isFinite(partial.codeLineHeight)
        ? Math.min(2, Math.max(1.3, Number(partial.codeLineHeight.toFixed(2))))
        : DEFAULT_CONFIG.codeLineHeight,
    showLineNumbers:
      typeof partial.showLineNumbers === 'boolean'
        ? partial.showLineNumbers
        : DEFAULT_CONFIG.showLineNumbers,
    codeFolding:
      typeof partial.codeFolding === 'boolean' ? partial.codeFolding : DEFAULT_CONFIG.codeFolding,
    backend: {
      mode: partial.backend?.mode === 'api-server' ? 'api-server' : 'local-browser',
      apiBaseUrl:
        typeof partial.backend?.apiBaseUrl === 'string'
          ? partial.backend.apiBaseUrl.trim()
          : DEFAULT_CONFIG.backend.apiBaseUrl,
      apiToken: typeof partial.backend?.apiToken === 'string' ? partial.backend.apiToken.trim() : '',
    },
    ai: {
      provider:
        partial.ai?.provider === 'openai-compatible' ? 'openai-compatible' : 'offline-heuristic',
      baseUrl:
        typeof partial.ai?.baseUrl === 'string' && partial.ai.baseUrl.trim()
          ? partial.ai.baseUrl.trim()
          : DEFAULT_CONFIG.ai.baseUrl,
      apiKey: typeof partial.ai?.apiKey === 'string' ? partial.ai.apiKey : '',
      model:
        typeof partial.ai?.model === 'string' && partial.ai.model.trim()
          ? partial.ai.model.trim()
          : DEFAULT_CONFIG.ai.model,
      useLocalProxy: Boolean(partial.ai?.useLocalProxy),
    },
  }
}

export function applyConfigToDocument(config: AppConfig): 'light' | 'dark' {
  const resolved = resolveTheme(config.themeMode)
  if (typeof document === 'undefined') return resolved
  const root = document.documentElement
  const prev = root.dataset.theme
  if (prev && prev !== resolved) {
    root.classList.add('theme-switching')
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => root.classList.remove('theme-switching'))
    })
  }
  root.dataset.theme = resolved
  root.classList.toggle('dark', resolved === 'dark')
  root.style.colorScheme = resolved
  root.style.setProperty('--code-size', `${config.codeFontSize}px`)
  root.style.setProperty('--code-lh', String(config.codeLineHeight))
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', resolved === 'dark' ? '#15171C' : '#E9EBEF')
  return resolved
}
