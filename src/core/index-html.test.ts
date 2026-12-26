import { describe, expect, it } from 'vitest'
import indexHtml from '../../index.html?raw'
import { ACCENT_PRESETS } from './config'

describe('index.html 首屏注入', () => {
  it('强调色与文字对比色预设均与 ACCENT_PRESETS 保持一致', () => {
    for (const preset of ACCENT_PRESETS) {
      expect(indexHtml, `index.html 缺少 ${preset.id} 强调色预设`).toContain(
        `${preset.id}: ['${preset.light}', '${preset.dark}']`,
      )
      expect(indexHtml, `index.html 缺少 ${preset.id} 对比文字色预设`).toContain(
        `${preset.id}: ['${preset.inkLight}', '${preset.inkDark}']`,
      )
    }
  })
})
