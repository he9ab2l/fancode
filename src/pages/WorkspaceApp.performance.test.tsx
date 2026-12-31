import React, { act, type ComponentType } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { StoreProvider, useStoreSelector } from '../lib/store'
import { useConfigStore } from '../stores/useConfigStore'

const renderCounts = {
  WorkspaceApp: 0,
  WorkspaceLeftRail: 0,
  CodeEditor: 0,
  WorkspaceBottomDock: 0,
  ExcalidrawBoard: 0,
  DebugUnderstandPane: 0,
}

let latestCodeEditorProps: Record<string, unknown> | null = null

function instrumentComponent<T extends ComponentType<any>>(
  comp: T,
  onRender: (props: Record<string, unknown>) => void,
): T {
  // Preserve React.memo boundaries so removing React.memo or passing unstable props fails the test.
  if (typeof comp === 'object' && comp !== null && 'type' in comp && '$$typeof' in comp) {
    const memoComp = comp as unknown as {
      type: ComponentType<any>
      compare?: (prev: any, next: any) => boolean
    }
    const Inner = memoComp.type
    const TrackedInner = (props: any) => {
      onRender(props)
      return React.createElement(Inner, props)
    }
    return React.memo(TrackedInner, memoComp.compare) as unknown as T
  }
  const Tracked = (props: any) => {
    onRender(props)
    return React.createElement(comp, props)
  }
  return Tracked as unknown as T
}

vi.mock('../components/AppShell', async () => {
  const actual = await vi.importActual<typeof import('../components/AppShell')>('../components/AppShell')
  return {
    ...actual,
    default: instrumentComponent(actual.default, () => {
      renderCounts.WorkspaceApp += 1
    }),
  }
})

vi.mock('../components/workspace/WorkspaceLeftRail', async () => {
  const actual = await vi.importActual<typeof import('../components/workspace/WorkspaceLeftRail')>(
    '../components/workspace/WorkspaceLeftRail',
  )
  return {
    ...actual,
    default: instrumentComponent(actual.default, () => {
      renderCounts.WorkspaceLeftRail += 1
    }),
  }
})

vi.mock('../components/CodeEditor', async () => {
  const actual = await vi.importActual<typeof import('../components/CodeEditor')>('../components/CodeEditor')
  return {
    ...actual,
    CodeEditor: instrumentComponent(actual.CodeEditor, (props) => {
      renderCounts.CodeEditor += 1
      latestCodeEditorProps = props
    }),
  }
})

vi.mock('../components/workspace/WorkspaceBottomDock', async () => {
  const actual = await vi.importActual<typeof import('../components/workspace/WorkspaceBottomDock')>(
    '../components/workspace/WorkspaceBottomDock',
  )
  return {
    ...actual,
    default: instrumentComponent(actual.default, () => {
      renderCounts.WorkspaceBottomDock += 1
    }),
  }
})

vi.mock('../components/ExcalidrawBoard', async () => {
  const actual = await vi.importActual<typeof import('../components/ExcalidrawBoard')>(
    '../components/ExcalidrawBoard',
  )
  return {
    ...actual,
    default: instrumentComponent(actual.default, () => {
      renderCounts.ExcalidrawBoard += 1
    }),
  }
})

vi.mock('../components/DebugUnderstandPane', async () => {
  const actual = await vi.importActual<typeof import('../components/DebugUnderstandPane')>(
    '../components/DebugUnderstandPane',
  )
  return {
    ...actual,
    default: instrumentComponent(actual.default, () => {
      renderCounts.DebugUnderstandPane += 1
    }),
  }
})

import WorkspaceApp from './WorkspaceApp'

function resetCounts() {
  renderCounts.WorkspaceApp = 0
  renderCounts.WorkspaceLeftRail = 0
  renderCounts.CodeEditor = 0
  renderCounts.WorkspaceBottomDock = 0
  renderCounts.ExcalidrawBoard = 0
  renderCounts.DebugUnderstandPane = 0
}

let storeSetSaving: ((saving: boolean) => void) | null = null

function StoreProbe() {
  storeSetSaving = useStoreSelector((s) => s.setSaving)
  return null
}

const mounted: Array<{ root: Root; host: HTMLElement }> = []

async function mountWorkspace(path = '/workspace/001') {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push({ root, host })
  await act(async () => {
    root.render(
      <StoreProvider>
        <StoreProbe />
        <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes>
            <Route path="/workspace" element={<WorkspaceApp />} />
            <Route path="/workspace/:id" element={<WorkspaceApp />} />
          </Routes>
        </MemoryRouter>
      </StoreProvider>,
    )
  })
  return { host }
}

function findButtonByText(root: ParentNode, text: string): HTMLButtonElement {
  const btn = Array.from(root.querySelectorAll('button')).find((el) => el.textContent?.includes(text))
  if (!btn) throw new Error(`未找到按钮：${text}`)
  return btn
}

