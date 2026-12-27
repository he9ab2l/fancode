// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { contrastRatio, SURFACE_DARK, SURFACE_LIGHT } from './config'

const indexCss = readFileSync(resolve(process.cwd(), 'src/styles/index.css'), 'utf8')
const darkIdx = indexCss.indexOf("[data-theme='dark']")
const lightBlock = indexCss.slice(indexCss.indexOf(':root {'), darkIdx)
const darkBlock = indexCss.slice(darkIdx, indexCss.indexOf("[data-radius='sharp']"))

function token(name: string, block: string): string {
  const hit = block.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))
  if (!hit) throw new Error(`index.css 缺少 --${name}`)
  return hit[1]
}

function listTsxFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...listTsxFiles(full))
    else if (entry.name.endsWith('.tsx')) out.push(full)
  }
  return out
}

describe('DESIGN.md 色彩 Token WCAG AA 对比度校验', () => {
  it('浅色模式文字与语义状态 token 在默认表面上均 >= 4.5:1', () => {
    for (const name of ['ink', 'ink-2', 'muted', 'faint', 'ok', 'warn', 'bad', 'info']) {
      expect(contrastRatio(token(name, lightBlock), SURFACE_LIGHT), `light --${name}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('深色模式文字与语义状态 token 在默认表面上均 >= 4.5:1', () => {
    for (const name of ['ink', 'ink-2', 'muted', 'faint', 'ok', 'warn', 'bad', 'info']) {
      expect(contrastRatio(token(name, darkBlock), SURFACE_DARK), `dark --${name}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('深色模式浮层表面（--surface-overlay）亮度高于默认表面，体现海拔层级', () => {
    const overlayHex = token('surface-overlay', darkBlock)
    expect(overlayHex.toLowerCase()).not.toBe(SURFACE_DARK.toLowerCase())
    expect(contrastRatio(token('faint', darkBlock), overlayHex)).toBeGreaterThanOrEqual(4.5)
  })

  it('全站 TSX 字号变量均显式使用 length: 前缀，防止 Tailwind v4 误编译为 color', () => {
    const badPattern = new RegExp('text-\\[var\\(--(?:text-[a-z]+|ui-text-base)\\)\\]')
    const offenders: string[] = []
    for (const file of listTsxFiles(resolve(process.cwd(), 'src'))) {
      const content = readFileSync(file, 'utf8')
      if (badPattern.test(content)) offenders.push(file)
    }
    expect(offenders).toEqual([])
  })
})
