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

  it('统计热力图提供无障碍标签、单 Tab 焦点漫游、键盘导航与可见状态读数', async () => {
    useIdeStore.getState().openTab('stats', 'stats')
    await act(async () => {
      root.render(<App />)
    })

    const grid = container.querySelector('[role="grid"][aria-label="近 12 周活跃热力图"]')
    expect(grid).not.toBeNull()

    const cells = Array.from(grid!.querySelectorAll<HTMLButtonElement>('button[role="gridcell"]'))
    expect(cells).toHaveLength(84)

    for (const cell of cells) {
      expect(cell.getAttribute('aria-label')).toMatch(/^\d{4}-\d{2}-\d{2}：\d+ 次记录$/)
      expect(cell.hasAttribute('title')).toBe(false)
    }

    // Single Tab stop (roving tabIndex)
    const tabbable = cells.filter((c) => c.tabIndex === 0)
    expect(tabbable).toHaveLength(1)
    expect(cells.filter((c) => c.tabIndex === -1)).toHaveLength(83)

    // Summary and 0-3 legend are present
    expect(container.textContent).toMatch(/活跃 \d+ 天 · 共 \d+ 次记录/)
    expect(container.querySelector('[aria-label="活跃度图例"]')).not.toBeNull()

    const readout = container.querySelector('[data-testid="heatmap-readout"]')
    expect(readout).not.toBeNull()
    expect(readout!.textContent).toBe(tabbable[0].getAttribute('aria-label'))

    // Keyboard navigation updates focus, roving tabIndex, and visible readout
    act(() => {
      tabbable[0].focus()
      tabbable[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
    })
    const afterRight = cells.filter((c) => c.tabIndex === 0)
    expect(afterRight).toHaveLength(1)
    expect(afterRight[0]).not.toBe(tabbable[0])
    expect(document.activeElement).toBe(afterRight[0])
    expect(readout!.textContent).toBe(afterRight[0].getAttribute('aria-label'))

    act(() => {
      afterRight[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }))
    })
    const afterEnd = cells.filter((c) => c.tabIndex === 0)
    expect(afterEnd).toHaveLength(1)
    expect(document.activeElement).toBe(afterEnd[0])
    expect(readout!.textContent).toBe(afterEnd[0].getAttribute('aria-label'))
  })

  it('RunnerDrawer 为通过/失败用例渲染显式状态文本与 aria-hidden 图标，未运行用例保持干净', async () => {
    const store = useIdeStore.getState()
    const firstProblem = store.problems[0]
    useIdeStore.setState({
      runnerOpen: true,
      problems: store.problems.map((p) =>
        p.id === firstProblem.id
          ? {
              ...p,
              cases: [
                { id: 'c-pass', name: '用例 1', input: '1 2', expect: '3', actual: '3', status: 'pass', ms: 4 },
                { id: 'c-fail', name: '用例 2', input: '2 2', expect: '5', actual: '4', status: 'fail', ms: 6 },
                { id: 'c-idle', name: '用例 3', input: '3 3', expect: '6', status: 'idle' },
              ],
            }
          : p,
      ),
    })

    await act(async () => {
      root.render(<App />)
    })

    const drawer = container.querySelector('section[aria-label="运行与测试输出"]')
    expect(drawer).not.toBeNull()

    const findCaseRow = (name: string) =>
      Array.from(drawer!.querySelectorAll('div')).find(
        (el) =>
          el.className.includes('justify-between') &&
          el.className.includes('bg-[var(--group)]') &&
          el.textContent?.includes(name),
      )

    const passRow = findCaseRow('用例 1')
    const failRow = findCaseRow('用例 2')
    const idleRow = findCaseRow('用例 3')

    expect(passRow).toBeTruthy()
    expect(failRow).toBeTruthy()
    expect(idleRow).toBeTruthy()

    expect(passRow!.textContent).toContain('通过')
    expect(passRow!.textContent).not.toContain('失败')
    expect(passRow!.querySelector('svg[aria-hidden="true"]')).not.toBeNull()

    expect(failRow!.textContent).toContain('失败')
    expect(failRow!.textContent).not.toContain('通过')
    expect(failRow!.querySelector('svg[aria-hidden="true"]')).not.toBeNull()

    expect(idleRow!.textContent).not.toContain('通过')
    expect(idleRow!.textContent).not.toContain('失败')
  })

  it('撤销删除仅恢复目标条目不覆盖并发编辑，且全局快捷键不叠加弹窗也不劫持 Ctrl+Shift+I', async () => {
    const store = useIdeStore.getState()
    const f1 = store.createFile('a.cpp', 'lab', 'int a = 1;')
    const f2 = store.createFile('b.cpp', 'lab', 'int b = 1;')

    // Delete f1, then edit f2 before undoing f1
    useIdeStore.getState().deleteFile(f1.id)
    useIdeStore.getState().updateFileContent(f2.id, 'int b = 999;')
    useIdeStore.getState().undoLastDelete()

    const after = useIdeStore.getState()
    expect(after.files.find((x) => x.id === f1.id)?.content).toBe('int a = 1;')
    expect(after.files.find((x) => x.id === f2.id)?.content).toBe('int b = 999;')

    await act(async () => {
      root.render(<App />)
    })

    // Ctrl+Shift+I must NOT toggle AI drawer (preserve browser DevTools shortcut)
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'I', ctrlKey: true, shiftKey: true, cancelable: true }))
    })
    expect(useIdeStore.getState().aiOpen).toBe(false)

    // Opening Settings blocks Cmd+K from stacking CommandPalette behind Settings
    act(() => {
      useIdeStore.getState().setSettingsOpen(true)
    })
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, cancelable: true }))
    })
    expect(useIdeStore.getState().settingsOpen).toBe(true)
    expect(useIdeStore.getState().paletteOpen).toBe(false)
  })

  it('云端同步绝不静默覆盖未同步本地修改，未验证令牌与 401 状态诚实提示', async () => {
    await act(async () => {
      root.render(<App />)
    })

    // 1. Entering an unverified token shows warning state, never fake synced green
    act(() => {
      useConfigStore.getState().updateBackend({
        mode: 'api-server',
        apiBaseUrl: 'http://127.0.0.1:3456',
        apiToken: 'unverified-token',
      })
    })
    expect(useIdeStore.getState().cloudSyncState).toBe('unverified')
    expect(container.textContent).toContain('云端未验证')

    // 2. Local edit + independent remote change enters conflict state without wiping local edit
    const localFile = useIdeStore.getState().createFile('local_only.cpp', 'lab', 'int keep = 42;')
    const remoteSnap = {
      version: 3,
      folders: ['remote-dir'],
      files: [{ id: 'rf1', name: 'remote.cpp', folder: 'remote-dir', language: 'cpp', content: 'int r = 1;', updatedAt: '2026-12-31' }],
      problems: [],
      notes: [],
      whiteboards: [],
      templates: [],
      runHistory: [],
      openTabs: [],
      activeTabId: null,
      splitTabId: null,
      sidebarView: 'files',
    }
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, updatedAt: '2026-12-31T16:15:00Z', snapshot: remoteSnap }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    const syncRes = await useIdeStore.getState().syncFromCloud()
    expect(syncRes.ok).toBe(false)
    expect(useIdeStore.getState().cloudSyncState).toBe('conflict')
    expect(useIdeStore.getState().files.some((f) => f.id === localFile.id)).toBe(true)

    // 3. HTTP 401 marks cloudSyncAuthError and opens Settings on status pill click
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }),
    )
    await useIdeStore.getState().syncFromCloud()
    expect(useIdeStore.getState().cloudSyncState).toBe('error')
    expect(useIdeStore.getState().cloudSyncAuthError).toBe(true)
  })

  it('AI 抽屉按标签页隔离状态与晚到响应，非代码标签禁用代码快捷按钮，并支持就地取消与失败保稿', async () => {
    const store = useIdeStore.getState()
    const file = store.files[0]
    const note = store.notes[0]
    const firstProblemTabId = store.activeTabId!

    store.openTab('file', file.id)
    const fileTabId = useIdeStore.getState().activeTabId!
    store.openTab('note', note.id)
    const noteTabId = useIdeStore.getState().activeTabId!

    // Start on problem tab with AI drawer open and online provider configured
    useIdeStore.getState().setActiveTab(firstProblemTabId)
    useIdeStore.getState().setAiOpen(true)
    useConfigStore.getState().updateBackend({ mode: 'local-browser' })
    useConfigStore.getState().updateAi({
      provider: 'openai-compatible',
      apiKey: 'sk-test-key',
      useLocalProxy: false,
    })

    let resolveTabA!: (res: Response) => void
    let capturedSignal: AbortSignal | undefined
    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    // 1. Trigger a slow request on Problem tab (Tab A), switch to File tab (Tab B), then resolve Tab A
    fetchSpy.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveTabA = resolve
        }),
    )

    await act(async () => {
      root.render(<App />)
    })

    const drawer = () => container.querySelector('aside[aria-label="AI 助手"]')!
    expect(drawer().textContent).toContain('两数之和')

    const findButton = (el: Element, text: string) =>
      Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === text) as HTMLButtonElement

    act(() => {
      findButton(drawer(), '逻辑走查').click()
    })
    expect(drawer().textContent).toContain('正在分析当前代码')

    // Switch to File tab while Tab A is loading
    act(() => {
      useIdeStore.getState().setActiveTab(fileTabId)
    })
    expect(drawer().textContent).toContain(file.name)
    expect(drawer().textContent).not.toContain('正在分析当前代码')

    // Late response from Tab A arrives while user is viewing Tab B
    await act(async () => {
      resolveTabA(
        new Response(JSON.stringify({ choices: [{ message: { content: 'TAB_A_ONLY_OUTPUT' } }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      await Promise.resolve()
      await Promise.resolve()
    })

    // Tab B must NOT show Tab A's output
    expect(drawer().textContent).not.toContain('TAB_A_ONLY_OUTPUT')

    // Returning to Tab A restores Tab A's response
    act(() => {
      useIdeStore.getState().setActiveTab(firstProblemTabId)
    })
    expect(drawer().textContent).toContain('TAB_A_ONLY_OUTPUT')

    // 2. Switching to Note tab disables the 3 code quick actions and shows plain Chinese guidance
    act(() => {
      useIdeStore.getState().setActiveTab(noteTabId)
    })
    for (const label of ['逻辑走查', '报错诊断', '复杂度优化']) {
      expect(findButton(drawer(), label).disabled).toBe(true)
    }
    expect(drawer().textContent).toContain('当前标签不是代码文件或题目')

    // 3. In-place cancel button aborts fetch signal, stops loading, and retains typed prompt
    act(() => {
      useIdeStore.getState().setActiveTab(fileTabId)
    })
    fetchSpy.mockImplementationOnce(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          capturedSignal = init?.signal ?? undefined
          init?.signal?.addEventListener('abort', () => {
            const err = new Error('aborted')
            err.name = 'AbortError'
            reject(err)
          })
        }),
    )

    const input = drawer().querySelector('input[aria-label="向 AI 助手提问"]') as HTMLInputElement
    const setInput = (el: HTMLInputElement, value: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      act(() => {
        setter.call(el, value)
        el.dispatchEvent(new Event('input', { bubbles: true }))
      })
    }

    setInput(input, '这段代码怎么避免越界？')
    act(() => {
      ;(drawer().querySelector('button[aria-label="发送问题"]') as HTMLButtonElement).click()
    })

    const stopBtn = drawer().querySelector('button[aria-label="停止请求"]') as HTMLButtonElement | null
    expect(stopBtn).not.toBeNull()
    expect(capturedSignal?.aborted).toBe(false)

    await act(async () => {
      stopBtn!.click()
      await Promise.resolve()
    })

    expect(capturedSignal?.aborted).toBe(true)
    expect(drawer().querySelector('button[aria-label="停止请求"]')).toBeNull()
    expect(input.value).toBe('这段代码怎么避免越界？')
    expect(drawer().textContent).toContain('已取消本次 AI 请求')

    // 4. Failed ask request retains prompt and shows plain Chinese recovery pointing to bottom-right Settings
    fetchSpy.mockResolvedValueOnce(new Response('Unauthorized', { status: 401 }))
    await act(async () => {
      ;(drawer().querySelector('button[aria-label="发送问题"]') as HTMLButtonElement).click()
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(input.value).toBe('这段代码怎么避免越界？')
    expect(drawer().textContent).toContain('HTTP 401')
    expect(drawer().textContent).toContain('右下角')
  })

  it('设置弹窗支持清空 AI Base URL 与 Model 而不回弹，失焦时提交或恢复默认值', async () => {
    useConfigStore.getState().updateAi({ provider: 'openai-compatible' })
    useIdeStore.getState().setSettingsOpen(true)

    await act(async () => {
      root.render(<App />)
    })

    const dialog = container.querySelector('[role="dialog"]')!
    const findInputByLabel = (labelText: string) => {
      const label = Array.from(dialog.querySelectorAll('label')).find((l) =>
        l.textContent?.includes(labelText),
      )
      expect(label).toBeTruthy()
      return label!.querySelector('input') as HTMLInputElement
    }

    const baseUrlInput = findInputByLabel('Base URL')
    const modelInput = findInputByLabel('Model')

    const setInput = (el: HTMLInputElement, value: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      act(() => {
        setter.call(el, value)
        el.dispatchEvent(new Event('input', { bubbles: true }))
      })
    }

    // Clearing Base URL stays empty while typing and shows default placeholder
    setInput(baseUrlInput, '')
    expect(baseUrlInput.value).toBe('')
    expect(baseUrlInput.placeholder).toBe('https://api.openai.com/v1')

    // Typing custom Base URL and blurring commits trimmed value to store
    act(() => {
      baseUrlInput.focus()
    })
    setInput(baseUrlInput, '  https://api.deepseek.com/v1  ')
    act(() => {
      baseUrlInput.blur()
    })
    expect(useConfigStore.getState().config.ai.baseUrl).toBe('https://api.deepseek.com/v1')
    expect(baseUrlInput.value).toBe('https://api.deepseek.com/v1')

    // Clearing Model stays empty while typing, and blurring while empty restores default
    act(() => {
      modelInput.focus()
    })
    setInput(modelInput, '')
    expect(modelInput.value).toBe('')
    expect(modelInput.placeholder).toBe('gpt-4o-mini')
    act(() => {
      modelInput.blur()
    })
    expect(useConfigStore.getState().config.ai.model).toBe('gpt-4o-mini')
    expect(modelInput.value).toBe('gpt-4o-mini')
  })

  it('题目页自定义 stdin 运行不修改测试用例状态，且单文件超时/崩溃在 runHistory 记录为 fail 并展示明确状态徽章', async () => {
    useConfigStore.getState().updateConfig({
      backend: { mode: 'api-server', apiBaseUrl: 'http://127.0.0.1:3456', apiToken: 'tok' },
    })

    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const store = useIdeStore.getState()
    const prob = store.problems[0]
    store.openTab('problem', prob.id)
    useIdeStore.setState({
      runnerOpen: true,
      stdinDraft: 'custom-line-1\ncustom-line-2',
      problems: store.problems.map((p) =>
        p.id === prob.id
          ? {
              ...p,
              status: '练习中',
              cases: p.cases.map((c, idx) =>
                idx === 0 ? { ...c, status: 'pass', actual: c.expect } : c,
              ),
            }
          : p,
      ),
    })

    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          compileOk: true,
          runOk: true,
          timedOut: false,
          exitCode: 0,
          stdout: 'stdin-output-ok',
          stderr: '',
          passed: 0,
          total: 0,
          ms: 9,
          caseResults: [],
          notice: '运行完成（耗时 9 ms）',
        }),
        { status: 200 },
      ),
    )

    const stdinRes = await useIdeStore.getState().runActiveCode({ mode: 'stdin' })
    expect(stdinRes?.stdout).toBe('stdin-output-ok')
    const reqBody = JSON.parse(String(fetchSpy.mock.calls[0][1]?.body)) as {
      runMode?: string
      stdin?: string
    }
    expect(reqBody.runMode).toBe('stdin')
    expect(reqBody.stdin).toBe('custom-line-1\ncustom-line-2')

    // Problem test case statuses and problem status remain untouched
    const probAfter = useIdeStore.getState().problems.find((p) => p.id === prob.id)!
    expect(probAfter.status).toBe('练习中')
    expect(probAfter.cases[0].status).toBe('pass')

    // Now test single-file runtime error and timeout
    const file = store.files.find((f) => f.language === 'cpp')!
    useIdeStore.getState().openTab('file', file.id)

    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          compileOk: true,
          runOk: false,
          timedOut: false,
          exitCode: 139,
          stdout: '',
          stderr: 'Segmentation fault',
          passed: 0,
          total: 0,
          ms: 14,
          caseResults: [],
          notice: '程序异常退出（退出码 139）',
        }),
        { status: 200 },
      ),
    )
    await useIdeStore.getState().runActiveCode()
    expect(useIdeStore.getState().runHistory[0].status).toBe('fail')

    await act(async () => {
      root.render(<App />)
    })
    let drawer = container.querySelector('section[aria-label="运行与测试输出"]')!
    expect(drawer.textContent).toContain('运行错误 · 14ms')
    expect(drawer.textContent).not.toContain('0/0')
    expect(drawer.textContent).toContain('Segmentation fault')

    // Timeout case
    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          compileOk: true,
          runOk: false,
          timedOut: true,
          exitCode: 1,
          stdout: '',
          stderr: '运行超时（超过 2000 ms 已终止进程）',
          passed: 0,
          total: 0,
          ms: 2001,
          caseResults: [],
          notice: '运行超时（>2000 ms）',
        }),
        { status: 200 },
      ),
    )
    await act(async () => {
      await useIdeStore.getState().runActiveCode()
    })
    expect(useIdeStore.getState().runHistory[0].status).toBe('fail')
    drawer = container.querySelector('section[aria-label="运行与测试输出"]')!
    expect(drawer.textContent).toContain('运行超时 · 2001ms')
  })

  it('运行中显示加载状态，且并发添加或删除测试用例在运行完成后不会被旧快照覆盖', async () => {
    const store = useIdeStore.getState()
    const prob = store.problems[0]
    store.openTab('problem', prob.id)
    const firstCaseId = prob.cases[0].id
    const secondCaseId = prob.cases[1]?.id

    await act(async () => {
      root.render(<App />)
    })

    act(() => {
      useConfigStore.getState().updateConfig({
        backend: { mode: 'api-server', apiBaseUrl: 'http://127.0.0.1:3456', apiToken: 'tok' },
      })
    })

    let resolveFetch!: (res: Response) => void
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      if (String(input).includes('/api/execute')) {
        return new Promise<Response>((resolve) => {
          resolveFetch = resolve
        })
      }
      return Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }))
    })

    let runPromise!: Promise<unknown>
    act(() => {
      runPromise = useIdeStore.getState().runActiveCode()
    })

    // While running, header and body show active loading indicator
    const drawer = container.querySelector('section[aria-label="运行与测试输出"]')!
    expect(drawer.textContent).toContain('运行中…')

    // Concurrently add a new test case and delete the second test case while the run is in flight
    act(() => {
      useIdeStore.getState().addTestCase(prob.id, '99 1\n', '100', '并发新增用例')
      if (secondCaseId) {
        useIdeStore.getState().deleteTestCase(prob.id, secondCaseId)
      }
    })

    await act(async () => {
      resolveFetch(
        new Response(
          JSON.stringify({
            compileOk: true,
            runOk: true,
            timedOut: false,
            exitCode: 0,
            stdout: 'ok',
            stderr: '',
            passed: 1,
            total: 1,
            ms: 11,
            caseResults: [{ caseId: firstCaseId, status: 'pass', actual: 'ok', ms: 11, mem: '—' }],
            notice: '全部 1/1 组用例真实运行通过',
          }),
          { status: 200 },
        ),
      )
      await runPromise
    })

    const updatedProb = useIdeStore.getState().problems.find((p) => p.id === prob.id)!
    expect(updatedProb.cases.find((c) => c.id === firstCaseId)?.status).toBe('pass')
    expect(updatedProb.cases.some((c) => c.name === '并发新增用例')).toBe(true)
    if (secondCaseId) {
      expect(updatedProb.cases.some((c) => c.id === secondCaseId)).toBe(false)
    }
  })

  it('非可运行标签页隐藏运行按钮、忽略 ⌘↵，并在 RunnerDrawer 显示不支持运行提示', async () => {
    const store = useIdeStore.getState()
    const mdFile = store.createFile('README.md', 'docs', '# Hello')
    const sqlFile = store.createFile('query.sql', 'docs', 'SELECT 1;')
    const jsonFile = store.createFile('data.json', 'docs', '{"a":1}')
    const note = store.notes[0]
    const wb = store.whiteboards[0]

    useIdeStore.setState({ runnerOpen: true })
    await act(async () => {
      root.render(<App />)
    })

    const assertNonRunnable = () => {
      const runBtn = Array.from(container.querySelectorAll('header button')).find(
        (b) => b.getAttribute('title') === '运行代码 (⌘↵)',
      )
      expect(runBtn).toBeUndefined()
      const drawer = container.querySelector('section[aria-label="运行与测试输出"]')!
      expect(drawer.textContent).toContain('当前标签页不支持运行')
      expect(drawer.textContent).not.toContain('暂无输出，按 ⌘↵ 运行当前代码')
      expect(drawer.querySelector('#runner-stdin-draft')).toBeNull()

      // Cmd+Enter does nothing
      const runSpy = vi.spyOn(useIdeStore.getState(), 'runActiveCode')
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', metaKey: true, cancelable: true }))
      })
      expect(runSpy).not.toHaveBeenCalled()
      runSpy.mockRestore()
    }

    for (const target of [
      { kind: 'file' as const, refId: mdFile.id },
      { kind: 'file' as const, refId: sqlFile.id },
      { kind: 'file' as const, refId: jsonFile.id },
      { kind: 'note' as const, refId: note.id },
      { kind: 'whiteboard' as const, refId: wb.id },
      { kind: 'stats' as const, refId: 'overview' },
    ]) {
      act(() => {
        useIdeStore.getState().openTab(target.kind, target.refId)
      })
      assertNonRunnable()
      expect(await useIdeStore.getState().runActiveCode()).toBeNull()
    }
  })

  it('测试用例支持行内展开查看多行内容，添加表单使用多行 textarea 并拦截空白提交', async () => {
    const store = useIdeStore.getState()
    const prob = store.problems[0]
    store.openTab('problem', prob.id)
    useIdeStore.setState({
      runnerOpen: true,
      problems: store.problems.map((p) =>
        p.id === prob.id
          ? {
              ...p,
              cases: [
                {
                  id: 'c-multi',
                  name: '多行用例',
                  input: 'first-in\nsecond-in',
                  expect: 'first-exp\nsecond-exp',
                  actual: 'first-act\nsecond-act',
                  status: 'fail',
                  ms: 8,
                },
              ],
            }
          : p,
      ),
    })

    await act(async () => {
      root.render(<App />)
    })

    const drawer = container.querySelector('section[aria-label="运行与测试输出"]')!
    const toggleBtn = drawer.querySelector('button[aria-expanded]') as HTMLButtonElement
    expect(toggleBtn).not.toBeNull()
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false')
    expect(drawer.querySelectorAll('pre')).toHaveLength(0)

    // Expand inline
    act(() => {
      toggleBtn.click()
    })
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true')
    const pres = Array.from(drawer.querySelectorAll('pre')).map((el) => el.textContent)
    expect(pres).toContain('first-in\nsecond-in')
    expect(pres).toContain('first-exp\nsecond-exp')
    expect(pres).toContain('first-act\nsecond-act')

    // Open add-case form
    const openAddBtn = Array.from(drawer.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('添加测试用例'),
    )!
    act(() => {
      openAddBtn.click()
    })

    const inputArea = drawer.querySelector('textarea[aria-label="测试用例输入"]') as HTMLTextAreaElement
    const expectArea = drawer.querySelector('textarea[aria-label="测试用例期望输出"]') as HTMLTextAreaElement
    expect(inputArea).not.toBeNull()
    expect(expectArea).not.toBeNull()

    const submitBtn = Array.from(drawer.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === '添加',
    ) as HTMLButtonElement
    expect(submitBtn.disabled).toBe(true)

    // Clicking disabled blank submit does not add a case
    act(() => {
      submitBtn.click()
    })
    expect(useIdeStore.getState().problems.find((p) => p.id === prob.id)!.cases).toHaveLength(1)
  })

  it('支持文件夹重命名/删除与撤销恢复（含多文件与分栏标签）、文件重命名语言识别与白板重命名', async () => {
    const store = useIdeStore.getState()
    const outside = store.createFile('outside.cpp', '', 'int x = 1;')
    const f1 = store.createFile('a.cpp', 'dp-lab', 'int a = 1;')
    const f2 = store.createFile('b.py', 'dp-lab', 'print(2)')
    const tab1 = `tab-file-${f1.id}`
    const tab2 = `tab-file-${f2.id}`

    useIdeStore.getState().setActiveTab(tab1)
    useIdeStore.getState().toggleSplitTab(tab2)

    // Rename file updates extension language detection
    useIdeStore.getState().renameFile(f1.id, 'a.py')
    expect(useIdeStore.getState().files.find((f) => f.id === f1.id)?.language).toBe('python')

    // Rename folder updates folder list and contained files
    useIdeStore.getState().renameFolder('dp-lab', 'graph-lab')
    expect(useIdeStore.getState().folders).toContain('graph-lab')
    expect(useIdeStore.getState().folders).not.toContain('dp-lab')
    expect(useIdeStore.getState().files.find((f) => f.id === f1.id)?.folder).toBe('graph-lab')
    expect(useIdeStore.getState().files.find((f) => f.id === f2.id)?.folder).toBe('graph-lab')

    // Delete folder removes folder, files, closes tabs, and records folder undo
    useIdeStore.getState().deleteFolder('graph-lab')
    const afterDelete = useIdeStore.getState()
    expect(afterDelete.folders).not.toContain('graph-lab')
    expect(afterDelete.files.some((f) => f.id === f1.id || f.id === f2.id)).toBe(false)
    expect(afterDelete.openTabs.some((t) => t.id === tab1 || t.id === tab2)).toBe(false)
    expect(afterDelete.pendingUndo?.kind).toBe('folder')

    // Concurrent edit to unrelated file is preserved across folder undo
    useIdeStore.getState().updateFileContent(outside.id, 'int x = 42;')
    useIdeStore.getState().undoLastDelete()

    const afterUndo = useIdeStore.getState()
    expect(afterUndo.folders).toContain('graph-lab')
    expect(afterUndo.files.find((f) => f.id === f1.id)?.folder).toBe('graph-lab')
    expect(afterUndo.files.find((f) => f.id === f2.id)?.folder).toBe('graph-lab')
    expect(afterUndo.files.find((f) => f.id === outside.id)?.content).toBe('int x = 42;')
    expect(afterUndo.activeTabId).toBe(tab1)
    expect(afterUndo.splitTabId).toBe(tab2)

    // Rename whiteboard
    const wb = afterUndo.whiteboards[0]
    useIdeStore.getState().renameWhiteboard(wb.id, '图论拓扑排序草图')
    expect(useIdeStore.getState().whiteboards.find((w) => w.id === wb.id)?.title).toBe('图论拓扑排序草图')
  })

  it('侧栏支持内联重命名（按钮与 F2）、目标文件夹/根目录新建、IME 组合回车保护与失焦取消', async () => {
    useIdeStore.getState().setSidebarView('files')
    await act(async () => {
      root.render(<App />)
    })

    const setInputValue = (input: HTMLInputElement, value: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      act(() => {
        setter.call(input, value)
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })
    }

    // 1. Header create file: IME Enter does not submit, blur cancels without creating
    const newFileBtn = container.querySelector('[aria-label="新建代码文件"]') as HTMLButtonElement
    act(() => {
      newFileBtn.click()
    })
    const createInput = container.querySelector('[aria-label="新文件名称"]') as HTMLInputElement
    expect(createInput).not.toBeNull()
    setInputValue(createInput, 'draft_ime.py')

    const composingEnter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    Object.defineProperty(composingEnter, 'isComposing', { value: true })
    act(() => {
      createInput.dispatchEvent(composingEnter)
    })
    expect(useIdeStore.getState().files.some((f) => f.name === 'draft_ime.py')).toBe(false)

    // Blurring inline create input cancels instead of committing
    act(() => {
      createInput.focus()
      createInput.blur()
    })
    expect(container.querySelector('[aria-label="新文件名称"]')).toBeNull()
    expect(useIdeStore.getState().files.some((f) => f.name === 'draft_ime.py')).toBe(false)

    // 2. Root file creation without '/' creates file at root (folder === '')
    act(() => {
      newFileBtn.click()
    })
    const rootCreateInput = container.querySelector('[aria-label="新文件名称"]') as HTMLInputElement
    setInputValue(rootCreateInput, 'root_entry.py')
    act(() => {
      rootCreateInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    })
    const createdRoot = useIdeStore.getState().files.find((f) => f.name === 'root_entry.py')
    expect(createdRoot).toBeDefined()
    expect(createdRoot?.folder).toBe('')
    expect(createdRoot?.language).toBe('python')

    // 3. Folder header new-file button creates file inside that specific folder
    const targetDir = useIdeStore.getState().folders[0]
    const dirNewFileBtn = container.querySelector(
      `[aria-label="在文件夹 ${targetDir} 中新建文件"]`,
    ) as HTMLButtonElement
    expect(dirNewFileBtn).not.toBeNull()
    act(() => {
      dirNewFileBtn.click()
    })
    const dirCreateInput = container.querySelector(`[aria-label="在 ${targetDir} 中新建文件"]`) as HTMLInputElement
    expect(dirCreateInput).not.toBeNull()
    setInputValue(dirCreateInput, 'inside_dir.rs')
    act(() => {
      dirCreateInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    })
    const createdInDir = useIdeStore.getState().files.find((f) => f.name === 'inside_dir.rs')
    expect(createdInDir?.folder).toBe(targetDir)
    expect(createdInDir?.language).toBe('rust')

    // 4. Rename file via F2 with IME guard, then commit on non-composing Enter
    const rootRowBtn = container.querySelector(
      `[data-edit-key="file:${createdRoot!.id}"]`,
    ) as HTMLButtonElement
    expect(rootRowBtn).not.toBeNull()
    act(() => {
      rootRowBtn.focus()
      rootRowBtn.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', bubbles: true, cancelable: true }))
    })
    const renameInput = container.querySelector(
      `[aria-label="重命名文件 root_entry.py"]`,
    ) as HTMLInputElement
    expect(renameInput).not.toBeNull()
    setInputValue(renameInput, 'renamed_entry.go')

    const composingRenameEnter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    Object.defineProperty(composingRenameEnter, 'isComposing', { value: true })
    act(() => {
      renameInput.dispatchEvent(composingRenameEnter)
    })
    expect(useIdeStore.getState().files.find((f) => f.id === createdRoot!.id)?.name).toBe('root_entry.py')

    act(() => {
      renameInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    })
    const renamedFile = useIdeStore.getState().files.find((f) => f.id === createdRoot!.id)
    expect(renamedFile?.name).toBe('renamed_entry.go')
    expect(renamedFile?.language).toBe('go')

    // 5. Rename folder via button click & cancel with Escape
    const renameFolderBtn = container.querySelector(
      `[aria-label="重命名文件夹 ${targetDir}"]`,
    ) as HTMLButtonElement
    act(() => {
      renameFolderBtn.click()
    })
    const folderRenameInput = container.querySelector(
      `[aria-label="重命名文件夹 ${targetDir}"]`,
    ) as HTMLInputElement
    expect(folderRenameInput).not.toBeNull()
    setInputValue(folderRenameInput, 'should_cancel')
    act(() => {
      folderRenameInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    })
    expect(useIdeStore.getState().folders).toContain(targetDir)
    expect(useIdeStore.getState().folders).not.toContain('should_cancel')
  })

  it('清空笔记或白板标题显示统一回退文案，白板页提供标题编辑栏，且笔记视图统一搜索无重复新建按钮', async () => {
    const store = useIdeStore.getState()
    const note = store.notes[0]
    const wb = store.whiteboards[0]
    store.setSidebarView('notes')
    store.openTab('note', note.id)
    store.openTab('whiteboard', wb.id)

    await act(async () => {
      root.render(<App />)
    })

    const setInputValue = (input: HTMLInputElement, value: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      act(() => {
        setter.call(input, value)
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })
    }

    // Only one create-note button in Notes view (no duplicate in search bar)
    expect(container.querySelectorAll('[aria-label="新建笔记"]')).toHaveLength(0)
    expect(container.querySelectorAll('[aria-label="新建 Markdown 笔记"]')).toHaveLength(1)

    // WhiteboardTabView exposes editable title input that updates tab pill & sidebar
    const wbTitleInput = container.querySelector('[aria-label="白板标题"]') as HTMLInputElement
    expect(wbTitleInput).not.toBeNull()
    setInputValue(wbTitleInput, '   ')

    const tablist = container.querySelector('[role="tablist"][aria-label="打开的标签页"]')!
    expect(tablist.textContent).toContain('未命名白板')
    const aside = container.querySelector('aside[aria-label="工作区侧栏"]')!
    expect(aside.textContent).toContain('未命名白板')

    // Clearing note title also renders fallback in tab pill and sidebar
    act(() => {
      useIdeStore.getState().updateNote(note.id, { title: '   ' })
    })
    expect(tablist.textContent).toContain('未命名笔记')
    expect(aside.textContent).toContain('未命名笔记')

    // Rename whiteboard back and verify unified Notes search filters notes, whiteboards, and templates
    setInputValue(wbTitleInput, '二分查找示意图')
    expect(tablist.textContent).toContain('二分查找示意图')

    const searchInput = aside.querySelector('[aria-label="筛选列表"]') as HTMLInputElement
    expect(searchInput).not.toBeNull()

    // Filter to match only the whiteboard
    setInputValue(searchInput, '二分查找示意图')
    expect(aside.textContent).toContain('二分查找示意图')
    expect(aside.textContent).not.toContain('未命名笔记')

    // Filter by template language ('python' or 'py')
    const firstTemplate = useIdeStore.getState().templates[0]
    setInputValue(searchInput, firstTemplate.title)
    expect(aside.textContent).toContain(firstTemplate.title)
    expect(aside.textContent).not.toContain('二分查找示意图')
  })

  it('新建多语言题目预填对应语言模板，AI 拆解失败时在弹窗内联显示 role=alert 并提供语义化 label', async () => {
    const rustProb = useIdeStore.getState().createProblem({ title: 'Rust 题', language: 'rust' })
    const goProb = useIdeStore.getState().createProblem({ title: 'Go 题', language: 'go' })
    const tsProb = useIdeStore.getState().createProblem({ title: 'TS 题', language: 'typescript' })
    const javaProb = useIdeStore.getState().createProblem({ title: 'Java 题', language: 'java' })

    expect(rustProb.solutionCode).toContain('fn main()')
    expect(goProb.solutionCode).toContain('package main')
    expect(tsProb.solutionCode).toContain('function solve(')
    expect(javaProb.solutionCode).toContain('public class Main')

    useConfigStore.getState().updateAi({
      provider: 'openai-compatible',
      apiKey: 'sk-fail',
      useLocalProxy: false,
    })
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('Unauthorized', { status: 401 }))

    await act(async () => {
      root.render(<App />)
    })

    // Click visible "建题" button (SC 2.5.3 Label in Name: accessible name contains visible text)
    const createBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === '建题',
    ) as HTMLButtonElement
    expect(createBtn).toBeTruthy()
    expect(createBtn.hasAttribute('aria-label')).toBe(false)

    act(() => {
      createBtn.click()
    })

    const dialog = container.querySelector('[role="dialog"]')!
    const pasteLabel = Array.from(dialog.querySelectorAll('label')).find((l) =>
      l.textContent?.includes('粘贴题面文本'),
    ) as HTMLLabelElement
    expect(pasteLabel).toBeTruthy()
    const pasteId = pasteLabel.getAttribute('for')
    expect(pasteId).toBeTruthy()
    const pasteArea = document.getElementById(pasteId!) as HTMLTextAreaElement
    expect(pasteArea.tagName).toBe('TEXTAREA')

    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
    act(() => {
      setter.call(pasteArea, '1. 测试题\n给定数组求最大和')
      pasteArea.dispatchEvent(new Event('input', { bubbles: true }))
    })

    const parseBtn = Array.from(dialog.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('一键拆解'),
    ) as HTMLButtonElement
    await act(async () => {
      parseBtn.click()
      await Promise.resolve()
      await Promise.resolve()
    })

    const alert = dialog.querySelector('[role="alert"]')
    expect(alert).not.toBeNull()
    expect(alert!.textContent).toContain('AI 智能拆解失败')
  })

  it('分栏支持按焦点窗格执行右侧代码、关闭中间标签对齐焦点，以及命令面板 Escape 重置与核心命令', async () => {
    const store = useIdeStore.getState()
    const f1 = store.files[0]
    const f2 = store.files[1]
    const f3 = store.files[2]
    store.openTab('file', f1.id)
    store.openTab('file', f2.id)
    store.openTab('file', f3.id)

    const tab1 = `tab-file-${f1.id}`
    const tab2 = `tab-file-${f2.id}`
    useIdeStore.getState().setActiveTab(tab1)
    useIdeStore.getState().toggleSplitTab(tab2)

    await act(async () => {
      root.render(<App />)
    })

    // Split header provides per-pane run & swap buttons
    const runSplitBtn = container.querySelector(
      `button[aria-label="运行分栏 ${f2.name}"]`,
    ) as HTMLButtonElement
    expect(runSplitBtn).not.toBeNull()
    await act(async () => {
      runSplitBtn.click()
      await Promise.resolve()
    })
    expect(useIdeStore.getState().lastRunByRefId[f2.id]).toBeDefined()

    // Closing middle tab focuses the store's newly activated tab (previous neighbor)
    useIdeStore.getState().setActiveTab(tab2)
    const closeTab2 = container.querySelector(
      `button[aria-label="关闭 ${f2.name}"]`,
    ) as HTMLButtonElement
    await act(async () => {
      closeTab2.click()
      await Promise.resolve()
    })
    const expectedActive = useIdeStore.getState().activeTabId!
    const tablist = container.querySelector('[role="tablist"][aria-label="打开的标签页"]')!
    const selectedTabEl = tablist.querySelector('button[role="tab"][aria-selected="true"]')
    expect(document.activeElement).toBe(selectedTabEl)
    expect(expectedActive).toBeTruthy()

    // Command palette resets stale query on Escape and includes Run & Save actions
    act(() => {
      useIdeStore.getState().setPaletteOpen(true)
    })
    const combobox = container.querySelector('input[role="combobox"]') as HTMLInputElement
    expect(container.querySelector('[role="listbox"]')?.textContent).toContain('运行当前代码')
    expect(container.querySelector('[role="listbox"]')?.textContent).toContain('立即保存并同步工作区')

    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    act(() => {
      setter.call(combobox, 'stale-query')
      combobox.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(combobox.value).toBe('stale-query')

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))
    })
    expect(useIdeStore.getState().paletteOpen).toBe(false)

    act(() => {
      useIdeStore.getState().setPaletteOpen(true)
    })
    const reopened = container.querySelector('input[role="combobox"]') as HTMLInputElement
    expect(reopened.value).toBe('')
  })

  it('工作台提供跳过导航链接、单主标题 h1、抽屉 Escape 焦点恢复以及无障碍按钮命名一致', async () => {
    await act(async () => {
      root.render(<App />)
    })

    // Skip link points to #winc-main-workspace
    const skipLink = container.querySelector('a[href="#winc-main-workspace"]')
    expect(skipLink).not.toBeNull()
    expect(container.querySelector('main#winc-main-workspace')).not.toBeNull()

    // Active tab renders an h1 heading
    expect(container.querySelectorAll('h1')).toHaveLength(1)

    // Opening AI drawer moves focus inside, pressing Escape closes it and restores trigger focus
    const aiTrigger = container.querySelector('[aria-label="切换 AI 助手"]') as HTMLButtonElement
    act(() => {
      aiTrigger.focus()
      aiTrigger.click()
    })
    expect(useIdeStore.getState().aiOpen).toBe(true)
    const aiInput = container.querySelector('input[aria-label="向 AI 助手提问"]') as HTMLInputElement
    expect(document.activeElement).toBe(aiInput)
    expect(aiInput.id).toBeTruthy()
    expect(container.querySelector(`label[for="${aiInput.id}"]`)).not.toBeNull()

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))
    })
    expect(useIdeStore.getState().aiOpen).toBe(false)
    expect(document.activeElement).toBe(aiTrigger)

    // Status bar ⌘K and theme buttons do not override visible text with mismatched aria-label
    const footer = container.querySelector('footer')!
    const footerButtons = Array.from(footer.querySelectorAll('button'))
    const cmdBtn = footerButtons.find((b) => b.textContent?.includes('⌘K'))!
    expect(cmdBtn.hasAttribute('aria-label')).toBe(false)
    const themeBtn = footerButtons.find((b) => b.title.startsWith('主题：'))!
    expect(themeBtn.hasAttribute('aria-label')).toBe(false)
  })

  it('同目录多 C++ 文件仅附带当前入口与头文件，右侧分栏运行后 RunnerDrawer 展示右侧结果，且坏备份元素会被安全过滤', async () => {
    const store = useIdeStore.getState()
    // Add a sibling .cpp and a .hpp in 'algorithms' (which already has main.cpp)
    const siblingCpp = store.createFile('scratch.cpp', 'algorithms', 'int main() { return 0; }')
    store.createFile('helper.hpp', 'algorithms', '#pragma once\ninline int add(int a,int b){return a+b;}')

    // Left active tab is a non-runnable Note, right split tab is scratch.cpp
    const note = useIdeStore.getState().notes[0]
    const scratchTabId = `tab-file-${siblingCpp.id}`
    useIdeStore.getState().openTab('note', note.id)
    useIdeStore.getState().toggleSplitTab(scratchTabId)

    await act(async () => {
      root.render(<App />)
    })

    act(() => {
      useConfigStore.getState().updateBackend({
        mode: 'api-server',
        apiBaseUrl: 'http://127.0.0.1:3456',
        apiToken: 'tok-ok',
      })
    })
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          compileOk: true,
          runOk: true,
          stdout: 'SPLIT_OUTPUT_OK',
          stderr: '',
          passed: 0,
          total: 0,
          ms: 5,
          caseResults: [],
          notice: '运行完成（耗时 5 ms）',
        }),
        { status: 200 },
      ),
    )

    const runSplitBtn = container.querySelector(
      `button[aria-label="运行分栏 ${siblingCpp.name}"]`,
    ) as HTMLButtonElement
    await act(async () => {
      runSplitBtn.click()
      await Promise.resolve()
      await Promise.resolve()
    })

    // Verify sent files include scratch.cpp + helper.hpp, NOT sibling main.cpp
    const execCall = fetchSpy.mock.calls.find(([url]) => String(url).includes('/api/execute'))
    expect(execCall).toBeTruthy()
    const reqBody = JSON.parse(String(execCall![1]?.body)) as {
      files?: { path: string }[]
    }
    const paths = (reqBody.files ?? []).map((f) => f.path)
    expect(paths).toContain('scratch.cpp')
    expect(paths).toContain('helper.hpp')
    expect(paths).not.toContain('main.cpp')

    // RunnerDrawer shows the right split pane's output instead of "当前标签页不支持运行"
    const drawer = container.querySelector('section[aria-label="运行与测试输出"]')!
    expect(drawer.textContent).toContain('SPLIT_OUTPUT_OK')
    expect(drawer.textContent).toContain(`分栏 · ${siblingCpp.name}`)
    expect(drawer.textContent).not.toContain('当前标签页不支持运行')

    // Corrupted backup entries inside arrays are safely stripped without crashing render
    const corrupted = JSON.stringify({
      version: 3,
      folders: ['lab', 123, null],
      files: [null, {}, { id: 'ok1', name: 'ok.py', folder: 'lab', language: 'python', content: 'print(1)', updatedAt: '2027-01-01' }],
      problems: [null, { id: 99 }],
      notes: [null],
      whiteboards: [null],
      templates: [null],
      runHistory: [null],
      openTabs: [{ id: 'bad' }, { id: 'tab-file-ok1', kind: 'file', refId: 'ok1' }],
      activeTabId: 'tab-file-ok1',
      splitTabId: null,
      sidebarView: 'files',
    })
    expect(useIdeStore.getState().importWorkspaceJson(corrupted).ok).toBe(true)
    expect(useIdeStore.getState().files).toHaveLength(1)
    expect(useIdeStore.getState().files[0].name).toBe('ok.py')
    expect(useIdeStore.getState().problems).toHaveLength(0)
  })
})
