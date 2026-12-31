import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { CanvasBoard } from '../types/domain'

const capturedExcalidrawProps: Array<Record<string, unknown>> = []
const capturedSelectItems: Array<unknown> = []

vi.mock('@excalidraw/excalidraw', () => ({
  Excalidraw: (props: Record<string, unknown>) => {
    capturedExcalidrawProps.push(props)
    return <div data-testid="mock-excalidraw" />
  },
  convertToExcalidrawElements: (skeletons: unknown[]) => skeletons,
}))

vi.mock('@excalidraw/excalidraw/index.css', () => ({}))

vi.mock('./ui', async () => {
  const actual = await vi.importActual<typeof import('./ui')>('./ui')
  return {
    ...actual,
    Select: (props: any) => {
      if (props['aria-label'] === '选择画板') {
        capturedSelectItems.push(props.items)
      }
      return actual.Select(props)
    },
  }
})

const SAMPLE_BOARDS: CanvasBoard[] = [
  {
    id: 'b-1',
    name: '主画板',
    updatedAt: '刚刚',
    revision: 0,
    nodes: [],
    edges: [],
    strokes: [],
    sceneData: JSON.stringify({ elements: [] }),
    historySnapshots: [],
  },
  {
    id: 'b-2',
    name: '草稿画板',
    updatedAt: '刚刚',
    revision: 0,
    nodes: [],
    edges: [],
    strokes: [],
    sceneData: JSON.stringify({ elements: [] }),
    historySnapshots: [],
  },
]

const mounted: Array<{ root: Root; host: HTMLElement }> = []

beforeEach(() => {
  capturedExcalidrawProps.length = 0
  capturedSelectItems.length = 0
})

afterEach(() => {
  vi.unstubAllEnvs()
  while (mounted.length > 0) {
    const item = mounted.pop()!
    act(() => item.root.unmount())
    item.host.remove()
  }
  document.body.innerHTML = ''
})

describe('ExcalidrawBoard prop stability', () => {
  test('keeps initialData, UIOptions, excalidrawAPI, onChange, and board selector items referentially stable across re-renders', async () => {
    vi.stubEnv('MODE', 'development')
    vi.resetModules()
    const { default: ExcalidrawBoard } = await import('./ExcalidrawBoard')

    const noop = () => {}
    let triggerParentRender: (() => void) | null = null

    function Host() {
      const [tick, setTick] = useState(0)
      triggerParentRender = () => setTick((t) => t + 1)
      return (
        <div data-tick={tick}>
          <ExcalidrawBoard
            boards={SAMPLE_BOARDS}
            activeBoard={SAMPLE_BOARDS[0]}
            expanded={false}
            onToggleExpand={noop}
            onSelectBoard={noop}
            onCreateBoard={noop}
            onDuplicateBoard={noop}
            onDeleteBoard={noop}
            onSaveSnapshot={noop}
            onRestoreSnapshot={noop}
            onUpdateScene={noop}
          />
        </div>
      )
    }

    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    mounted.push({ root, host })

    await act(async () => {
      root.render(<Host />)
    })
    // Wait for async loadExcalidraw() promise to resolve
    await act(async () => {
      await Promise.resolve()
    })

    expect(capturedExcalidrawProps.length).toBeGreaterThanOrEqual(1)
    const initialRenderCount = capturedExcalidrawProps.length
    const firstProps = capturedExcalidrawProps[capturedExcalidrawProps.length - 1]
    const firstItems = capturedSelectItems[capturedSelectItems.length - 1]

    // 1. Unrelated parent re-render should be completely skipped by React.memo
    await act(async () => {
      triggerParentRender!()
    })
    expect(capturedExcalidrawProps.length).toBe(initialRenderCount)

    // 2. Internal ExcalidrawBoard state toggle (opening "新建画板" bar) re-renders ExcalidrawBoard
    //    but ExcalidrawComp and Select must still receive referentially identical props
    const newBoardBtn = host.querySelector<HTMLButtonElement>('button[aria-label="新建画板"]')
    expect(newBoardBtn).not.toBeNull()
    await act(async () => {
      newBoardBtn!.click()
    })

    expect(capturedExcalidrawProps.length).toBe(initialRenderCount + 1)
    const nextProps = capturedExcalidrawProps[capturedExcalidrawProps.length - 1]
    const nextItems = capturedSelectItems[capturedSelectItems.length - 1]

    expect(nextProps.initialData).toBe(firstProps.initialData)
    expect(nextProps.UIOptions).toBe(firstProps.UIOptions)
    expect(nextProps.excalidrawAPI).toBe(firstProps.excalidrawAPI)
    expect(nextProps.onChange).toBe(firstProps.onChange)
    expect(nextItems).toBe(firstItems)
  })
})