function dispatchPointer(el: Element, type: string, coords: { clientX?: number; clientY?: number }) {
  const evt = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: coords.clientX ?? 0,
    clientY: coords.clientY ?? 0,
  })
  Object.defineProperty(evt, 'pointerId', { value: 1 })
  el.dispatchEvent(evt)
}

beforeEach(() => {
  localStorage.clear()
  useConfigStore.getState().resetConfig()
  resetCounts()
  latestCodeEditorProps = null
  storeSetSaving = null
  // Ensure desktop width so opening companion panes does not auto-collapse left rail
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 1680 })
})

afterEach(() => {
  vi.useRealTimers()
  while (mounted.length > 0) {
    const item = mounted.pop()!
    act(() => item.root.unmount())
    item.host.remove()
  }
  document.body.innerHTML = ''
})

describe('WorkspaceApp render isolation and pane memoization', () => {
  test('focus timer ticks trigger zero re-renders of WorkspaceApp and all five panes', async () => {
    vi.useFakeTimers()
    const { host } = await mountWorkspace()

    // Open bottom dock and canvas companion pane
    await act(async () => {
      findButtonByText(host, '用例').click()
      findButtonByText(host, '画板').click()
    })

    const startTimerBtn = host.querySelector<HTMLButtonElement>('button[aria-label="开始专注计时"]')
    expect(startTimerBtn).not.toBeNull()

    resetCounts()

    await act(async () => {
      startTimerBtn!.click()
    })
    await act(async () => {
      vi.advanceTimersByTime(3000)
    })

    expect(host.textContent).toContain('00:03')
    expect(renderCounts.WorkspaceApp).toBe(0)
    expect(renderCounts.WorkspaceLeftRail).toBe(0)
    expect(renderCounts.CodeEditor).toBe(0)
    expect(renderCounts.WorkspaceBottomDock).toBe(0)
    expect(renderCounts.ExcalidrawBoard).toBe(0)

    // Switch companion to Debug / AI pane and verify timer ticks still trigger zero re-renders
    await act(async () => {
      findButtonByText(host, '调试 / AI').click()
    })
    resetCounts()

    await act(async () => {
      vi.advanceTimersByTime(2000)
    })

    expect(host.textContent).toContain('00:05')
    expect(renderCounts.WorkspaceApp).toBe(0)
    expect(renderCounts.WorkspaceLeftRail).toBe(0)
    expect(renderCounts.CodeEditor).toBe(0)
    expect(renderCounts.WorkspaceBottomDock).toBe(0)
    expect(renderCounts.DebugUnderstandPane).toBe(0)
  })

  test('toggling saving flag triggers zero re-renders of WorkspaceApp and all five panes', async () => {
    const { host } = await mountWorkspace()

    await act(async () => {
      findButtonByText(host, '用例').click()
      findButtonByText(host, '画板').click()
    })
    expect(storeSetSaving).not.toBeNull()

    resetCounts()

    await act(async () => {
      storeSetSaving!(true)
    })
    expect(host.textContent).toContain('已保存')

    await act(async () => {
      storeSetSaving!(false)
    })
    expect(host.textContent).not.toContain('已保存')

    expect(renderCounts.WorkspaceApp).toBe(0)
    expect(renderCounts.WorkspaceLeftRail).toBe(0)
    expect(renderCounts.CodeEditor).toBe(0)
    expect(renderCounts.WorkspaceBottomDock).toBe(0)
    expect(renderCounts.ExcalidrawBoard).toBe(0)
    expect(renderCounts.DebugUnderstandPane).toBe(0)
  })

  test('dragging left-rail, companion, and bottom-dock dividers avoids sibling pane re-renders and commits aria-valuenow', async () => {
    const { host } = await mountWorkspace()

    await act(async () => {
      findButtonByText(host, '用例').click()
      findButtonByText(host, '画板').click()
    })

    const railSep = host.querySelector<HTMLElement>('[role="separator"][aria-label="调整左侧栏宽度"]')
    const compSep = host.querySelector<HTMLElement>('[role="separator"][aria-label="调整右侧辅助面板宽度"]')
    const dockSep = host.querySelector<HTMLElement>('[role="separator"][aria-label="调整底部面板高度"]')
    expect(railSep).not.toBeNull()
    expect(compSep).not.toBeNull()
    expect(dockSep).not.toBeNull()

    const splitContainer = railSep!.parentElement!
    const dockContainer = dockSep!.parentElement!

    // 1. Left-rail drag: pointermove frames update CSS var with 0 renders, pointerup commits aria-valuenow
    resetCounts()
    await act(async () => {
      dispatchPointer(railSep!, 'pointerdown', { clientX: 280 })
      dispatchPointer(railSep!, 'pointermove', { clientX: 310 })
      dispatchPointer(railSep!, 'pointermove', { clientX: 340 })
      dispatchPointer(railSep!, 'pointermove', { clientX: 360 })
    })
    expect(splitContainer.style.getPropertyValue('--ws-rail-w')).toBe('360px')
    expect(renderCounts.WorkspaceApp).toBe(0)
    expect(renderCounts.WorkspaceLeftRail).toBe(0)
    expect(renderCounts.CodeEditor).toBe(0)
    expect(renderCounts.WorkspaceBottomDock).toBe(0)
    expect(renderCounts.ExcalidrawBoard).toBe(0)

    await act(async () => {
      dispatchPointer(railSep!, 'pointerup', { clientX: 360 })
    })
    expect(railSep!.getAttribute('aria-valuenow')).toBe('360')
    expect(renderCounts.WorkspaceLeftRail).toBe(0)
    expect(renderCounts.CodeEditor).toBe(0)
    expect(renderCounts.WorkspaceBottomDock).toBe(0)
    expect(renderCounts.ExcalidrawBoard).toBe(0)

    // 2. Companion divider drag
    resetCounts()
    await act(async () => {
      dispatchPointer(compSep!, 'pointerdown', { clientX: 800 })
      dispatchPointer(compSep!, 'pointermove', { clientX: 760 })
      dispatchPointer(compSep!, 'pointermove', { clientX: 720 })
    })
    expect(splitContainer.style.getPropertyValue('--ws-comp-w')).toBe('520px')
    expect(renderCounts.WorkspaceApp).toBe(0)
    expect(renderCounts.WorkspaceLeftRail).toBe(0)
    expect(renderCounts.CodeEditor).toBe(0)
    expect(renderCounts.WorkspaceBottomDock).toBe(0)
    expect(renderCounts.ExcalidrawBoard).toBe(0)

    await act(async () => {
      dispatchPointer(compSep!, 'pointerup', { clientX: 720 })
    })
    expect(compSep!.getAttribute('aria-valuenow')).toBe('520')
    expect(renderCounts.WorkspaceLeftRail).toBe(0)
    expect(renderCounts.CodeEditor).toBe(0)
    expect(renderCounts.WorkspaceBottomDock).toBe(0)
    expect(renderCounts.ExcalidrawBoard).toBe(0)

    // 3. Bottom-dock drag: stays completely local to WorkspaceBottomDock
    resetCounts()
    await act(async () => {
      dispatchPointer(dockSep!, 'pointerdown', { clientY: 500 })
      dispatchPointer(dockSep!, 'pointermove', { clientY: 460 })
      dispatchPointer(dockSep!, 'pointermove', { clientY: 420 })
    })
    expect(dockContainer.style.height).toBe('288px')
    expect(renderCounts.WorkspaceApp).toBe(0)
    expect(renderCounts.WorkspaceLeftRail).toBe(0)
    expect(renderCounts.CodeEditor).toBe(0)
    expect(renderCounts.WorkspaceBottomDock).toBe(0)
    expect(renderCounts.ExcalidrawBoard).toBe(0)

    await act(async () => {
      dispatchPointer(dockSep!, 'pointerup', { clientY: 420 })
    })
    expect(dockSep!.getAttribute('aria-valuenow')).toBe('288')
    expect(renderCounts.WorkspaceApp).toBe(0)
    expect(renderCounts.WorkspaceLeftRail).toBe(0)
    expect(renderCounts.CodeEditor).toBe(0)
    expect(renderCounts.ExcalidrawBoard).toBe(0)
  })

  test('CodeEditor onCursorLineChange is gated when debug/AI pane is closed', async () => {
    const { host } = await mountWorkspace()

    // Debug/AI pane starts closed -> onCursorLineChange must be undefined
    expect(latestCodeEditorProps).not.toBeNull()
    expect(latestCodeEditorProps!.onCursorLineChange).toBeUndefined()

    // Open Debug/AI pane -> onCursorLineChange becomes defined and updates selectedLine
    await act(async () => {
      findButtonByText(host, '调试 / AI').click()
    })
    expect(typeof latestCodeEditorProps!.onCursorLineChange).toBe('function')

    resetCounts()
    await act(async () => {
      ;(latestCodeEditorProps!.onCursorLineChange as (line: number) => void)(7)
    })
    expect(renderCounts.WorkspaceApp).toBe(1)
    expect(renderCounts.DebugUnderstandPane).toBe(1)

    // Close Debug/AI pane -> onCursorLineChange returns to undefined
    await act(async () => {
      findButtonByText(host, '调试 / AI').click()
    })
    expect(latestCodeEditorProps!.onCursorLineChange).toBeUndefined()
  })
})
