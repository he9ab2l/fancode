import { memo, useEffect, useRef, useState } from 'react'
import {
  BarChart3,
  BookOpen,
  ChevronDown,
  Columns2,
  FileCode2,
  ListChecks,
  PanelLeftOpen,
  PenTool,
  Play,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react'
import { cn, getDisplayTitle, UNTITLED_NOTE_TITLE, UNTITLED_WHITEBOARD_TITLE } from '../../lib/utils'
import { useConfigStore } from '../../stores/useConfigStore'
import { useIdeStore } from '../../stores/useIdeStore'
import { LANGUAGE_META, isTabRunnable, type IdeTab, type LanguageId } from '../../types/ide'

const CODE_LANGUAGES: LanguageId[] = [
  'cpp',
  'c',
  'python',
  'typescript',
  'javascript',
  'go',
  'rust',
  'java',
  'shell',
  'sql',
  'markdown',
]

export function useTabTitle(tab: IdeTab): { title: string; subtitle?: string } {
  const files = useIdeStore((s) => s.files)
  const problems = useIdeStore((s) => s.problems)
  const notes = useIdeStore((s) => s.notes)
  const whiteboards = useIdeStore((s) => s.whiteboards)

  if (tab.kind === 'file') {
    const f = files.find((x) => x.id === tab.refId)
    return { title: f?.name ?? '已删除文件', subtitle: f?.folder || undefined }
  }
  if (tab.kind === 'problem') {
    const p = problems.find((x) => x.id === tab.refId)
    return { title: p ? `#${p.code} ${p.title}` : '已删除题目' }
  }
  if (tab.kind === 'note') {
    const n = notes.find((x) => x.id === tab.refId)
    return { title: n ? getDisplayTitle(n.title, UNTITLED_NOTE_TITLE) : '已删除笔记' }
  }
  if (tab.kind === 'whiteboard') {
    const w = whiteboards.find((x) => x.id === tab.refId)
    return { title: w ? getDisplayTitle(w.title, UNTITLED_WHITEBOARD_TITLE) : '白板' }
  }
  return { title: '学习统计' }
}

function TabIcon({ kind }: { kind: IdeTab['kind'] }) {
  if (kind === 'file') return <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
  if (kind === 'problem') return <ListChecks className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
  if (kind === 'note') return <BookOpen className="h-3.5 w-3.5 shrink-0 text-[var(--ok)]" />
  if (kind === 'whiteboard') return <PenTool className="h-3.5 w-3.5 shrink-0 text-[var(--warn)]" />
  return <BarChart3 className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
}

const TabPill = memo(function TabPill({
  tab,
  active,
  split,
  tabIndex,
  buttonRef,
  onSelect,
  onClose,
  onKeyDown,
}: {
  tab: IdeTab
  active: boolean
  split: boolean
  tabIndex: number
  buttonRef: (el: HTMLButtonElement | null) => void
  onSelect: () => void
  onClose: () => void
  onKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>) => void
}) {
  const { title } = useTabTitle(tab)
  return (
    <div
      className={cn(
        'group flex h-[26px] max-w-[208px] min-w-[82px] shrink-0 items-center rounded-[6px] pl-2 pr-0.5 text-[12px] transition-colors select-none',
        active
          ? 'winc-tab-active font-medium text-[var(--ink)]'
          : split
            ? 'border border-[var(--tab-active-border)] bg-[var(--accent-soft)]/50 text-[var(--ink-2)]'
            : 'border border-transparent text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)]',
      )}
      onAuxClick={(e) => {
        if (e.button === 1) {
          e.preventDefault()
          onClose()
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        role="tab"
        aria-selected={active}
        tabIndex={tabIndex}
        onClick={onSelect}
        onKeyDown={onKeyDown}
        className="flex h-full min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] rounded-[4px]"
      >
        <TabIcon kind={tab.kind} />
        <span className="truncate">{title}</span>
        {split && (
          <span
            title="右侧分栏中"
            className="shrink-0 rounded-[4px] bg-[var(--accent-soft)] px-1 py-0.2 font-mono text-[10px] font-medium text-[var(--accent)]"
          >
            分栏
          </span>
        )}
      </button>
      <button
        type="button"
        aria-label={`关闭 ${title}`}
        onClick={onClose}
        className={cn(
          'ml-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer transition-opacity',
          active || split
            ? 'opacity-75 hover:opacity-100 focus-visible:opacity-100'
            : 'opacity-0 group-hover:opacity-80 group-focus-within:opacity-80 focus-visible:opacity-100',
        )}
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  )
})

function TabOverflowMenuItem({
  tab,
  active,
  onSelect,
}: {
  tab: IdeTab
  active: boolean
  onSelect: () => void
}) {
  const { title } = useTabTitle(tab)
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onSelect}
      className={cn(
        'flex min-h-[26px] w-full items-center gap-2 rounded-[5px] px-2 text-left text-[12px] cursor-pointer',
        active
          ? 'bg-[var(--active)] font-medium text-[var(--ink)]'
          : 'text-[var(--ink-2)] hover:bg-[var(--hover)]',
      )}
    >
      <TabIcon kind={tab.kind} />
      <span className="truncate">{title}</span>
    </button>
  )
}

export const WincTabBar = memo(function WincTabBar() {
  const sidebarCollapsed = useConfigStore((s) => s.config.sidebarCollapsed)
  const updateConfig = useConfigStore((s) => s.updateConfig)

  const openTabs = useIdeStore((s) => s.openTabs)
  const activeTabId = useIdeStore((s) => s.activeTabId)
  const splitTabId = useIdeStore((s) => s.splitTabId)
  const setActiveTab = useIdeStore((s) => s.setActiveTab)
  const closeTab = useIdeStore((s) => s.closeTab)
  const toggleSplitTab = useIdeStore((s) => s.toggleSplitTab)
  const quickSplitWhiteboard = useIdeStore((s) => s.quickSplitWhiteboard)

  const files = useIdeStore((s) => s.files)
  const problems = useIdeStore((s) => s.problems)
  const updateProblem = useIdeStore((s) => s.updateProblem)

  const runnerOpen = useIdeStore((s) => s.runnerOpen)
  const setRunnerOpen = useIdeStore((s) => s.setRunnerOpen)
  const aiOpen = useIdeStore((s) => s.aiOpen)
  const setAiOpen = useIdeStore((s) => s.setAiOpen)
  const running = useIdeStore((s) => s.running)
  const runActiveCode = useIdeStore((s) => s.runActiveCode)

  const tabStripRef = useRef<HTMLDivElement>(null)
  const tabButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const overflowWrapRef = useRef<HTMLDivElement>(null)
  const [overflowOpen, setOverflowOpen] = useState(false)

  // Keep active tab scrolled into view without animation jitter
  useEffect(() => {
    if (!activeTabId) return
    tabButtonRefs.current[activeTabId]?.scrollIntoView?.({
      behavior: 'auto',
      block: 'nearest',
      inline: 'nearest',
    })
  }, [activeTabId, openTabs.length])

  // Close overflow popover on outside click or Escape
  useEffect(() => {
    if (!overflowOpen) return
    const onPointerDown = (e: MouseEvent) => {
      if (!overflowWrapRef.current?.contains(e.target as Node)) {
        setOverflowOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOverflowOpen(false)
      }
    }
    window.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [overflowOpen])

  const activeTab = openTabs.find((t) => t.id === activeTabId) ?? null
  const isRunnable = isTabRunnable(activeTab, files, problems)

  const activeProblem =
    activeTab?.kind === 'problem' ? problems.find((p) => p.id === activeTab.refId) : null
  const activeFile =
    activeTab?.kind === 'file' ? files.find((f) => f.id === activeTab.refId) : null

  const activeIndex = openTabs.findIndex((t) => t.id === activeTabId)
  const rovingIndex = activeIndex >= 0 ? activeIndex : 0

  const handleTabKeyDown = (idx: number, e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (openTabs.length === 0) return
    let nextIdx: number | null = null
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % openTabs.length
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + openTabs.length) % openTabs.length
    else if (e.key === 'Home') nextIdx = 0
    else if (e.key === 'End') nextIdx = openTabs.length - 1
    if (nextIdx !== null) {
      e.preventDefault()
      const target = openTabs[nextIdx]
      if (target) {
        setActiveTab(target.id)
        tabButtonRefs.current[target.id]?.focus()
      }
    }
  }

  const handleCloseTab = (tabId: string) => {
    closeTab(tabId)
    const nextActiveId = useIdeStore.getState().activeTabId
    if (nextActiveId) {
      queueMicrotask(() => {
        tabButtonRefs.current[nextActiveId]?.focus()
      })
    }
  }

  return (
    <header className="flex h-[40px] shrink-0 items-center gap-1.5 border-b border-[var(--border)] px-2">
      {/* Sidebar expand trigger when collapsed */}
      {sidebarCollapsed && (
        <button
          type="button"
          onClick={() => updateConfig({ sidebarCollapsed: false })}
          aria-label="展开侧栏"
          title="展开侧栏 (⌘B)"
          className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[6px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
        >
          <PanelLeftOpen className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}

      {/* Horizontal quiet tab strip with instant auto-scroll & wheel horizontal scroll */}
      <div
        ref={tabStripRef}
        role="tablist"
        aria-label="打开的标签页"
        onWheel={(e) => {
          const el = tabStripRef.current
          if (!el || el.scrollWidth <= el.clientWidth) return
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            el.scrollLeft += e.deltaY
          }
        }}
        className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto no-scrollbar"
      >
        {openTabs.map((tab, idx) => (
          <TabPill
            key={tab.id}
            tab={tab}
            active={tab.id === activeTabId}
            split={Boolean(splitTabId && tab.id === splitTabId && tab.id !== activeTabId)}
            tabIndex={idx === rovingIndex ? 0 : -1}
            buttonRef={(el) => {
              tabButtonRefs.current[tab.id] = el
            }}
            onSelect={() => setActiveTab(tab.id)}
            onClose={() => handleCloseTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(idx, e)}
          />
        ))}
      </div>

      {openTabs.length > 4 && (
        <div ref={overflowWrapRef} className="relative shrink-0">
          <button
            type="button"
            aria-label="查看全部打开的标签页"
            aria-haspopup="menu"
            aria-expanded={overflowOpen}
            title={`全部标签页 (${openTabs.length})`}
            onClick={() => setOverflowOpen((v) => !v)}
            className="flex h-[24px] w-[24px] items-center justify-center rounded-[6px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
          >
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          {overflowOpen && (
            <div
              role="menu"
              aria-label="已打开的标签页列表"
              className="absolute right-0 top-[30px] z-40 max-h-[260px] w-[220px] overflow-y-auto rounded-[8px] border border-[var(--popup-border)] bg-[var(--popup)] p-1 shadow-[var(--shadow-popup)]"
            >
              {openTabs.map((tab) => (
                <TabOverflowMenuItem
                  key={tab.id}
                  tab={tab}
                  active={tab.id === activeTabId}
                  onSelect={() => {
                    setActiveTab(tab.id)
                    setOverflowOpen(false)
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Right compact Winc action pill cluster */}
      <div className="flex shrink-0 items-center gap-1">
        {activeProblem && (
          <select
            aria-label="题目编程语言"
            value={activeProblem.language}
            onChange={(e) => updateProblem(activeProblem.id, { language: e.target.value as LanguageId })}
            className="h-[24px] rounded-[6px] border border-[var(--control-border)] bg-[var(--group)] px-1.5 font-mono text-[11px] text-[var(--ink-2)] focus:border-[var(--accent)] focus:outline-none cursor-pointer"
          >
            {CODE_LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {LANGUAGE_META[lang].label}
              </option>
            ))}
          </select>
        )}

        {activeFile && (
          <span className="rounded-[5px] bg-[var(--group)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--muted)]">
            {LANGUAGE_META[activeFile.language]?.label}
          </span>
        )}

        {isRunnable && (
          <button
            type="button"
            disabled={running}
            onClick={() => void runActiveCode()}
            title="运行代码 (⌘↵)"
            className="flex h-[24px] items-center gap-1 rounded-[6px] bg-[var(--accent-fill)] px-2.5 text-[12px] font-medium text-[var(--on-accent)] transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            <Play className="h-3 w-3 shrink-0 fill-current" />
            <span>{running ? '运行中' : '运行'}</span>
          </button>
        )}

        <div className="mx-0.5 h-3.5 w-[1px] bg-[var(--border)]" />

        {openTabs.length >= 2 && (
          <button
            type="button"
            aria-pressed={Boolean(splitTabId)}
            onClick={() => {
              if (splitTabId) {
                toggleSplitTab(null)
              } else {
                const other = openTabs.find((t) => t.id !== activeTabId)
                if (other) toggleSplitTab(other.id)
              }
            }}
            aria-label="分栏对照"
            title={splitTabId ? '关闭分栏' : '与另一标签分栏对照'}
            className={cn(
              'flex h-[24px] w-[24px] items-center justify-center rounded-[6px] transition-colors cursor-pointer',
              splitTabId
                ? 'bg-[var(--active)] text-[var(--accent)]'
                : 'text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)]',
            )}
          >
            <Columns2 className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={() => quickSplitWhiteboard()}
          aria-label="分栏打开白板"
          title="分栏打开白板推演"
          className="flex h-[24px] w-[24px] items-center justify-center rounded-[6px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
        >
          <PenTool className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          aria-pressed={runnerOpen}
          onClick={() => setRunnerOpen(!runnerOpen)}
          aria-label="切换运行输出抽屉"
          title="运行与用例抽屉"
          className={cn(
            'flex h-[24px] w-[24px] items-center justify-center rounded-[6px] transition-colors cursor-pointer',
            runnerOpen
              ? 'bg-[var(--active)] text-[var(--accent)]'
              : 'text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)]',
          )}
        >
          <Terminal className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          aria-pressed={aiOpen}
          onClick={() => setAiOpen(!aiOpen)}
          aria-label="切换 AI 助手"
          title="AI 助手 (⌘I)"
          className={cn(
            'flex h-[24px] items-center gap-1 rounded-[6px] px-2 text-[12px] transition-colors cursor-pointer',
            aiOpen
              ? 'bg-[var(--active)] font-medium text-[var(--accent)]'
              : 'text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)]',
          )}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">AI</span>
        </button>
      </div>
    </header>
  )
})
