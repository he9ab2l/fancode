import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG, mergeConfig } from './config'

describe('Winc minimal config', () => {
  it('merges partial config cleanly and clamps numeric ranges', () => {
    const merged = mergeConfig({
      themeMode: 'light',
      codeFontSize: 99,
      sidebarWidth: 50,
      backend: {
        mode: 'api-server',
        apiBaseUrl: 'http://127.0.0.1:3456',
        apiToken: '  secret-tok  ',
      },
    })

    expect(merged.themeMode).toBe('light')
    expect(merged.codeFontSize).toBe(20)
    expect(merged.sidebarWidth).toBe(190)
    expect(merged.backend.mode).toBe('api-server')
    expect(merged.backend.apiToken).toBe('secret-tok')
    expect(merged.ai.model).toBe(DEFAULT_CONFIG.ai.model)
  })
})
