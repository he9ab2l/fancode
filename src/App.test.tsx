import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { mergeConfig } from './core/config'
import { useConfigStore } from './stores/useConfigStore'
import { useIdeStore } from './stores/useIdeStore'

describe('Winc IDE Workbench', () => {
  let container: HTMLDivElement
  let root: ReturnType<typeof createRoot>

  beforeEach(async () => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    useConfigStore.getState().resetConfig()
    await useIdeStore.getState().resetWorkspace()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    act(() => {
      root.unmount()
    })
    container.remove()
  })

  it('渲染 Winc 双浮岛外壳、4 分段侧栏、单行标签栏与底部状态栏', async () => {
    await act(async () => {
      root.render(<App />)
    })

    expect(container.textContent).toContain('fancode')
    expect(container.textContent).toContain('文件')
    expect(container.textContent).toContain('题库')
    expect(container.textContent).toContain('笔记')
    expect(container.textContent).toContain('统计')
    expect(container.textContent).toContain('两数之和')
    expect(container.textContent).toContain('运行')
    expect(container.textContent).toContain('设置')
  })

  it('支持切换侧栏 4 个视图、打开文件/笔记/统计标签以及唯一规范化的抽屉切换按钮', async () => {
    await act(async () => {
      root.render(<App />)
    })

    const clickTab = (label: string) => {
      const btn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === label,
      )
      expect(btn).toBeTruthy()
      act(() => {
        btn!.click()
      })
    }

    clickTab('文件')
    expect(container.textContent).toContain('main.cpp')
    expect(container.textContent).toContain('lis.py')
    expect(container.textContent).toContain('binary_search.ts')

    clickTab('笔记')
    expect(container.textContent).toContain('滑动窗口与双指针套路')
    expect(container.textContent).toContain('算法草图白板')

    clickTab('统计')
    expect(container.textContent).toContain('打开完整学习仪表盘')

    // Canonical drawer toggles live only in WincTabBar with aria-pressed
    const aiButtons = container.querySelectorAll('[aria-label="切换 AI 助手"]')
    const runnerButtons = container.querySelectorAll('[aria-label="切换运行输出抽屉"]')
    expect(aiButtons).toHaveLength(1)
    expect(runnerButtons).toHaveLength(1)

    const aiBtn = aiButtons[0] as HTMLButtonElement
    expect(aiBtn.getAttribute('aria-pressed')).toBe('false')
    expect(container.querySelector('[aria-label="AI 助手"]')).toBeNull()
    act(() => {
      aiBtn.click()
    })
    expect(aiBtn.getAttribute('aria-pressed')).toBe('true')
    expect(container.querySelector('[aria-label="AI 助手"]')).not.toBeNull()
  })

  it('支持新建多语言文件、新建题目、导出/导入 JSON 备份与删除撤销', async () => {
    const store = useIdeStore.getState()
    const f = store.createFile('demo.rs', 'rust-lab', 'fn main() {}')
    expect(f.language).toBe('rust')

    const p = store.createProblem({
      title: '合并区间',
      difficulty: '中等',
      language: 'python',
      sampleInput: '[[1,3],[2,6]]',
      sampleOutput: '[[1,6]]',
    })
    expect(p.language).toBe('python')
    expect(p.cases).toHaveLength(1)

    // Delete & Undo restores file and tab cleanly
    useIdeStore.getState().deleteFile(f.id)
    expect(useIdeStore.getState().files.some((x) => x.id === f.id)).toBe(false)
    expect(useIdeStore.getState().pendingUndo?.kind).toBe('file')
    useIdeStore.getState().undoLastDelete()
    expect(useIdeStore.getState().files.some((x) => x.id === f.id)).toBe(true)

    const backup = useIdeStore.getState().exportWorkspaceJson()
    await useIdeStore.getState().resetWorkspace()
    expect(useIdeStore.getState().files.some((x) => x.name === 'demo.rs')).toBe(false)

    const res = useIdeStore.getState().importWorkspaceJson(backup)
    expect(res.ok).toBe(true)
    expect(useIdeStore.getState().files.some((x) => x.name === 'demo.rs')).toBe(true)

    // Crafted backup with unexpected keys cannot overwrite live store actions
    const crafted = JSON.stringify({
      ...JSON.parse(backup),
      resetWorkspace: 'pwned',
      deleteFile: null,
      extraInjectedKey: 123,
    })
    expect(useIdeStore.getState().importWorkspaceJson(crafted).ok).toBe(true)
    expect(typeof useIdeStore.getState().resetWorkspace).toBe('function')
    expect(typeof useIdeStore.getState().deleteFile).toBe('function')
    expect((useIdeStore.getState() as unknown as Record<string, unknown>).extraInjectedKey).toBeUndefined()
  })

  it('分栏状态遵循 activeTabId !== splitTabId，支持分栏顶条、splitRatio 约束与原子白板分栏', async () => {
    expect(mergeConfig({ splitRatio: 0.1 }).splitRatio).toBe(0.25)
    expect(mergeConfig({ splitRatio: 0.95 }).splitRatio).toBe(0.75)

    const store = useIdeStore.getState()
    const f1 = store.files[0]
    const f2 = store.files[1]
    store.openTab('file', f1.id)
    store.openTab('file', f2.id)
    const tab1 = `tab-file-${f1.id}`
    const tab2 = `tab-file-${f2.id}`

    useIdeStore.getState().toggleSplitTab(tab1)
    expect(useIdeStore.getState().activeTabId).toBe(tab2)
    expect(useIdeStore.getState().splitTabId).toBe(tab1)

    // Selecting the pinned split tab swaps panes instead of leaving hidden splitTabId
    useIdeStore.getState().setActiveTab(tab1)
    expect(useIdeStore.getState().activeTabId).toBe(tab1)
    expect(useIdeStore.getState().splitTabId).toBe(tab2)

    // Atomic whiteboard split when whiteboard is already active splits against another open tab
    const wb = useIdeStore.getState().whiteboards[0]
    useIdeStore.getState().openTab('whiteboard', wb.id)
    useIdeStore.getState().toggleSplitTab(null)
    useIdeStore.getState().quickSplitWhiteboard()
    expect(useIdeStore.getState().splitTabId).not.toBeNull()
    expect(useIdeStore.getState().splitTabId).not.toBe(useIdeStore.getState().activeTabId)

    await act(async () => {
      root.render(<App />)
    })
    expect(container.querySelector('[aria-label="调整分栏比例"]')).not.toBeNull()
    expect(container.querySelector('[aria-label="关闭分栏"]')).not.toBeNull()
  })

  it('支持全局 Cmd+S 保存刷新、Alt 切关标签、弹窗 Escape 关闭与键盘分隔条缩放', async () => {
    await act(async () => {
      root.render(<App />)
    })

    // Ensure at least 2 open tabs
    act(() => {
      const f = useIdeStore.getState().files[0]
      useIdeStore.getState().openTab('file', f.id)
    })

    // Cmd+S prevents browser save and sets lastSavedAt
    const saveEvt = new KeyboardEvent('keydown', { key: 's', metaKey: true, cancelable: true })
    await act(async () => {
      window.dispatchEvent(saveEvt)
    })
    expect(saveEvt.defaultPrevented).toBe(true)
    expect(useIdeStore.getState().lastSavedAt).not.toBeNull()

    // Alt+] cycles tabs
    const beforeTab = useIdeStore.getState().activeTabId
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: ']', altKey: true, cancelable: true }))
    })
    expect(useIdeStore.getState().activeTabId).not.toBe(beforeTab)

    // Settings modal opens with aria-modal and closes on Escape
    act(() => {
      useIdeStore.getState().setSettingsOpen(true)
    })
    const dialog = container.querySelector('[role="dialog"]')
    expect(dialog?.getAttribute('aria-modal')).toBe('true')
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))
    })
    expect(useIdeStore.getState().settingsOpen).toBe(false)

    // Sidebar separator responds to keyboard ArrowRight / Home
    const sep = container.querySelector('[aria-label="调整侧栏宽度"]') as HTMLDivElement
    expect(sep.tabIndex).toBe(0)
    expect(sep.getAttribute('aria-valuemin')).toBe('190')
    expect(sep.getAttribute('aria-valuemax')).toBe('400')
    act(() => {
      sep.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }))
    })
    expect(useConfigStore.getState().config.sidebarWidth).toBe(190)

    // Tabs have un-nested role="tab" buttons
    const tabButtons = container.querySelectorAll('button[role="tab"]')
    expect(tabButtons.length).toBeGreaterThan(0)
    for (const tb of Array.from(tabButtons)) {
      expect(tb.querySelector('button')).toBeNull()
    }
  })

  it('runActiveCode 捕获后端异常并按标签隔离输出，且后端配置变更立即清除云端报错', async () => {
    useConfigStore.getState().updateBackend({
      mode: 'api-server',
      apiBaseUrl: 'http://127.0.0.1:3456',
      apiToken: 'bad-token',
    })

    // Simulate HTTP 401 on execute
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }),
    )

    const res = await useIdeStore.getState().runActiveCode()
    expect(res).not.toBeNull()
    expect(res?.compileOk).toBe(false)
    expect(res?.notice).toContain('401')
    expect(useIdeStore.getState().runnerOpen).toBe(true)

    const activeTab = useIdeStore
      .getState()
      .openTabs.find((t) => t.id === useIdeStore.getState().activeTabId)!
    expect(useIdeStore.getState().lastRunByRefId[activeTab.refId]).toBeDefined()

    // Cloud error clears immediately when switching back to local-browser
    useIdeStore.setState({ cloudSyncState: 'error', cloudSyncMessage: 'HTTP 500' })
    useConfigStore.getState().updateBackend({ mode: 'local-browser' })
    expect(useIdeStore.getState().cloudSyncState).toBe('local')
  })

  it('命令面板提供完整 ARIA combobox、listbox、option 与空状态 status 语义', async () => {
    await act(async () => {
      root.render(<App />)
    })

    act(() => {
      useIdeStore.getState().setPaletteOpen(true)
    })

    const combobox = container.querySelector('input[role="combobox"]') as HTMLInputElement | null
    expect(combobox).not.toBeNull()
    expect(combobox!.getAttribute('aria-autocomplete')).toBe('list')
    expect(combobox!.getAttribute('aria-expanded')).toBe('true')

    const listboxId = combobox!.getAttribute('aria-controls')
    expect(listboxId).toBeTruthy()
    const listbox = document.getElementById(listboxId!)
    expect(listbox).not.toBeNull()
    expect(listbox!.getAttribute('role')).toBe('listbox')
    expect(listbox!.getAttribute('aria-label')).toBe('命令结果')

    const options = Array.from(listbox!.querySelectorAll<HTMLButtonElement>('[role="option"]'))
    expect(options.length).toBeGreaterThan(1)
    for (const opt of options) {
      expect(opt.id).toBeTruthy()
      expect(opt.tabIndex).toBe(-1)
    }

    // Initial selection points to first option
    expect(combobox!.getAttribute('aria-activedescendant')).toBe(options[0].id)
    expect(options[0].getAttribute('aria-selected')).toBe('true')
    expect(options[1].getAttribute('aria-selected')).toBe('false')

    // Decorative icons inside palette dialog are hidden from assistive tech
    const dialog = container.querySelector('[role="dialog"]')!
    const svgs = Array.from(dialog.querySelectorAll('svg'))
    expect(svgs.length).toBeGreaterThan(0)
    for (const svg of svgs) {
      expect(svg.getAttribute('aria-hidden')).toBe('true')
    }

    // ArrowDown moves active descendant and aria-selected to second option
    act(() => {
      combobox!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
      )
    })
    expect(combobox!.getAttribute('aria-activedescendant')).toBe(options[1].id)
    expect(options[0].getAttribute('aria-selected')).toBe('false')
    expect(options[1].getAttribute('aria-selected')).toBe('true')

    // ArrowUp moves back to first option
    act(() => {
      combobox!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }),
      )
    })
    expect(combobox!.getAttribute('aria-activedescendant')).toBe(options[0].id)
    expect(options[0].getAttribute('aria-selected')).toBe('true')
    expect(options[1].getAttribute('aria-selected')).toBe('false')

    // IME composition should not change selection
    const composingDown = new KeyboardEvent('keydown', {
      key: 'ArrowDown',
      bubbles: true,
      cancelable: true,
    })
    Object.defineProperty(composingDown, 'isComposing', { value: true })
    act(() => {
      combobox!.dispatchEvent(composingDown)
    })
    expect(combobox!.getAttribute('aria-activedescendant')).toBe(options[0].id)

    // Filtering to no matches exposes role="status", clears aria-activedescendant, and guards ArrowDown
    const setInputValue = (value: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      act(() => {
        setter.call(combobox, value)
        combobox!.dispatchEvent(new Event('input', { bubbles: true }))
      })
    }

    setInputValue('___nonexistent_command_xyz___')
    expect(combobox!.getAttribute('aria-expanded')).toBe('false')
    expect(combobox!.hasAttribute('aria-activedescendant')).toBe(false)
    const status = listbox!.querySelector('[role="status"]')
    expect(status).not.toBeNull()
    expect(status!.getAttribute('aria-live')).toBe('polite')
    expect(status!.textContent).toContain('无匹配结果')

    // Pressing ArrowDown on empty results must not corrupt selectedIdx to -1
    act(() => {
      combobox!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
      )
    })
    expect(combobox!.hasAttribute('aria-activedescendant')).toBe(false)

    // Clearing query restores selection cleanly on the first option
    setInputValue('')
    const restoredOptions = Array.from(listbox!.querySelectorAll<HTMLButtonElement>('[role="option"]'))
    expect(combobox!.getAttribute('aria-expanded')).toBe('true')
    expect(combobox!.getAttribute('aria-activedescendant')).toBe(restoredOptions[0].id)
    expect(restoredOptions[0].getAttribute('aria-selected')).toBe('true')
  })
})
