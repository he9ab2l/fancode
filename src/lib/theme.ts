export type ThemeMode = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

const KEY = 'fancode-theme'

export function getThemeMode(): ThemeMode {
  const stored = localStorage.getItem(KEY)
  if (stored === 'system' || stored === 'light' || stored === 'dark') return stored
  return 'system'
}

export function resolveTheme(mode: ThemeMode): ResolvedTheme {
  if (mode === 'light' || mode === 'dark') return mode
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function applyTheme(mode: ThemeMode, suppressTransitions = false): ResolvedTheme {
  const root = document.documentElement
  const resolved = resolveTheme(mode)

  if (suppressTransitions) {
    root.classList.add('is-theme-switching')
  }

  root.dataset.theme = resolved
  root.style.colorScheme = resolved
  localStorage.setItem(KEY, mode)

  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) {
    meta.setAttribute('content', resolved === 'dark' ? '#090a0d' : '#f3f4f6')
  }

  if (suppressTransitions) {
    void root.offsetHeight
    requestAnimationFrame(() => {
      root.classList.remove('is-theme-switching')
    })
  }

  return resolved
}
