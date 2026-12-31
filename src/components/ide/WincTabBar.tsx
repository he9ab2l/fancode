import { memo } from 'react'
import {
  BarChart3,
  BookOpen,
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
import { cn } from '../../lib/utils'
import { useConfigStore } from '../../stores/useConfigStore'
import { useIdeStore } from '../../stores/useIdeStore'
import { LANGUAGE_META, type IdeTab, type LanguageId } from '../../types/ide'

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
    return { title: n?.title ?? '已删除笔记' }
  }
  if (tab.kind === 'whiteboard') {
    const w = whiteboards.find((x) => x.id === tab.refId)
    return { title: w?.title ?? '白板' }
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
  onSelect,
  onClose,
}: {
  tab: IdeTab
  active: boolean
  onSelect: () => void
  onClose: () => void
}) {
  const { title } = useTabTitle(tab)
  return (
    <div
      role="tab"
      aria-selected={active}
      onClick={onSelect}
      className={cn(
        'group flex h-[26px] max-w-[188px] min-w-[78px] shrink-0 items-center gap-1.5 rounded-[6px] px-2 text-[12px] transition-colors cursor-pointer select-none',
        active
          ? 'border border-[var(--tab-active-border)] bg-[var(--tab-active-bg)] font-medium text-[var(--ink)]'
          : 'border border-transparent text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)]',
      )}
    >
      <TabIcon kind={tab.kind} />
      <span className="truncate">{title}</span>
      <button
        type="button"
        aria-label={`关闭 ${title}`}
        onClick={(e) => {
          e.stopPropagation()
          onClose()
        }}
        className={cn(
          'ml-auto flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] hover:bg-[var(--hover)] hover:text-[var(--ink)]',
          active ? 'opacity-70 hover:opacity-100' : 'opacity-0 group-hover:opacity-80',
        )}
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  )
})

export const WincTabBar = memo(function WincTabBar() {
  const sidebarCollapsed = useConfigStore((s) => s.config.sidebarCollapsed)
  const updateConfig = useConfigStore((s) => s.updateConfig)

  const openTabs = useIdeStore((s) => s.openTabs)
  const activeTabId = useIdeStore((s) => s.activeTabId)
  const splitTabId = useIdeStore((s) => s.splitTabId)
  const setActiveTab = useIdeStore((s) => s.setActiveTab)
  const closeTab = useIdeStore((s) => s.closeTab)
  const toggleSplitTab = useIdeStore((s) => s.toggleSplitTab)
  const openTab = useIdeStore((s) => s.openTab)

  const files = useIdeStore((s) => s.files)
  const problems = useIdeStore((s) => s.problems)
  const whiteboards = useIdeStore((s) => s.whiteboards)
  const updateProblem = useIdeStore((s) => s.updateProblem)

  const runnerOpen = useIdeStore((s) => s.runnerOpen)
  const setRunnerOpen = useIdeStore((s) => s.setRunnerOpen)
  const aiOpen = useIdeStore((s) => s.aiOpen)
  const setAiOpen = useIdeStore((s) => s.setAiOpen)
  const running = useIdeStore((s) => s.running)
  const runActiveCode = useIdeStore((s) => s.runActiveCode)

  const activeTab = openTabs.find((t) => t.id === activeTabId) ?? null
  const isCodeLike = activeTab?.kind === 'file' || activeTab?.kind === 'problem'

  const activeProblem =
    activeTab?.kind === 'problem' ? problems.find((p) => p.id === activeTab.refId) : null
  const activeFile =
    activeTab?.kind === 'file' ? files.find((f) => f.id === activeTab.refId) : null

  const quickSplitWhiteboard = () => {
    const wb = whiteboards[0]
    if (!wb) return
    const wbTabId = `tab-whiteboard-${wb.id}`
    if (!openTabs.some((t) => t.id === wbTabId)) {
      openTab('whiteboard', wb.id)
      if (activeTab) {
        setActiveTab(activeTab.id)
        toggleSplitTab(wbTabId)
      }
    } else {
      toggleSplitTab(wbTabId)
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
          <PanelLeftOpen className="h-3.5 w-3.5" />
        </button>
      )}

      {/* Horizontal quiet tab strip */}
      <div
        role="tablist"
        aria-label="打开的标签页"
        className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto no-scrollbar"
      >
        {openTabs.map((tab) => (
          <TabPill
            key={tab.id}
            tab={tab}
            active={tab.id === activeTabId}
            onSelect={() => setActiveTab(tab.id)}
            onClose={() => closeTab(tab.id)}
          />
        ))}
      </div>

      {/* Right compact Winc action pill cluster */}
      <div className="flex shrink-0 items-center gap-1">
        {activeProblem && (
          <select
            aria-label="题目编程语言"
            value={activeProblem.language}
            onChange={(e) => updateProblem(activeProblem.id, { language: e.target.value as LanguageId })}
            className="h-[24px] rounded-[6px] border border-[var(--border)] bg-[var(--group)] px-1.5 font-mono text-[11px] text-[var(--ink-2)] focus:border-[var(--accent)] focus:outline-none cursor-pointer"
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

        {isCodeLike && (
          <button
            type="button"
            disabled={running}
            onClick={() => void runActiveCode()}
            title="运行代码 (⌘↵)"
            className="flex h-[24px] items-center gap-1 rounded-[6px] bg-[var(--accent-fill)] px-2.5 text-[12px] font-medium text-[var(--on-accent)] transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            <Play className="h-3 w-3 fill-current" />
            <span>{running ? '运行中' : '运行'}</span>
          </button>
        )}

        <div className="mx-0.5 h-3.5 w-[1px] bg-[var(--border)]" />

        {openTabs.length >= 2 && (
          <button
            type="button"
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
          onClick={quickSplitWhiteboard}
          aria-label="分栏打开白板"
          title="分栏打开白板推演"
          className="flex h-[24px] w-[24px] items-center justify-center rounded-[6px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
        >
          <PenTool className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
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
