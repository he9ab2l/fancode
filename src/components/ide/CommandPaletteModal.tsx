import { useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  BarChart3,
  BookOpen,
  Columns2,
  FileCode2,
  ListChecks,
  Moon,
  PanelLeft,
  PenTool,
  Play,
  Plus,
  Save,
  Search,
  Settings,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react'
import { cn, getDisplayTitle, UNTITLED_NOTE_TITLE, UNTITLED_WHITEBOARD_TITLE } from '../../lib/utils'
import { useConfigStore } from '../../stores/useConfigStore'
import { useIdeStore } from '../../stores/useIdeStore'
import { isTabRunnable } from '../../types/ide'
import { WincModalShell } from './WincModalShell'

interface PaletteItem {
  id: string
  group: string
  label: string
  hint?: string
  icon: 'file' | 'problem' | 'note' | 'wb' | 'action'
  opensModal?: boolean
  run: () => void
}

export function CommandPaletteModal({
  onOpenNewProblem,
}: {
  onOpenNewProblem: () => void
}) {
  const open = useIdeStore((s) => s.paletteOpen)
  const setOpen = useIdeStore((s) => s.setPaletteOpen)
  const files = useIdeStore((s) => s.files)
  const problems = useIdeStore((s) => s.problems)
  const notes = useIdeStore((s) => s.notes)
  const whiteboards = useIdeStore((s) => s.whiteboards)
  const openTabs = useIdeStore((s) => s.openTabs)
  const activeTabId = useIdeStore((s) => s.activeTabId)
  const splitTabId = useIdeStore((s) => s.splitTabId)
  const openTab = useIdeStore((s) => s.openTab)
  const closeTab = useIdeStore((s) => s.closeTab)
  const toggleSplitTab = useIdeStore((s) => s.toggleSplitTab)
  const quickSplitWhiteboard = useIdeStore((s) => s.quickSplitWhiteboard)
  const createFile = useIdeStore((s) => s.createFile)
  const createNote = useIdeStore((s) => s.createNote)
  const createWhiteboard = useIdeStore((s) => s.createWhiteboard)
  const flushPersistNow = useIdeStore((s) => s.flushPersistNow)
  const runActiveCode = useIdeStore((s) => s.runActiveCode)
  const setRunnerOpen = useIdeStore((s) => s.setRunnerOpen)
  const setSettingsOpen = useIdeStore((s) => s.setSettingsOpen)
  const setAiOpen = useIdeStore((s) => s.setAiOpen)
  const cycleTheme = useConfigStore((s) => s.cycleTheme)
  const updateConfig = useConfigStore((s) => s.updateConfig)

  const [query, setQuery] = useState('')
  const [selectedIdx, setSelectedIdx] = useState(0)
  const idPrefix = useId()
  const listboxId = `${idPrefix}-listbox`
  const inputRef = useRef<HTMLInputElement>(null)
  const skipRestoreFocusRef = useRef(false)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])

  const items = useMemo<PaletteItem[]>(() => {
    const activeTab = openTabs.find((t) => t.id === activeTabId) ?? null
    const canRunActive = isTabRunnable(activeTab, files, problems)

    const actions: PaletteItem[] = [
      ...(canRunActive
        ? [
            {
              id: 'act-run',
              group: '快捷动作',
              label: '运行当前代码',
              hint: '⌘↵',
              icon: 'action' as const,
              run: () => void runActiveCode(),
            },
          ]
        : []),
      {
        id: 'act-save',
        group: '快捷动作',
        label: '立即保存并同步工作区',
        hint: '⌘S',
        icon: 'action',
        run: () => void flushPersistNow(),
      },
      {
        id: 'act-new-prob',
        group: '快捷动作',
        label: '新建题目 / AI 粘贴建题',
        hint: '题库',
        icon: 'action',
        opensModal: true,
        run: () => onOpenNewProblem(),
      },
      {
        id: 'act-new-file',
        group: '快捷动作',
        label: '新建代码文件 (scratch.cpp)',
        hint: '文件',
        icon: 'action',
        run: () => createFile(`scratch_${Date.now().toString(36).slice(-3)}.cpp`, 'algorithms'),
      },
      {
        id: 'act-new-note',
        group: '快捷动作',
        label: '新建 Markdown 笔记',
        hint: '笔记',
        icon: 'action',
        run: () => createNote(),
      },
      {
        id: 'act-new-wb',
        group: '快捷动作',
        label: '新建 Excalidraw 白板',
        hint: '白板',
        icon: 'action',
        run: () => createWhiteboard(),
      },
      {
        id: 'act-runner',
        group: '快捷动作',
        label: '切换运行输出抽屉',
        icon: 'action',
        run: () => setRunnerOpen(!useIdeStore.getState().runnerOpen),
      },
      {
        id: 'act-ai',
        group: '快捷动作',
        label: '切换 AI 助手面板',
        hint: '⌘I',
        icon: 'action',
        run: () => setAiOpen(!useIdeStore.getState().aiOpen),
      },
      {
        id: 'act-sidebar',
        group: '快捷动作',
        label: '切换侧栏显示',
        hint: '⌘B',
        icon: 'action',
        run: () => updateConfig({ sidebarCollapsed: !useConfigStore.getState().config.sidebarCollapsed }),
      },
      {
        id: 'act-split-wb',
        group: '快捷动作',
        label: '分栏打开白板推演',
        icon: 'action',
        run: () => quickSplitWhiteboard(),
      },
      ...(openTabs.length >= 2
        ? [
            {
              id: 'act-split-toggle',
              group: '快捷动作',
              label: splitTabId ? '关闭分栏对照' : '开启分栏对照',
              icon: 'action' as const,
              run: () => {
                if (splitTabId) {
                  toggleSplitTab(null)
                } else {
                  const other = openTabs.find((t) => t.id !== activeTabId)
                  if (other) toggleSplitTab(other.id)
                }
              },
            },
          ]
        : []),
      ...(activeTabId
        ? [
            {
              id: 'act-close-tab',
              group: '快捷动作',
              label: '关闭当前标签页',
              hint: '⌥W',
              icon: 'action' as const,
              run: () => closeTab(activeTabId),
            },
          ]
        : []),
      {
        id: 'act-stats',
        group: '快捷动作',
        label: '打开学习统计仪表盘',
        icon: 'action',
        run: () => openTab('stats', 'overview'),
      },
      {
        id: 'act-theme',
        group: '快捷动作',
        label: '切换主题（夜航 / 晴昼 / 系统）',
        icon: 'action',
        run: () => cycleTheme(),
      },
      {
        id: 'act-settings',
        group: '快捷动作',
        label: '打开设置',
        hint: '⌘,',
        icon: 'action',
        opensModal: true,
        run: () => setSettingsOpen(true),
      },
    ]

    const probItems: PaletteItem[] = problems.map((p) => ({
      id: `p-${p.id}`,
      group: '题库',
      label: `#${p.code} ${p.title}`,
      hint: `${p.difficulty} · ${p.status}`,
      icon: 'problem',
      run: () => openTab('problem', p.id),
    }))

    const fileItems: PaletteItem[] = files.map((f) => ({
      id: `f-${f.id}`,
      group: '文件',
      label: f.folder ? `${f.folder}/${f.name}` : f.name,
      hint: f.language,
      icon: 'file',
      run: () => openTab('file', f.id),
    }))

    const noteItems: PaletteItem[] = notes.map((n) => ({
      id: `n-${n.id}`,
      group: '笔记',
      label: getDisplayTitle(n.title, UNTITLED_NOTE_TITLE),
      hint: n.folder,
      icon: 'note',
      run: () => openTab('note', n.id),
    }))

    const wbItems: PaletteItem[] = whiteboards.map((w) => ({
      id: `w-${w.id}`,
      group: '白板',
      label: getDisplayTitle(w.title, UNTITLED_WHITEBOARD_TITLE),
      icon: 'wb',
      run: () => openTab('whiteboard', w.id),
    }))

    const all = [...probItems, ...fileItems, ...noteItems, ...wbItems, ...actions]
    const q = query.trim().toLowerCase()
    if (!q) return [...actions.slice(0, 5), ...probItems.slice(0, 4), ...fileItems.slice(0, 4)]
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.hint ?? '').toLowerCase().includes(q),
    )
  }, [
    openTabs,
    activeTabId,
    splitTabId,
    problems,
    files,
    notes,
    whiteboards,
    query,
    openTab,
    closeTab,
    toggleSplitTab,
    quickSplitWhiteboard,
    createFile,
    createNote,
    createWhiteboard,
    flushPersistNow,
    runActiveCode,
    onOpenNewProblem,
    cycleTheme,
    updateConfig,
    setRunnerOpen,
    setSettingsOpen,
    setAiOpen,
  ])

  const safeSelectedIdx =
    items.length > 0 ? Math.max(0, Math.min(selectedIdx, items.length - 1)) : -1
  const getOptionId = (itemId: string) => `${idPrefix}-option-${itemId}`
  const activeOptionId =
    safeSelectedIdx >= 0 ? getOptionId(items[safeSelectedIdx].id) : undefined

  useEffect(() => {
    setSelectedIdx(0)
    if (!open) setQuery('')
  }, [open])

  useEffect(() => {
    setSelectedIdx(0)
  }, [query])

  useEffect(() => {
    if (!open || safeSelectedIdx < 0) return
    itemRefs.current[safeSelectedIdx]?.scrollIntoView?.({ block: 'nearest' })
  }, [safeSelectedIdx, open])

  const handleClose = () => {
    setOpen(false)
    setQuery('')
  }

  const execute = (item?: PaletteItem) => {
    if (!item) return
    if (item.opensModal) {
      skipRestoreFocusRef.current = true
    }
    setOpen(false)
    setQuery('')
    item.run()
  }

  const handleNavigationKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (items.length === 0) return
      setSelectedIdx((i) => Math.min(items.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (items.length === 0) return
      setSelectedIdx((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (items.length === 0) return
      execute(items[safeSelectedIdx])
    }
  }

  return (
    <WincModalShell
      open={open}
      onClose={handleClose}
      ariaLabel="全局命令面板"
      align="top"
      initialFocusRef={inputRef}
      skipRestoreFocusRef={skipRestoreFocusRef}
      panelClassName="w-[540px] max-w-[92vw]"
    >
      <div onKeyDown={handleNavigationKeyDown}>
      <div className="flex h-[40px] items-center gap-2 border-b border-[var(--border)] px-3">
        <Search className="h-3.5 w-3.5 text-[var(--muted)]" aria-hidden="true" />
        <input
          ref={inputRef}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={items.length > 0}
          aria-controls={listboxId}
          aria-activedescendant={activeOptionId}
          aria-label="搜索命令、文件、题目或笔记"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="跳转文件、题目、笔记，或输入命令…"
          className="flex-1 bg-transparent text-[13px] text-[var(--ink)] placeholder:text-[var(--dim)] focus:outline-none"
        />
        <kbd className="rounded bg-[var(--group)] px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--dim)]">
          ESC
        </kbd>
      </div>

      <div
        id={listboxId}
        role="listbox"
        aria-label="命令结果"
        className="max-h-[340px] overflow-y-auto p-1.5"
      >
        {items.map((item, idx) => (
          <button
            key={item.id}
            id={getOptionId(item.id)}
            role="option"
            aria-selected={idx === safeSelectedIdx}
            tabIndex={-1}
            ref={(el) => {
              itemRefs.current[idx] = el
            }}
            type="button"
            onMouseEnter={() => setSelectedIdx(idx)}
            onClick={() => execute(item)}
            className={cn(
              'flex h-[28px] w-full items-center justify-between rounded-[6px] px-2.5 text-left text-[12.5px] cursor-pointer',
              idx === safeSelectedIdx
                ? 'bg-[var(--active)] text-[var(--ink)]'
                : 'text-[var(--ink-2)] hover:bg-[var(--hover)]',
            )}
          >
            <span className="flex min-w-0 items-center gap-2">
              {item.icon === 'file' && (
                <FileCode2 className="h-3.5 w-3.5 text-[var(--muted)]" aria-hidden="true" />
              )}
              {item.icon === 'problem' && (
                <ListChecks className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
              )}
              {item.icon === 'note' && (
                <BookOpen className="h-3.5 w-3.5 text-[var(--ok)]" aria-hidden="true" />
              )}
              {item.icon === 'wb' && (
                <PenTool className="h-3.5 w-3.5 text-[var(--warn)]" aria-hidden="true" />
              )}
              {item.icon === 'action' && (
                item.id === 'act-run' ? (
                  <Play className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                ) : item.id === 'act-save' ? (
                  <Save className="h-3.5 w-3.5 text-[var(--muted)]" aria-hidden="true" />
                ) : item.id === 'act-runner' ? (
                  <Terminal className="h-3.5 w-3.5 text-[var(--muted)]" aria-hidden="true" />
                ) : item.id === 'act-sidebar' ? (
                  <PanelLeft className="h-3.5 w-3.5 text-[var(--muted)]" aria-hidden="true" />
                ) : item.id === 'act-split-toggle' ? (
                  <Columns2 className="h-3.5 w-3.5 text-[var(--muted)]" aria-hidden="true" />
                ) : item.id === 'act-split-wb' ? (
                  <PenTool className="h-3.5 w-3.5 text-[var(--warn)]" aria-hidden="true" />
                ) : item.id === 'act-close-tab' ? (
                  <X className="h-3.5 w-3.5 text-[var(--muted)]" aria-hidden="true" />
                ) : item.id === 'act-theme' ? (
                  <Moon className="h-3.5 w-3.5 text-[var(--muted)]" aria-hidden="true" />
                ) : item.id === 'act-settings' ? (
                  <Settings className="h-3.5 w-3.5 text-[var(--muted)]" aria-hidden="true" />
                ) : item.id === 'act-ai' ? (
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                ) : item.id === 'act-stats' ? (
                  <BarChart3 className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                ) : (
                  <Plus className="h-3.5 w-3.5 text-[var(--muted)]" aria-hidden="true" />
                )
              )}
              <span className="truncate">{item.label}</span>
            </span>
            <span className="ml-3 shrink-0 font-mono text-[11px] text-[var(--dim)]">
              {item.hint ?? item.group}
            </span>
          </button>
        ))}
        {items.length === 0 && (
          <div
            role="status"
            aria-live="polite"
            className="py-6 text-center text-[12px] text-[var(--dim)]"
          >
            无匹配结果
          </div>
        )}
      </div>
      </div>
    </WincModalShell>
  )
}
