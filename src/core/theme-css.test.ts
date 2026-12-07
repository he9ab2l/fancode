// @vitest-environment node
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { contrastRatio, SURFACE_LIGHT } from './config'

const indexCss = readFileSync(resolve(process.cwd(), 'src/styles/index.css'), 'utf8')
const lightBlock = indexCss.slice(indexCss.indexOf(':root {'), indexCss.indexOf("[data-theme='dark']"))

function token(name: string, block = lightBlock): string {
  const hit = block.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))
  if (!hit) throw new Error(`index.css 缺少 --${name}`)
  return hit[1]
}

describe('index.css 浅色 token 对比度', () => {
  it('解析到了 :root 浅色块', () => {
    expect(lightBlock.length).toBeGreaterThan(500)
  })

  it('次要文字 / 成功 / 警示 token 在白底上 >= 4.5', () => {
    for (const name of ['faint', 'ok', 'warn', 'muted']) {
      expect(contrastRatio(token(name), SURFACE_LIGHT), `--${name} 在浅色底上`).toBeGreaterThanOrEqual(4.5)
    }
  })
})
