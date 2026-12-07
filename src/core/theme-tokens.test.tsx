import { beforeEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import indexHtml from '../../index.html?raw'
import {
  ACCENT_PRESETS,
  getDefaultAppConfig,
  resolveAccentHex,
  resolveAccentInk,
  resolveOnAccent,
  contrastRatio,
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

/** 抽出 index.html 里那段首屏内联脚本（不是带 src 的模块脚本） */
function headScript(): string {
  const scripts = [...indexHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1])
  const found = scripts.find((s) => s.includes('fancode-config-v1'))
  if (!found) throw new Error('index.html 缺少首屏主题脚本')
  return found
}

function runHeadScript(config: Record<string, unknown>) {
  localStorage.setItem('fancode-config-v1', JSON.stringify({ state: { config }, version: 0 }))
  // 内联脚本用 IIFE 包住，构造器执行即等价于浏览器首屏执行
  new Function(headScript())()
}

beforeEach(() => {
  localStorage.clear()
  resetDom()
  useConfigStore.getState().resetConfig()
})

describe('主题只有一条链路', () => {
  it('首屏脚本与 config.ts 派生的强调色 token 完全一致', () => {
    for (const preset of ACCENT_PRESETS) {
      for (const themeMode of ['light', 'dark'] as const) {
        resetDom()
        runHeadScript({ ...getDefaultAppConfig(), themeMode, accentPreset: preset.id })

        const accent = resolveAccentHex({ accentPreset: preset.id, customAccentHex: '#10a37f' }, themeMode)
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

  it('data-theme 与 .dark class 永远同步，StoreProvider 不再二次写主题', async () => {
    useConfigStore.getState().updateConfig({ themeMode: 'dark' })
    expect(root().dataset.theme).toBe('dark')
    expect(root().classList.contains('dark')).toBe(true)

    // 旧实现在挂载时用 store.prefs.themeMode 再写一次，会留下「浅色变量 + dark class」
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

describe('强调色 token 满足 WCAG AA', () => {
  it('全部预设的按钮文字对比度 >= 4.5', () => {
    for (const preset of ACCENT_PRESETS) {
      for (const themeMode of ['light', 'dark'] as const) {
        const accent = resolveAccentHex({ accentPreset: preset.id, customAccentHex: '#10a37f' }, themeMode)
        const onAccent = resolveOnAccent(accent)
        expect(contrastRatio(onAccent, accent), `${preset.id}/${themeMode} 按钮文字`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('全部预设的强调色文字对比度 >= 4.5', () => {
    for (const preset of ACCENT_PRESETS) {
      for (const themeMode of ['light', 'dark'] as const) {
        const accent = resolveAccentHex({ accentPreset: preset.id, customAccentHex: '#10a37f' }, themeMode)
        const ink = resolveAccentInk(accent, themeMode)
        const surface = themeMode === 'dark' ? SURFACE_DARK : SURFACE_LIGHT
        expect(contrastRatio(ink, surface), `${preset.id}/${themeMode} 强调色文字`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
})
