import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ThinkingCanvas from './ThinkingCanvas'
import type { CanvasBoard, CanvasNode } from '../lib/data'

function makeNode(id: string): CanvasNode {
  return { id, x: 0, y: 0, w: 100, h: 60, kind: 'box', title: id, body: '' }
}

function makeBoard(nodes: CanvasNode[]): CanvasBoard {
  return { id: 'b1', name: '画板', updatedAt: '刚刚', nodes, edges: [], strokes: [], historySnapshots: [] }
}

class FakeReader {
  onload: (() => void) | null = null
  result: string | null = null
  readAsDataURL() {}
}

describe('画板图片插入', () => {
  let reader: FakeReader
  const originalReader = globalThis.FileReader

  beforeEach(() => {
    reader = new FakeReader()
    globalThis.FileReader = vi.fn(() => reader) as unknown as typeof FileReader
  })

  afterEach(() => {
    globalThis.FileReader = originalReader
    vi.restoreAllMocks()
  })

  it('onload 发生在重渲染之后时，不会用旧快照覆盖新增节点', () => {
    const onUpdate = vi.fn()
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)

    const render = (nodes: CanvasNode[]) =>
      act(() =>
        root.render(
          <ThinkingCanvas
            boards={[makeBoard(nodes)]}
            activeBoard={makeBoard(nodes)}
            onSelectBoard={() => {}}
            onCreateBoard={() => {}}
            onDuplicateBoard={() => {}}
            onDeleteBoard={() => {}}
            onSaveSnapshot={() => {}}
            onRestoreSnapshot={() => {}}
            onUpdate={onUpdate}
          />,
        ),
      )

    render([makeNode('n1')])

    const paste = new Event('paste', { bubbles: true }) as ClipboardEvent
    Object.defineProperty(paste, 'clipboardData', {
      value: { items: [{ type: 'image/png', getAsFile: () => new File(['x'], 'a.png', { type: 'image/png' }) }] },
    })
    host.dispatchEvent(paste)

    // 触发粘贴到 onload 之间发生了一次外部更新（重渲染）。
    render([makeNode('n1'), makeNode('n2')])
    act(() => reader.onload?.())

    const calls = onUpdate.mock.calls
    const patch = calls[calls.length - 1]?.[0]
    expect(patch.nodes.map((n: CanvasNode) => n.id)).toEqual(['n1', 'n2', expect.stringMatching(/^img-/)])
    act(() => root.unmount())
    host.remove()
  })

  it('上传图片走同一状态源，不会覆盖重渲染后的节点', () => {
    const onUpdate = vi.fn()
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)

    const render = (nodes: CanvasNode[]) =>
      act(() =>
        root.render(
          <ThinkingCanvas
            boards={[makeBoard(nodes)]}
            activeBoard={makeBoard(nodes)}
            onSelectBoard={() => {}}
            onCreateBoard={() => {}}
            onDuplicateBoard={() => {}}
            onDeleteBoard={() => {}}
            onSaveSnapshot={() => {}}
            onRestoreSnapshot={() => {}}
            onUpdate={onUpdate}
          />,
        ),
      )

    render([makeNode('n1')])

    const input = host.querySelector<HTMLInputElement>('input[type="file"]')
    expect(input).not.toBeNull()
    const file = new File(['x'], 'shot.png', { type: 'image/png' })
    Object.defineProperty(input!, 'files', { value: [file], configurable: true })
    act(() => {
      input!.dispatchEvent(new Event('change', { bubbles: true }))
    })

    render([makeNode('n1'), makeNode('n2')])
    act(() => reader.onload?.())

    const calls = onUpdate.mock.calls
    const patch = calls[calls.length - 1]?.[0]
    expect(patch.nodes.map((n: CanvasNode) => n.id)).toEqual(['n1', 'n2', expect.stringMatching(/^img-/)])
    expect(patch.nodes[2].title).toBe('shot.png')
    act(() => root.unmount())
    host.remove()
  })
})
