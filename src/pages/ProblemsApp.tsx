import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Fuse from 'fuse.js'
import { Check, Code2, FolderPlus, PenTool, Pencil, Plus, Star, Trash2 } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import AppShell from '../components/AppShell'
import MarkdownView from '../components/MarkdownView'
import ModuleGuard from '../components/ModuleGuard'
import PageHeader from '../components/PageHeader'
import { AddSolutionDialog, EditProblemDialog, ImportProblemDialog } from '../components/problems/ProblemModals'
import {
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Input,
  SearchInput,
  Select,
  UnderlineTabBar,
} from '../components/ui'
import { isModuleEnabled } from '../core/config'
import { useStoreShallow } from '../lib/store'
import { cn } from '../lib/utils'
import { useConfigStore } from '../stores/useConfigStore'
import type { ProblemStatus, SolutionEntry } from '../types/domain'

type ViewTab = 'all' | 'lists' | 'batch'

const STATUS_OPTIONS: ProblemStatus[] = ['待做', '进行中', '已完成', '错题', '需复习']

export default function ProblemsApp({ initialTab }: { initialTab?: ViewTab }) {
  const { slug, name: listParam } = useParams()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const { canvasEnabled, notesEnabled } = useConfigStore(
    useShallow((s) => ({
      canvasEnabled: isModuleEnabled(s.config, 'tool-canvas'),
      notesEnabled: isModuleEnabled(s.config, 'notes'),
    })),
  )

  const {
    problems,
    notes,
    collections,
    activeProblemId,
    selectProblem,
    setActiveBoard,
    setShowCanvas,
    addProblem,
    updateProblem,
    deleteProblem,
    batchDeleteProblems,
    toggleProblemStar,
    updateProblemStatus,
    batchUpdateProblemStatus,
    addSolution,
    updateSolution,
    deleteSolution,
    addCollection,
    renameCollection,
    deleteCollection,
    toggleProblemInCollection,
  } = useStoreShallow((s) => ({
    problems: s.problems,
    notes: s.notes,
    collections: s.collections,
    activeProblemId: s.activeProblemId,
    selectProblem: s.selectProblem,
    setActiveBoard: s.setActiveBoard,
    setShowCanvas: s.setShowCanvas,
    addProblem: s.addProblem,
    updateProblem: s.updateProblem,
    deleteProblem: s.deleteProblem,
    batchDeleteProblems: s.batchDeleteProblems,
    toggleProblemStar: s.toggleProblemStar,
    updateProblemStatus: s.updateProblemStatus,
    batchUpdateProblemStatus: s.batchUpdateProblemStatus,
    addSolution: s.addSolution,
    updateSolution: s.updateSolution,
    deleteSolution: s.deleteSolution,
    addCollection: s.addCollection,
    renameCollection: s.renameCollection,
    deleteCollection: s.deleteCollection,
    toggleProblemInCollection: s.toggleProblemInCollection,
  }))

  const routeTab: ViewTab =
    initialTab ?? (pathname.startsWith('/lists') ? 'lists' : pathname.startsWith('/manage') ? 'batch' : 'all')

  const [viewTab, setViewTab] = useState<ViewTab>(routeTab)
  const [collectionFilter, setCollectionFilter] = useState(listParam ? decodeURIComponent(listParam) : '全部')
  const [statusFilter, setStatusFilter] = useState('全部')
  const [diffFilter, setDiffFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState(activeProblemId)
  const [solutionIdx, setSolutionIdx] = useState(0)

  const [pickedIds, setPickedIds] = useState<string[]>([])
  const [batchStatus, setBatchStatus] = useState<ProblemStatus>('已完成')
  const [confirmBatchDelete, setConfirmBatchDelete] = useState(false)
  const [confirmDeleteSelected, setConfirmDeleteSelected] = useState(false)

  // F6: Collection & Solution CRUD modals
  const [newColName, setNewColName] = useState('')
  const [addingCol, setAddingCol] = useState(false)
  const [renamingCol, setRenamingCol] = useState<string | null>(null)
  const [renameColDraft, setRenameColDraft] = useState('')
  const [pendingDeleteCol, setPendingDeleteCol] = useState<string | null>(null)

  const [importOpen, setImportOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [addingSol, setAddingSol] = useState(false)
  const [editingSol, setEditingSol] = useState<SolutionEntry | null>(null)
  const [pendingDeleteSol, setPendingDeleteSol] = useState<SolutionEntry | null>(null)

  useEffect(() => {
    setViewTab(routeTab)
  }, [routeTab])

  useEffect(() => {
    if (listParam) {
      setCollectionFilter(decodeURIComponent(listParam))
      setViewTab('all')
    }
  }, [listParam])

  useEffect(() => {
    if (slug) {
      const matched = problems.find((p) => p.slug === slug || p.id === slug)
      if (matched) setSelectedId(matched.id)
    }
  }, [slug, problems])

  useEffect(() => {
    if (searchParams.get('import') === '1') {
      setImportOpen(true)
      setSearchParams({}, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const fuse = useMemo(
    () =>
      new Fuse(problems, {
        keys: ['title', 'id', 'source', 'statement', 'tags'],
        threshold: 0.36,
      }),
    [problems],
  )

  const filtered = useMemo(() => {
    const base = query.trim() ? fuse.search(query.trim()).map((r) => r.item) : problems
    return base.filter((p) => {
      if (collectionFilter === '收藏夹' && !p.starred && !p.collections.includes('收藏夹')) return false
      if (collectionFilter !== '全部' && collectionFilter !== '收藏夹' && !p.collections.includes(collectionFilter)) {
        return false
      }
      if (statusFilter !== '全部' && p.status !== statusFilter) return false
      if (diffFilter !== 'all' && p.difficulty !== diffFilter) return false
      return true
    })
  }, [problems, fuse, collectionFilter, statusFilter, diffFilter, query])

  const selected = problems.find((p) => p.id === selectedId) ?? filtered[0] ?? problems[0]
  const safeSolutionIdx = Math.min(solutionIdx, Math.max(0, selected.solutions.length - 1))
  const currentSolution = selected.solutions[safeSolutionIdx]

  const linkedNotes = useMemo(
    () => (notesEnabled ? notes.filter((n) => n.problemId === selected.id) : []),
    [notes, notesEnabled, selected.id],
  )

  const hasFilter =
    collectionFilter !== '全部' || statusFilter !== '全部' || diffFilter !== 'all' || query.trim().length > 0

  const resetFilters = () => {
    setCollectionFilter('全部')
    setStatusFilter('全部')
    setDiffFilter('all')
    setQuery('')
  }

  return (
    <ModuleGuard moduleId="problems">
      <AppShell>
        <PageHeader
          title="题库"
          actions={
            <Button size="sm" variant="primary" onClick={() => setImportOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              <span>新建题目</span>
            </Button>
          }
          tabs={
            <UnderlineTabBar
              aria-label="题库视图"
              value={viewTab}
              onValueChange={(next) => {
                setViewTab(next)
                navigate(next === 'lists' ? '/lists' : next === 'batch' ? '/manage' : '/problems', { replace: true })
              }}
              items={[
                { value: 'all', label: '全部题目', count: problems.length },
                { value: 'lists', label: '题单', count: collections.length },
                { value: 'batch', label: '批量管理' },
              ]}
            />
          }
        />

        {/* Tab 1: Problem Index & Detail */}
        {viewTab === 'all' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <SearchInput
                  value={query}
                  onValueChange={setQuery}
                  placeholder="搜索题号、标题、题面或标签…"
                  className="w-60 sm:w-64"
                />
                <Select
                  aria-label="按题单筛选"
                  value={collectionFilter}
                  onValueChange={setCollectionFilter}
                  items={[
                    { value: '全部', label: '全部题单' },
                    ...collections.map((c) => ({ value: c, label: c })),
                  ]}
                />
                <Select
                  aria-label="按状态筛选"
                  value={statusFilter}
                  onValueChange={setStatusFilter}
                  items={[
                    { value: '全部', label: '全部状态' },
                    ...STATUS_OPTIONS.map((s) => ({ value: s, label: s })),
                  ]}
                />
                <Select
                  aria-label="按难度筛选"
                  value={diffFilter}
                  onValueChange={setDiffFilter}
                  items={[
                    { value: 'all', label: '全部难度' },
                    { value: '简单', label: '简单' },
                    { value: '中等', label: '中等' },
                    { value: '困难', label: '困难' },
                  ]}
                />
              </div>
              <span className="font-mono text-[length:var(--text-xs)] text-[var(--muted)] num">命中 {filtered.length} 题</span>
            </div>

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(310px,0.85fr)_minmax(0,1.25fr)]">
              <div className="min-w-0 overflow-hidden lg:border-r lg:border-[var(--line)] lg:pr-4">
                {filtered.length === 0 ? (
                  <EmptyState
                    title="没有匹配的题目"
                    description="尝试修改搜索词或清空筛选条件。"
                    action={
                      hasFilter ? (
                        <Button size="xs" variant="outline" onClick={resetFilters}>
                          清空筛选
                        </Button>
                      ) : undefined
                    }
                  />
                ) : (
                  <div className="space-y-0.5">
                    {filtered.map((p) => {
                      const active = p.id === selected.id
                      return (
                        <div
                          key={p.id}
                          className={cn(
                            'flex items-center justify-between gap-2 rounded-[var(--radius-md)] px-3 py-2 transition-colors duration-[var(--m-in)]',
                            active ? 'bg-[var(--surface-2)]' : 'hover:bg-[var(--surface-2)]/50',
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedId(p.id)
                              setSolutionIdx(0)
                            }}
                            className="min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[length:var(--text-xs)] text-[var(--muted)] num">#{p.id}</span>
                              <span className="truncate text-[length:var(--text-sm)] font-medium text-[var(--ink)]">{p.title}</span>
                            </div>
                            <div className="mt-0.5 truncate text-[length:var(--text-xs)] text-[var(--muted)]">
                              {p.source} · {p.status}
                              {p.tags.length > 0 ? ` · ${p.tags.slice(0, 2).join(' / ')}` : ''}
                            </div>
                          </button>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <Badge tone={p.difficulty === '简单' ? 'ok' : p.difficulty === '中等' ? 'warn' : 'bad'}>
                              {p.difficulty}
                            </Badge>
                            <button
                              type="button"
                              aria-label={p.starred ? `取消收藏 ${p.title}` : `收藏 ${p.title}`}
                              onClick={() => toggleProblemStar(p.id)}
                              className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--muted)] transition-colors duration-[var(--m-in)] hover:bg-[var(--surface-3)] hover:text-[var(--warn)] cursor-pointer"
                            >
                              <Star className={cn('h-3.5 w-3.5', p.starred && 'fill-[var(--warn)] text-[var(--warn)]')} />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Right Detail Panel */}
              <article className="min-w-0 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-[length:var(--text-xs)] text-[var(--muted)]">
                      <span className="font-mono num">#{selected.id}</span>
                      <span>·</span>
                      <span>{selected.source}</span>
                      <Badge tone={selected.difficulty === '简单' ? 'ok' : selected.difficulty === '中等' ? 'warn' : 'bad'}>
                        {selected.difficulty}
                      </Badge>
                    </div>
                    <h2 className="mt-2 text-[length:var(--text-lg)] font-semibold leading-7 tracking-[-0.02em] text-[var(--ink)]">
                      {selected.title}
                    </h2>
                    {selected.tags.length > 0 && (
                      <p className="mt-1 text-[length:var(--text-xs)] text-[var(--muted)]">{selected.tags.join(' · ')}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Select
                      aria-label="修改题目状态"
                      size="xs"
                      value={selected.status}
                      onValueChange={(v) => updateProblemStatus(selected.id, v as ProblemStatus)}
                      items={STATUS_OPTIONS.map((s) => ({ value: s, label: s }))}
                    />
                    <Button size="icon-sm" variant="ghost" aria-label="编辑题目" onClick={() => setEditing(true)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    {problems.length > 1 && (
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label="删除题目"
                        onClick={() => setConfirmDeleteSelected(true)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--muted)] hover:text-[var(--bad)]" />
                      </Button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      selectProblem(selected.id)
                      navigate(`/workspace/${selected.id}`)
                    }}
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    <span>在编码台打开</span>
                  </Button>
                  {canvasEnabled && selected.boards[0] && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        selectProblem(selected.id)
                        setActiveBoard(selected.id, selected.boards[0].id)
                        setShowCanvas(true)
                        navigate(`/workspace/${selected.id}`)
                      }}
                    >
                      <PenTool className="h-3.5 w-3.5" />
                      <span>打开画板</span>
                    </Button>
                  )}
                </div>

                {/* F6: Belonging Collections Toggle */}
                {collections.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-[length:var(--text-xs)] font-medium text-[var(--muted)]">所属题单</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {collections.map((col) => {
                        const active =
                          col === '收藏夹'
                            ? selected.starred || selected.collections.includes(col)
                            : selected.collections.includes(col)
                        return (
                          <button
                            key={col}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggleProblemInCollection(selected.id, col)}
                            className={cn(
                              'inline-flex h-7 items-center gap-1 rounded-[var(--radius-sm)] border px-2 text-[length:var(--text-xs)] transition-colors duration-[var(--m-in)] cursor-pointer',
                              active
                                ? 'border-transparent bg-[var(--accent-soft)] font-medium text-[var(--accent-ink)]'
                                : 'border-[var(--line)] bg-transparent text-[var(--muted)] hover:border-[var(--line-2)] hover:text-[var(--ink)]',
                            )}
                          >
                            {active && <Check className="h-3 w-3" />}
                            <span>{col}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <h3 className="text-[length:var(--text-xs)] font-medium text-[var(--muted)]">题面描述</h3>
                  <MarkdownView content={selected.statement} />
                  {selected.ioSpec && <p className="text-[length:var(--text-xs)] text-[var(--muted)]">{selected.ioSpec}</p>}
                </div>

                {selected.samples.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-[length:var(--text-xs)] font-medium text-[var(--muted)]">样例</h3>
                    <div className="space-y-2">
                      {selected.samples.map((s, i) => (
                        <div key={i} className="rounded-[var(--radius-md)] bg-[var(--bg)] px-3 py-2 font-mono text-[length:var(--text-xs)]">
                          <div>
                            <span className="text-[var(--muted)]">输入：</span>
                            {s.input}
                          </div>
                          <div className="mt-0.5">
                            <span className="text-[var(--muted)]">输出：</span>
                            {s.output}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* F6: Solutions with Edit & Delete */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[length:var(--text-xs)] font-medium text-[var(--muted)]">
                      解法存档（<span className="num">{selected.solutions.length}</span>）
                    </h3>
                    <div className="flex items-center gap-1">
                      {currentSolution && (
                        <>
                          <Button
                            size="xs"
                            variant="ghost"
                            aria-label="编辑当前解法"
                            onClick={() => {
                              setEditingSol(currentSolution)
                              setAddingSol(true)
                            }}
                          >
                            <Pencil className="h-3 w-3" />
                            <span>编辑</span>
                          </Button>
                          <Button
                            size="xs"
                            variant="ghost"
                            aria-label="删除当前解法"
                            onClick={() => setPendingDeleteSol(currentSolution)}
                          >
                            <Trash2 className="h-3 w-3 text-[var(--muted)]" />
                            <span>删除</span>
                          </Button>
                        </>
                      )}
                      <Button
                        size="xs"
                        variant="ghost"
                        onClick={() => {
                          setEditingSol(null)
                          setAddingSol(true)
                        }}
                      >
                        <Plus className="h-3 w-3" />
                        <span>记录解法</span>
                      </Button>
                    </div>
                  </div>
                  {selected.solutions.length > 0 ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-1.5">
                        {selected.solutions.map((sol, idx) => (
                          <button
                            key={sol.id}
                            type="button"
                            onClick={() => setSolutionIdx(idx)}
                            className={cn(
                              'rounded-[var(--radius-sm)] px-3 py-1 text-[length:var(--text-xs)] transition-colors duration-[var(--m-in)] cursor-pointer',
                              safeSolutionIdx === idx
                                ? 'bg-[var(--surface-2)] font-medium text-[var(--ink)]'
                                : 'text-[var(--muted)] hover:bg-[var(--surface-2)]/60 hover:text-[var(--ink)]',
                            )}
                          >
                            {sol.title} · {sol.time}
                          </button>
                        ))}
                      </div>
                      {currentSolution && (
                        <pre className="m-0 max-w-full overflow-x-auto rounded-[var(--radius-md)] bg-[var(--bg)] p-3 font-mono text-[length:var(--text-xs)] leading-5 text-[var(--ink-2)]">
                          {currentSolution.code}
                        </pre>
                      )}
                    </div>
                  ) : (
                    <p className="text-[length:var(--text-xs)] text-[var(--faint)]">暂无解法存档。</p>
                  )}
                </div>

                {linkedNotes.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-[length:var(--text-xs)] font-medium text-[var(--muted)]">关联笔记</h3>
                    <div className="divide-y divide-[var(--line)]">
                      {linkedNotes.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => navigate(`/notes/${n.id}`)}
                          className="flex w-full items-center justify-between py-2 text-left text-[length:var(--text-sm)] transition-colors duration-[var(--m-in)] hover:text-[var(--accent-ink)] cursor-pointer"
                        >
                          <span className="truncate font-medium">{n.title}</span>
                          <span className="shrink-0 text-[length:var(--text-xs)] text-[var(--muted)]">{n.category}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            </div>
          </div>
        )}

        {/* Tab 2: Collections / Lists (F6: rename & delete) */}
        {viewTab === 'lists' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[length:var(--text-sm)] text-[var(--muted)]">按主题或复盘阶段整理题单，点击即可筛选对应题目。</p>
              <Button size="sm" variant="outline" onClick={() => setAddingCol((v) => !v)}>
                <FolderPlus className="h-3.5 w-3.5" />
                <span>新建题单</span>
              </Button>
            </div>

            {addingCol && (
              <div className="flex max-w-sm gap-2">
                <Input
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  placeholder="题单名称（如：图论专项）"
                  aria-label="新题单名称"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newColName.trim()) {
                      addCollection(newColName)
                      setNewColName('')
                      setAddingCol(false)
                    }
                  }}
                />
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    addCollection(newColName)
                    setNewColName('')
                    setAddingCol(false)
                  }}
                >
                  创建
                </Button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {collections.map((col) => {
                const members = problems.filter((p) =>
                  col === '收藏夹' ? p.starred || p.collections.includes(col) : p.collections.includes(col),
                )
                const done = members.filter((p) => p.status === '已完成').length
                const pct = members.length ? Math.round((done / members.length) * 100) : 0
                return (
                  <div
                    key={col}
                    className="group flex flex-col justify-between rounded-[var(--radius-lg)] bg-[var(--bg)]/70 p-4 transition-colors duration-[var(--m-in)] hover:bg-[var(--surface-2)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCollectionFilter(col)
                          setViewTab('all')
                          navigate(`/lists/${encodeURIComponent(col)}`, { replace: true })
                        }}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="truncate text-[length:var(--text-base)] font-semibold text-[var(--ink)]">{col}</div>
                        <div className="mt-1 font-mono text-[length:var(--text-xs)] text-[var(--muted)] num">
                          已完成 {done}/{members.length} 题
                        </div>
                      </button>

                      {col !== '收藏夹' && (
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            aria-label={`重命名题单 ${col}`}
                            onClick={() => {
                              setRenamingCol(col)
                              setRenameColDraft(col)
                            }}
                            className="flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)] cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            aria-label={`删除题单 ${col}`}
                            onClick={() => setPendingDeleteCol(col)}
                            className="flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] text-[var(--muted)] hover:bg-[var(--bad-soft)] hover:text-[var(--bad)] cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
                      <div className="h-full bg-[var(--accent)] transition-[width] duration-300" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Tab 3: Batch Manage */}
        {viewTab === 'batch' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--bg)]/70 px-4 py-2">
              <div className="flex items-center gap-3">
                <span className="font-mono text-[length:var(--text-xs)] text-[var(--ink)] num">已勾选 {pickedIds.length} 题</span>
                <button
                  type="button"
                  onClick={() =>
                    setPickedIds(pickedIds.length === problems.length ? [] : problems.map((p) => p.id))
                  }
                  className="text-[length:var(--text-xs)] text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  {pickedIds.length === problems.length ? '取消全选' : '全选'}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <Select
                  aria-label="批量修改目标状态"
                  size="xs"
                  value={batchStatus}
                  onValueChange={(v) => setBatchStatus(v as ProblemStatus)}
                  items={STATUS_OPTIONS.map((s) => ({ value: s, label: s }))}
                />
                <Button
                  size="xs"
                  variant="primary"
                  disabled={!pickedIds.length}
                  onClick={() => {
                    batchUpdateProblemStatus(pickedIds, batchStatus)
                    setPickedIds([])
                  }}
                >
                  应用状态
                </Button>
                <Button
                  size="xs"
                  variant="danger"
                  disabled={!pickedIds.length || pickedIds.length >= problems.length}
                  onClick={() => setConfirmBatchDelete(true)}
                >
                  批量删除
                </Button>
              </div>
            </div>

            <div className="divide-y divide-[var(--line)]">
              {problems.map((p) => {
                const checked = pickedIds.includes(p.id)
                return (
                  <div
                    key={p.id}
                    className="fc-row-pad flex items-center justify-between gap-3 text-[length:var(--text-sm)] transition-colors duration-[var(--m-in)] hover:bg-[var(--surface-2)]/45"
                  >
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() =>
                        setPickedIds((prev) => (prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]))
                      }
                      className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                    >
                      <span
                        className={cn(
                          'flex h-4 w-4 shrink-0 items-center justify-center rounded-[var(--radius-xs)] border transition-colors duration-[var(--m-in)]',
                          checked
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]'
                            : 'border-[var(--line-2)]',
                        )}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                      <span className="font-mono text-[length:var(--text-xs)] text-[var(--muted)] num">#{p.id}</span>
                      <span className="truncate font-medium text-[var(--ink)]">{p.title}</span>
                    </button>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-[length:var(--text-xs)] text-[var(--muted)]">{p.status}</span>
                      <Badge tone={p.difficulty === '简单' ? 'ok' : p.difficulty === '中等' ? 'warn' : 'bad'}>
                        {p.difficulty}
                      </Badge>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        <ImportProblemDialog
          open={importOpen}
          onOpenChange={setImportOpen}
          onCreate={(entry) => {
            const created = addProblem(entry)
            setSelectedId(created.id)
          }}
        />

        <EditProblemDialog
          open={editing}
          onOpenChange={setEditing}
          problem={selected}
          onSave={(patch) => updateProblem(selected.id, patch)}
        />

        <AddSolutionDialog
          open={addingSol}
          onOpenChange={(open) => {
            setAddingSol(open)
            if (!open) setEditingSol(null)
          }}
          initialSolution={editingSol}
          onAdd={(title, time, space, code) => {
            if (editingSol) {
              updateSolution(selected.id, editingSol.id, { title, time, space, code })
            } else {
              addSolution(selected.id, title, time, space, code)
              setSolutionIdx(selected.solutions.length)
            }
          }}
        />

        {/* Rename Collection Dialog */}
        <Dialog open={Boolean(renamingCol)} onOpenChange={(open) => !open && setRenamingCol(null)}>
          <DialogContent size="sm">
            <DialogHeader>
              <DialogTitle>重命名题单</DialogTitle>
              <DialogDescription>将同步更新所有关联该题单的题目归属。</DialogDescription>
            </DialogHeader>
            <DialogBody>
              <Input
                value={renameColDraft}
                onChange={(e) => setRenameColDraft(e.target.value)}
                aria-label="题单新名称"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && renamingCol && renameColDraft.trim()) {
                    renameCollection(renamingCol, renameColDraft)
                    setRenamingCol(null)
                  }
                }}
              />
            </DialogBody>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setRenamingCol(null)}>
                取消
              </Button>
              <Button
                variant="primary"
                disabled={!renameColDraft.trim()}
                onClick={() => {
                  if (renamingCol) renameCollection(renamingCol, renameColDraft)
                  setRenamingCol(null)
                }}
              >
                保存
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <ConfirmDialog
          open={Boolean(pendingDeleteCol)}
          onOpenChange={(open) => !open && setPendingDeleteCol(null)}
          title="删除题单"
          description={`确定删除题单「${pendingDeleteCol ?? ''}」？题目本身不会被删除，仅移除该题单分类。`}
          onConfirm={() => {
            if (pendingDeleteCol) {
              deleteCollection(pendingDeleteCol)
              if (collectionFilter === pendingDeleteCol) setCollectionFilter('全部')
            }
            setPendingDeleteCol(null)
          }}
        />

        <ConfirmDialog
          open={Boolean(pendingDeleteSol)}
          onOpenChange={(open) => !open && setPendingDeleteSol(null)}
          title="删除解法存档"
          description={`确定删除解法「${pendingDeleteSol?.title ?? ''}」？此操作无法撤销。`}
          onConfirm={() => {
            if (pendingDeleteSol) {
              deleteSolution(selected.id, pendingDeleteSol.id)
              setSolutionIdx(0)
            }
            setPendingDeleteSol(null)
          }}
        />

        <ConfirmDialog
          open={confirmDeleteSelected}
          onOpenChange={setConfirmDeleteSelected}
          title="删除题目"
          description={`确定删除「#${selected.id} ${selected.title}」及其关联的源码和画板？删除后无法恢复。`}
          onConfirm={() => deleteProblem(selected.id)}
        />

        <ConfirmDialog
          open={confirmBatchDelete}
          onOpenChange={setConfirmBatchDelete}
          title="批量删除题目"
          description={`确定删除已勾选的 ${pickedIds.length} 道题目？系统至少会保留一道题目，此操作无法撤销。`}
          onConfirm={() => {
            batchDeleteProblems(pickedIds)
            setPickedIds([])
          }}
        />
      </AppShell>
    </ModuleGuard>
  )
}
