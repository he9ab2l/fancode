import { beforeEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import indexHtml from '../../index.html?raw'
import {
  ACCENT_PRESETS,
  contrastRatio,
  getDefaultAppConfig,
  resolveAccentHex,
  resolveAccentInk,
  resolveOnAccent,
  SURFACE_DARK,
  SURFACE_LIGHT,
} from './config'
import { StoreProvider } from '../lib/store'
import { useConfigStore } from '../stores/useConfigStore'

const root = () => document.documentElement

function resetDom() {
  root().removeAttribute('data-theme')
  root().className = ''
  root().style.cssText = ''
}

function headScript(): string {
  const scripts = [...indexHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1])
  const found = scripts.find((s) => s.includes('fancode-config-v1'))
  if (!found) throw new Error('index.html 缺少首屏主题脚本')
  return found
}

function runHeadScript(config: Record<string, unknown>) {
  localStorage.setItem('fancode-config-v1', JSON.stringify({ state: { config }, version: 0 }))
  new Function(headScript())()
}

beforeEach(() => {
  localStorage.clear()
  resetDom()
  useConfigStore.getState().resetConfig()
})

describe('主题单链路与首屏同步', () => {
  it('首屏脚本与 config.ts 派生的强调色及代码字号 token 完全一致', () => {
    for (const preset of ACCENT_PRESETS) {
      for (const themeMode of ['light', 'dark'] as const) {
        resetDom()
        runHeadScript({ ...getDefaultAppConfig(), themeMode, accentPreset: preset.id })

        const accent = resolveAccentHex({ accentPreset: preset.id, customAccentHex: '#0e8064' }, themeMode)
        expect(root().dataset.theme, `${preset.id}/${themeMode}`).toBe(themeMode)
        expect(root().classList.contains('dark')).toBe(themeMode === 'dark')
        expect(root().style.getPropertyValue('--accent')).toBe(accent)
        expect(root().style.getPropertyValue('--accent-ink')).toBe(resolveAccentInk(accent, themeMode))
        expect(root().style.getPropertyValue('--on-accent')).toBe(resolveOnAccent(accent))
        expect(root().style.getPropertyValue('--code-size')).toBe(`${getDefaultAppConfig().codeFontSize}px`)
        expect(root().style.getPropertyValue('--code-lh')).toBe(String(getDefaultAppConfig().codeLineHeight))
      }
    }
  })

  it('data-theme 与 .dark class 始终同步，StoreProvider 不覆盖主题', async () => {
    useConfigStore.getState().updateConfig({ themeMode: 'dark' })
    expect(root().dataset.theme).toBe('dark')
    expect(root().classList.contains('dark')).toBe(true)

    const host = document.createElement('div')
    document.body.appendChild(host)
    const reactRoot = createRoot(host)
    await act(async () => {
      reactRoot.render(
        <StoreProvider>
          <span>probe</span>
        </StoreProvider>,
      )
    })
    expect(root().dataset.theme).toBe('dark')
    expect(root().classList.contains('dark')).toBe(true)

    await act(async () => {
      useConfigStore.getState().updateConfig({ themeMode: 'light' })
    })
    expect(root().dataset.theme).toBe('light')
    expect(root().classList.contains('dark')).toBe(false)

    await act(async () => reactRoot.unmount())
    host.remove()
  })
})

describe('强调色对比度 WCAG AA 自动校验', () => {
  it('所有预设及自定义极值色的按钮文字对比度 >= 4.5:1', () => {
    for (const preset of ACCENT_PRESETS) {
      for (const themeMode of ['light', 'dark'] as const) {
        const accent = resolveAccentHex({ accentPreset: preset.id, customAccentHex: '#0e8064' }, themeMode)
        const onAccent = resolveOnAccent(accent)
        expect(contrastRatio(onAccent, accent), `${preset.id}/${themeMode} onAccent`).toBeGreaterThanOrEqual(4.5)
      }
    }
    for (const customHex of ['#facc15', '#38bdf8', '#111827', '#ec4899']) {
      expect(contrastRatio(resolveOnAccent(customHex), customHex), customHex).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('所有预设及自定义色的强调文字色在对应表面对比度 >= 4.5:1', () => {
    for (const preset of ACCENT_PRESETS) {
      for (const themeMode of ['light', 'dark'] as const) {
        const accent = resolveAccentHex({ accentPreset: preset.id, customAccentHex: '#0e8064' }, themeMode)
        const ink = resolveAccentInk(accent, themeMode)
        const surface = themeMode === 'dark' ? SURFACE_DARK : SURFACE_LIGHT
        expect(contrastRatio(ink, surface), `${preset.id}/${themeMode} accentInk`).toBeGreaterThanOrEqual(4.5)
      }
    }
    for (const customHex of ['#facc15', '#22d3ee', '#1e1b4b']) {
      expect(contrastRatio(resolveAccentInk(customHex, 'light'), SURFACE_LIGHT)).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(resolveAccentInk(customHex, 'dark'), SURFACE_DARK)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('cn() 合并主按钮样式时同时保留 --on-accent 颜色与 length 字号变量', async () => {
    const { cn } = await import('../lib/utils')
    const merged = cn('bg-[var(--accent)] text-[var(--on-accent)]', 'h-8 px-3 text-[length:var(--text-sm)]')
    expect(merged).toContain('text-[var(--on-accent)]')
    expect(merged).toContain('text-[length:var(--text-sm)]')
  })
})
