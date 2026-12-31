// @vitest-environment node
import { describe, expect, it } from 'vitest'

const viteConfigPath = '../../vite.config.ts'

async function getResolveManualChunk() {
  const mod = (await import(/* @vite-ignore */ viteConfigPath)) as {
    resolveManualChunk: (id: string) => string | undefined
  }
  return mod.resolveManualChunk
}

describe('vite manualChunks 分包规则', () => {
  it('将 @monaco-editor/react、@monaco-editor/loader 与 monaco-editor 归入 monaco 分包而非 react', async () => {
    const resolveManualChunk = await getResolveManualChunk()
    expect(resolveManualChunk('/app/fancode/node_modules/@monaco-editor/react/dist/index.mjs')).toBe('monaco')
    expect(resolveManualChunk('/app/fancode/node_modules/@monaco-editor/loader/lib/es/index.js')).toBe('monaco')
    expect(resolveManualChunk('/app/fancode/node_modules/monaco-editor/editor/editor.api.js')).toBe('monaco')
    expect(resolveManualChunk('C:\\repo\\node_modules\\@monaco-editor\\react\\dist\\index.mjs')).toBe('monaco')
  })

  it('仅将 node_modules 下的 react、react-dom 与 react-router 包归入 react 分包', async () => {
    const resolveManualChunk = await getResolveManualChunk()
    expect(resolveManualChunk('/app/fancode/node_modules/react/index.js')).toBe('react')
    expect(resolveManualChunk('/app/fancode/node_modules/react-dom/client.js')).toBe('react')
    expect(resolveManualChunk('/app/fancode/node_modules/react-router/dist/index.js')).toBe('react')
    expect(resolveManualChunk('/app/fancode/node_modules/react-router-dom/dist/index.js')).toBe('react')
  })

  it('不将包含 /react/ 或 /react-dom/ 子路径的其他包误归入 react 分包', async () => {
    const resolveManualChunk = await getResolveManualChunk()
    expect(resolveManualChunk('/app/fancode/node_modules/@floating-ui/react-dom/dist/index.mjs')).toBeUndefined()
    expect(resolveManualChunk('/app/fancode/node_modules/zustand/esm/react.mjs')).toBeUndefined()
    expect(resolveManualChunk('/app/fancode/node_modules/zustand/esm/react/shallow.mjs')).toBeUndefined()
    expect(resolveManualChunk('/app/fancode/node_modules/jotai/esm/react.mjs')).toBeUndefined()
    expect(resolveManualChunk('/app/fancode/node_modules/jotai/esm/react/utils.mjs')).toBeUndefined()
    expect(resolveManualChunk('/app/fancode/src/react/helper.ts')).toBeUndefined()
  })

  it('将 Vite 共享 preload-helper 归入常驻 react 分包，避免被 Rollup 放进懒加载 monaco 分包', async () => {
    const resolveManualChunk = await getResolveManualChunk()
    expect(resolveManualChunk('\0vite/preload-helper.js')).toBe('react')
  })
})
