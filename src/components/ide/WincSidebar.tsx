import { memo, useMemo, useState } from 'react'
import {
  BarChart3,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Code2,
  FileCode2,
  FilePlus2,
  Folder,
  FolderPlus,
  PanelLeftClose,
  PenTool,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { useConfigStore } from '../../stores/useConfigStore'
import { useIdeStore } from '../../stores/useIdeStore'
import { LANGUAGE_META, type Difficulty, type SidebarView } from '../../types/ide'

const SEGMENTS: { id: SidebarView; label: string }[] = [
  { id: 'files', label: '文件' },
  { id: 'problems', label: '题库' },
  { id: 'notes', label: '笔记' },
  { id: 'stats', label: '统计' },
]

const DIFF_COLOR: Record<Difficulty, string> = {
  简单: 'text-[var(--ok)]',
  中等: 'text-[var(--warn)]',
  困难: 'text-[var(--bad)]',
}

export const WincSidebar = memo(function WincSidebar({
  width,
  onOpenNewProblem,
}: {
  width: number
  onOpenNewProblem: () => void
}) {
  const updateConfig = useConfigStore((s) => s.updateConfig)
  const sidebarView = useIdeStore((s) => s.sidebarView)
  const setSidebarView = useIdeStore((s) => s.setSidebarView)
  const setPaletteOpen = useIdeStore((s) => s.setPaletteOpen)
  const openTabs = useIdeStore((s) => s.openTabs)
  const activeTabId = useIdeStore((s) => s.activeTabId)
  const openTab = useIdeStore((s) => s.openTab)

  const folders = useIdeStore((s) => s.folders)
  const files = useIdeStore((s) => s.files)
  const createFile = useIdeStore((s) => s.createFile)
  const createFolder = useIdeStore((s) => s.createFolder)
  const deleteFile = useIdeStore((s) => s.deleteFile)

  const problems = useIdeStore((s) => s.problems)
  const deleteProblem = useIdeStore((s) => s.deleteProblem)

  const notes = useIdeStore((s) => s.notes)
  const createNote = useIdeStore((s) => s.createNote)
  const deleteNote = useIdeStore((s) => s.deleteNote)

  const whiteboards = useIdeStore((s) => s.whiteboards)
  const createWhiteboard = useIdeStore((s) => s.createWhiteboard)
  const deleteWhiteboard = useIdeStore((s) => s.deleteWhiteboard)

  const templates = useIdeStore((s) => s.templates)
  const insertTemplateIntoActive = useIdeStore((s) => s.insertTemplateIntoActive)
  const runHistory = useIdeStore((s) => s.runHistory)

  const [query, setQuery] = useState('')
  const [problemFilter, setProblemFilter] = useState<'all' | 'review' | 'done'>('all')
  const [collapsedDirs, setCollapsedDirs] = useState<Record<string, boolean>>({})
  const [creatingKind, setCreatingKind] = useState<'file' | 'folder' | null>(null)
  const [draftName, setDraftName] = useState('')
  const [templateNotice, setTemplateNotice] = useState('')

  const activeTab = useMemo(
    () => openTabs.find((t) => t.id === activeTabId) ?? null,
    [openTabs, activeTabId],
  )

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return files
    return files.filter(
      (f) => f.name.toLowerCase().includes(q) || f.folder.toLowerCase().includes(q),
    )
  }, [files, query])

  const filteredProblems = useMemo(() => {
    const q = query.trim().toLowerCase()
    return problems.filter((p) => {
      if (problemFilter === 'review' && p.status !== '需复习') return false
      if (problemFilter === 'done' && p.status !== '已完成') return false
      if (!q) return true
      return (
        p.title.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      )
    })
  }, [problems, problemFilter, query])

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return notes
    return notes.filter(
      (n) => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q),
    )
  }, [notes, query])

  const reviewQueue = useMemo(
    () => problems.filter((p) => p.status === '需复习' || p.status === '练习中'),
    [problems],
  )

  const commitInlineCreate = () => {
    const trimmed = draftName.trim()
    if (!trimmed) {
      setCreatingKind(null)
      return
    }
    if (creatingKind === 'folder') {
      createFolder(trimmed)
    } else if (creatingKind === 'file') {
      const parts = trimmed.split('/')
      if (parts.length > 1) {
        const name = parts.pop()!
        createFile(name, parts.join('/'))
      } else {
        createFile(trimmed, folders[0] ?? '')
      }
    }
    setDraftName('')
    setCreatingKind(null)
  }

  return (
    <aside
      aria-label="工作区侧栏"
      style={{ width }}
      className="winc-island flex h-full shrink-0 flex-col overflow-hidden select-none"
    >
      {/* Top 40px bar: quiet brand + quick search + collapse */}
      <div className="flex h-[40px] shrink-0 items-center justify-between px-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] bg-[var(--accent-soft)] text-[var(--accent)]">
            <Code2 className="h-3.5 w-3.5" />
          </span>
          <span className="truncate text-[13px] font-semibold tracking-[-0.01em] text-[var(--ink)]">
            fancode
          </span>
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="搜索与命令"
            title="搜索与命令 (⌘K)"
            className="flex h-[24px] w-[24px] items-center justify-center rounded-[6px] text-[var(--muted)] transition-colors hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
          >
            <Search className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => updateConfig({ sidebarCollapsed: true })}
            aria-label="收起侧栏"
            title="收起侧栏 (⌘B)"
            className="flex h-[24px] w-[24px] items-center justify-center rounded-[6px] text-[var(--muted)] transition-colors hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
          >
            <PanelLeftClose className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Winc-style 26px segmented switcher */}
      <div className="px-2 pb-2">
        <div
          role="tablist"
          aria-label="侧栏视图"
          className="grid h-[26px] grid-cols-4 rounded-[6px] bg-[var(--group)] p-[2px]"
        >
          {SEGMENTS.map((seg) => {
            const active = sidebarView === seg.id
            return (
              <button
                key={seg.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSidebarView(seg.id)
                  setQuery('')
                }}
                className={cn(
                  'flex items-center justify-center rounded-[4px] text-[12px] transition-colors cursor-pointer',
                  active
                    ? 'bg-[var(--card)] font-medium text-[var(--ink)] shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]',
                )}
              >
                {seg.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Contextual filter + primary action row */}
      {sidebarView !== 'stats' && (
        <div className="flex items-center gap-1 px-2 pb-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-[var(--dim)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                sidebarView === 'files'
                  ? '筛选文件…'
                  : sidebarView === 'problems'
                    ? '搜题号 / 标题 / 标签…'
                    : '筛选笔记…'
              }
              aria-label="筛选列表"
              className="h-[24px] w-full rounded-[6px] border border-[var(--border)] bg-[var(--group)] pl-6 pr-2 text-[12px] text-[var(--ink)] placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          {sidebarView === 'files' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setCreatingKind('file')
                  setDraftName('')
                }}
                aria-label="新建代码文件"
                title="新建文件 (支持任意后缀如 main.py / app.ts)"
                className="flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-[6px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreatingKind('folder')
                  setDraftName('')
                }}
                aria-label="新建文件夹"
                title="新建文件夹"
                className="flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-[6px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
              >
                <FolderPlus className="h-3.5 w-3.5" />
              </button>
            </>
          )}

          {sidebarView === 'problems' && (
            <button
              type="button"
              onClick={onOpenNewProblem}
              aria-label="新建或解析题目"
              title="新建题目 / AI 粘贴建题"
              className="flex h-[24px] shrink-0 items-center gap-1 rounded-[6px] bg-[var(--accent-soft)] px-2 text-[11.5px] font-medium text-[var(--accent)] hover:brightness-110 cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              <span>建题</span>
            </button>
          )}

          {sidebarView === 'notes' && (
            <button
              type="button"
              onClick={() => createNote()}
              aria-label="新建笔记"
              title="新建 Markdown 笔记"
              className="flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-[6px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Body list */}
      <div className="flex-1 overflow-y-auto px-1.5 pb-2">
        {/* === FILES VIEW === */}
        {sidebarView === 'files' && (
          <div className="space-y-0.5">
            {creatingKind && (
              <div className="px-1 pb-1.5">
                <input
                  autoFocus
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitInlineCreate()
                    if (e.key === 'Escape') setCreatingKind(null)
                  }}
                  onBlur={commitInlineCreate}
                  placeholder={creatingKind === 'folder' ? '文件夹名…' : '如 sol.py / dir/main.rs'}
                  className="h-[24px] w-full rounded-[6px] border border-[var(--accent)] bg-[var(--popup)] px-2 font-mono text-[12px] text-[var(--ink)] focus:outline-none"
                />
              </div>
            )}

            {/* Root files (no folder) */}
            {filteredFiles
              .filter((f) => !f.folder)
              .map((file) => {
                const isActive = activeTab?.kind === 'file' && activeTab.refId === file.id
                return (
                  <div
                    key={file.id}
                    className={cn(
                      'group flex h-[26px] items-center justify-between rounded-[6px] px-2 text-[12.5px] cursor-pointer',
                      isActive
                        ? 'bg-[var(--active)] font-medium text-[var(--ink)]'
                        : 'text-[var(--ink-2)] hover:bg-[var(--hover)]',
                    )}
                    onClick={() => openTab('file', file.id)}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                      <span className="truncate font-mono text-[12px]">{file.name}</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="font-mono text-[10px] text-[var(--dim)]">
                        {LANGUAGE_META[file.language]?.badge}
                      </span>
                      <button
                        type="button"
                        aria-label={`删除 ${file.name}`}
                        onClick={(e) => {
                          e.stopPropagation()
                          deleteFile(file.id)
                        }}
                        className="hidden h-4 w-4 items-center justify-center rounded text-[var(--muted)] hover:text-[var(--bad)] group-hover:flex"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </span>
                  </div>
                )
              })}

            {/* Folders */}
            {folders.map((dir) => {
              const dirFiles = filteredFiles.filter((f) => f.folder === dir)
              if (query.trim() && dirFiles.length === 0) return null
              const isCollapsed = Boolean(collapsedDirs[dir])
              return (
                <div key={dir}>
                  <button
                    type="button"
                    onClick={() => setCollapsedDirs((d) => ({ ...d, [dir]: !d[dir] }))}
                    className="flex h-[24px] w-full items-center gap-1.5 rounded-[6px] px-1.5 text-[12px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="h-3 w-3 shrink-0" />
                    ) : (
                      <ChevronDown className="h-3 w-3 shrink-0" />
                    )}
                    <Folder className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]/80" />
                    <span className="truncate font-medium">{dir}</span>
                    <span className="ml-auto font-mono text-[10.5px] text-[var(--dim)]">
                      {dirFiles.length}
                    </span>
                  </button>
                  {!isCollapsed && (
                    <div className="ml-3 space-y-0.5 pl-1.5 border-l border-[var(--border)]">
                      {dirFiles.map((file) => {
                        const isActive = activeTab?.kind === 'file' && activeTab.refId === file.id
                        return (
                          <div
                            key={file.id}
                            onClick={() => openTab('file', file.id)}
                            className={cn(
                              'group flex h-[24px] items-center justify-between rounded-[6px] px-2 cursor-pointer',
                              isActive
                                ? 'bg-[var(--active)] font-medium text-[var(--ink)]'
                                : 'text-[var(--ink-2)] hover:bg-[var(--hover)]',
                            )}
                          >
                            <span className="flex min-w-0 items-center gap-1.5">
                              <FileCode2 className="h-3 w-3 shrink-0 text-[var(--muted)]" />
                              <span className="truncate font-mono text-[12px]">{file.name}</span>
                            </span>
                            <span className="flex items-center gap-1">
                              <span className="font-mono text-[10px] text-[var(--dim)] group-hover:hidden">
                                {LANGUAGE_META[file.language]?.badge}
                              </span>
                              <button
                                type="button"
                                aria-label={`删除 ${file.name}`}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  deleteFile(file.id)
                                }}
                                className="hidden h-4 w-4 items-center justify-center rounded text-[var(--muted)] hover:text-[var(--bad)] group-hover:flex"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {/* === PROBLEMS VIEW === */}
        {sidebarView === 'problems' && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1 px-0.5">
              {(
                [
                  ['all', `全部 ${problems.length}`],
                  ['review', `待复习 ${problems.filter((p) => p.status === '需复习').length}`],
                  ['done', `已过 ${problems.filter((p) => p.status === '已完成').length}`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setProblemFilter(id)}
                  className={cn(
                    'rounded-[5px] px-2 py-0.5 text-[11px] transition-colors cursor-pointer',
                    problemFilter === id
                      ? 'bg-[var(--active)] font-medium text-[var(--accent)]'
                      : 'text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)]',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="space-y-0.5">
              {filteredProblems.map((prob) => {
                const isActive = activeTab?.kind === 'problem' && activeTab.refId === prob.id
                return (
                  <div
                    key={prob.id}
                    onClick={() => openTab('problem', prob.id)}
                    className={cn(
                      'group flex items-center justify-between gap-2 rounded-[6px] px-2 py-1.5 cursor-pointer transition-colors',
                      isActive
                        ? 'bg-[var(--active)] text-[var(--ink)]'
                        : 'text-[var(--ink-2)] hover:bg-[var(--hover)]',
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] text-[var(--dim)]">#{prob.code}</span>
                        <span className="truncate text-[12.5px] font-medium">{prob.title}</span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                        <span className={DIFF_COLOR[prob.difficulty]}>{prob.difficulty}</span>
                        <span className="text-[var(--dim)]">·</span>
                        <span className="text-[var(--muted)]">{prob.status}</span>
                        <span className="text-[var(--dim)]">·</span>
                        <span className="font-mono text-[10.5px] text-[var(--dim)]">
                          {LANGUAGE_META[prob.language]?.badge}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`删除题目 ${prob.title}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        deleteProblem(prob.id)
                      }}
                      className="hidden h-5 w-5 shrink-0 items-center justify-center rounded text-[var(--muted)] hover:text-[var(--bad)] group-hover:flex"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                )
              })}
              {filteredProblems.length === 0 && (
                <p className="px-2 py-4 text-center text-[12px] text-[var(--dim)]">暂无匹配题目</p>
              )}
            </div>
          </div>
        )}

        {/* === NOTES + WHITEBOARDS + TEMPLATES VIEW === */}
        {sidebarView === 'notes' && (
          <div className="space-y-3">
            {/* Markdown Notes */}
            <div>
              <div className="flex h-[22px] items-center justify-between px-2 text-[11px] font-medium text-[var(--muted)]">
                <span>Markdown 笔记</span>
                <button
                  type="button"
                  onClick={() => createNote()}
                  className="hover:text-[var(--ink)] cursor-pointer"
                  title="新建笔记"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
              <div className="mt-0.5 space-y-0.5">
                {filteredNotes.map((note) => {
                  const isActive = activeTab?.kind === 'note' && activeTab.refId === note.id
                  return (
                    <div
                      key={note.id}
                      onClick={() => openTab('note', note.id)}
                      className={cn(
                        'group flex h-[26px] items-center justify-between rounded-[6px] px-2 cursor-pointer',
                        isActive
                          ? 'bg-[var(--active)] font-medium text-[var(--ink)]'
                          : 'text-[var(--ink-2)] hover:bg-[var(--hover)]',
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <BookOpen className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                        <span className="truncate text-[12.5px]">{note.title}</span>
                      </span>
                      <button
                        type="button"
                        aria-label={`删除笔记 ${note.title}`}
                        onClick={(e) => {
                          e.stopPropagation()
                          deleteNote(note.id)
                        }}
                        className="hidden h-4 w-4 items-center justify-center rounded text-[var(--muted)] hover:text-[var(--bad)] group-hover:flex"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Whiteboards */}
            <div>
              <div className="flex h-[22px] items-center justify-between px-2 text-[11px] font-medium text-[var(--muted)]">
                <span>Excalidraw 白板</span>
                <button
                  type="button"
                  onClick={() => createWhiteboard()}
                  className="hover:text-[var(--ink)] cursor-pointer"
                  title="新建白板"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
              <div className="mt-0.5 space-y-0.5">
                {whiteboards.map((wb) => {
                  const isActive = activeTab?.kind === 'whiteboard' && activeTab.refId === wb.id
                  return (
                    <div
                      key={wb.id}
                      onClick={() => openTab('whiteboard', wb.id)}
                      className={cn(
                        'group flex h-[26px] items-center justify-between rounded-[6px] px-2 cursor-pointer',
                        isActive
                          ? 'bg-[var(--active)] font-medium text-[var(--ink)]'
                          : 'text-[var(--ink-2)] hover:bg-[var(--hover)]',
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <PenTool className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                        <span className="truncate text-[12.5px]">{wb.title}</span>
                      </span>
                      {whiteboards.length > 1 && (
                        <button
                          type="button"
                          aria-label={`删除白板 ${wb.title}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            deleteWhiteboard(wb.id)
                          }}
                          className="hidden h-4 w-4 items-center justify-center rounded text-[var(--muted)] hover:text-[var(--bad)] group-hover:flex"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Code Templates */}
            <div>
              <div className="flex h-[22px] items-center justify-between px-2 text-[11px] font-medium text-[var(--muted)]">
                <span>代码模板（点击插入）</span>
              </div>
              {templateNotice && (
                <p className="px-2 py-1 text-[11px] text-[var(--accent)]">{templateNotice}</p>
              )}
              <div className="mt-0.5 space-y-0.5">
                {templates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      const ok = insertTemplateIntoActive(tpl.id)
                      setTemplateNotice(ok ? `已插入「${tpl.title}」` : '请先打开一个代码或题目标签')
                      setTimeout(() => setTemplateNotice(''), 2000)
                    }}
                    className="flex w-full items-center justify-between rounded-[6px] px-2 py-1 text-left text-[12px] text-[var(--ink-2)] hover:bg-[var(--hover)] cursor-pointer"
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <Sparkles className="h-3 w-3 shrink-0 text-[var(--muted)]" />
                      <span className="truncate">{tpl.title}</span>
                    </span>
                    <span className="font-mono text-[10px] text-[var(--dim)]">
                      {LANGUAGE_META[tpl.language]?.badge}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* === STATS & REVIEW QUEUE VIEW === */}
        {sidebarView === 'stats' && (
          <div className="space-y-2.5 px-1">
            <div className="grid grid-cols-2 gap-1.5">
              <div className="rounded-[8px] bg-[var(--group)] p-2.5">
                <div className="text-[11px] text-[var(--muted)]">已完成题目</div>
                <div className="mt-0.5 font-mono text-[18px] font-semibold text-[var(--ink)] num">
                  {problems.filter((p) => p.status === '已完成').length}
                  <span className="text-[12px] font-normal text-[var(--dim)]">/{problems.length}</span>
                </div>
              </div>
              <div className="rounded-[8px] bg-[var(--group)] p-2.5">
                <div className="text-[11px] text-[var(--muted)]">运行次数</div>
                <div className="mt-0.5 font-mono text-[18px] font-semibold text-[var(--ink)] num">
                  {runHistory.length}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openTab('stats', 'overview')}
              className="flex h-[28px] w-full items-center justify-center gap-1.5 rounded-[6px] bg-[var(--active)] text-[12px] font-medium text-[var(--accent)] hover:brightness-110 cursor-pointer"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>打开完整学习仪表盘</span>
            </button>

            <div>
              <div className="px-1 pb-1 text-[11px] font-medium text-[var(--muted)]">
                今日待复习 / 进行中 ({reviewQueue.length})
              </div>
              <div className="space-y-0.5">
                {reviewQueue.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => openTab('problem', p.id)}
                    className="flex h-[26px] w-full items-center justify-between rounded-[6px] px-2 text-left text-[12px] text-[var(--ink-2)] hover:bg-[var(--hover)] cursor-pointer"
                  >
                    <span className="truncate">
                      <span className="mr-1 font-mono text-[11px] text-[var(--dim)]">#{p.code}</span>
                      {p.title}
                    </span>
                    <span className="shrink-0 text-[10.5px] text-[var(--warn)]">{p.status}</span>
                  </button>
                ))}
                {reviewQueue.length === 0 && (
                  <p className="px-2 py-2 text-[11.5px] text-[var(--dim)]">暂无待复习题目</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  )
})
