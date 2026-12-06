import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { StoreProvider, useStore } from './store'

type Api = ReturnType<typeof useStore>

function mount() {
  let api!: Api
  function Probe() {
    api = useStore()
    return null
  }
  const host = document.createElement('div')
  const root = createRoot(host)
  act(() => root.render(<StoreProvider><Probe /></StoreProvider>))
  return { api: () => api, unmount: () => act(() => root.unmount()) }
}

const KEY = 'fancode-state-v2'

describe('持久化写入', () => {
  let setItem: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    setItem = vi.spyOn(Storage.prototype, 'setItem')
  })

  afterEach(() => {
    setItem.mockRestore()
    vi.useRealTimers()
    localStorage.clear()
  })

  it('连续编辑在防抖窗口内只写一次 localStorage', () => {
    const { api, unmount } = mount()
    const writes = () => setItem.mock.calls.filter(([k]) => k === KEY).length

    act(() => {
      for (let i = 0; i < 20; i += 1) api().updatePrefs({ editorFontSize: 14 })
    })
    expect(writes(), '防抖窗口内不应写盘').toBe(0)

    act(() => vi.advanceTimersByTime(250))
    expect(writes(), '窗口结束后应恰好写一次').toBe(1)

    unmount()
  })

  it('关闭页面时立即落盘，丢掉的时间窗不影响数据', () => {
    const { api, unmount } = mount()
    const writes = () => setItem.mock.calls.filter(([k]) => k === KEY).length

    act(() => api().updatePrefs({ editorFontSize: 14 }))
    act(() => window.dispatchEvent(new Event('pagehide')))

    expect(writes()).toBe(1)
    const saved = JSON.parse(String(setItem.mock.calls.filter(([k]) => k === KEY).pop()?.[1]))
    expect(saved.prefs.editorFontSize).toBe(14)

    unmount()
  })

  it('导入的 JSON 走与加载相同的修复流程', () => {
    const { api, unmount } = mount()
    let ok = false
    act(() => {
      ok = api().importAllJson(JSON.stringify({ problems: [{ id: '9001', title: '残缺题目' }], tasks: null }))
    })

    expect(ok).toBe(true)
    expect(api().tasks.length).toBeGreaterThan(0)
    expect(api().problems).toHaveLength(1)
    expect(api().problems[0].cases).toHaveLength(1)
    expect(api().activeProblemId).toBe('9001')

    unmount()
  })
})
