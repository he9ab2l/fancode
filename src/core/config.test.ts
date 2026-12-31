import { beforeEach, describe, expect, it } from 'vitest'
import { getOrderedNavModules, isModuleEnabled } from './config'
import { useConfigStore } from '../stores/useConfigStore'

describe('模块化与可调配置中心', () => {
  beforeEach(() => {
    localStorage.clear()
    useConfigStore.getState().resetConfig()
  })

  it('可关闭非锁定模块，且锁定模块无法被禁用', () => {
    const store = useConfigStore.getState()
    store.toggleModule('playground', false)
    expect(isModuleEnabled(useConfigStore.getState().config, 'playground')).toBe(false)

    // workspace 与 settings 锁定，即使调用关闭仍保持启用
    store.toggleModule('workspace', false)
    store.toggleModule('settings', false)
    expect(isModuleEnabled(useConfigStore.getState().config, 'workspace')).toBe(true)
    expect(isModuleEnabled(useConfigStore.getState().config, 'settings')).toBe(true)
  })

  it('导航顺序可调整，关闭模块后会从有序导航中自动隐藏', () => {
    const store = useConfigStore.getState()
    const before = getOrderedNavModules(store.config).map((m) => m.id)
    expect(before[0]).toBe('overview')
    expect(before[1]).toBe('workspace')

    store.moveNavModule('workspace', 'up')
    const reordered = getOrderedNavModules(useConfigStore.getState().config).map((m) => m.id)
    expect(reordered[0]).toBe('workspace')
    expect(reordered[1]).toBe('overview')

    store.toggleModule('stats', false)
    const hidden = getOrderedNavModules(useConfigStore.getState().config).map((m) => m.id)
    expect(hidden).not.toContain('stats')
  })

  it('外观配置可实时映射到 DOM 属性与 CSS 变量', () => {
    const store = useConfigStore.getState()
    store.updateConfig({
      themeMode: 'dark',
      accentPreset: 'custom',
      customAccentHex: '#2563eb',
      radius: 'sharp',
      density: 'comfortable',
      codeFontSize: 15,
    })

    const root = document.documentElement
    expect(root.dataset.theme).toBe('dark')
    expect(root.dataset.radius).toBe('sharp')
    expect(root.dataset.density).toBe('comfortable')
    expect(root.style.getPropertyValue('--accent')).toBe('#2563eb')
    expect(root.style.getPropertyValue('--code-size')).toBe('15px')
  })

  it('配置支持导出与导入往返，坏 JSON 返回 false', () => {
    const store = useConfigStore.getState()
    store.updateConfig({ brandName: 'my-algo', codeFontSize: 14 })
    const raw = useConfigStore.getState().exportConfigJson()

    store.resetConfig()
    expect(useConfigStore.getState().config.brandName).toBe('fancode')

    expect(useConfigStore.getState().importConfigJson('{broken')).toBe(false)
    expect(useConfigStore.getState().importConfigJson(raw)).toBe(true)
    expect(useConfigStore.getState().config.brandName).toBe('my-algo')
    expect(useConfigStore.getState().config.codeFontSize).toBe(14)
  })

  it('导出配置不含 API Key 与后端访问令牌，导入无凭据配置时保留本机密钥', () => {
    const store = useConfigStore.getState()
    store.updateAi({ apiKey: 'sk-local-secret' })
    store.updateBackend({ apiToken: 'fancode-local-token' })
    store.updateConfig({ brandName: 'my-algo' })

    const raw = useConfigStore.getState().exportConfigJson()
    expect(raw).not.toContain('sk-local-secret')
    expect(raw).not.toContain('fancode-local-token')
    expect(JSON.parse(raw).ai.apiKey).toBe('')
    expect(JSON.parse(raw).backend.apiToken).toBe('')
    expect(useConfigStore.getState().config.ai.apiKey, '导出不应清空本机密钥').toBe('sk-local-secret')
    expect(useConfigStore.getState().config.backend.apiToken, '导出不应清空本机后端令牌').toBe('fancode-local-token')

    useConfigStore.getState().resetConfig()
    useConfigStore.getState().updateAi({ apiKey: 'sk-current' })
    useConfigStore.getState().updateBackend({ apiToken: 'fancode-current-token' })
    expect(useConfigStore.getState().importConfigJson(raw)).toBe(true)
    expect(useConfigStore.getState().config.brandName).toBe('my-algo')
    expect(useConfigStore.getState().config.ai.apiKey).toBe('sk-current')
    expect(useConfigStore.getState().config.backend.apiToken).toBe('fancode-current-token')
  })
})
