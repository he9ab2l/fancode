import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Fuse from 'fuse.js'
import { Code2, FolderPlus, MoreHorizontal, PenTool, Plus, Star } from 'lucide-react'
import AppShell from '../components/AppShell'
import MarkdownView from '../components/MarkdownView'
import ModuleGuard from '../components/ModuleGuard'
import PageHeader from '../components/PageHeader'
import {
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
  SearchInput,
  SegmentedControl,
  Select,
  Tabs,
  TabsList,
  TabsTrigger,
  useSlidingIndicator,
} from '../components/ui'
import type { Difficulty, ProblemStatus } from '../lib/data'
import { useStore } from '../lib/store'
import { cn } from '../lib/utils'

type ViewTab = 'all' | 'lists' | 'batch'
type ImportMode = 'manual' | 'smart' | 'markdown'

const statusOptions: ProblemStatus[] = ['待做', '进行中', '已完成', '错题', '需复习']
const topicWords = ['数组', '字符串', '链表', '树', '图', '哈希表', '双指针', '滑动窗口', '二分', '动态规划', '贪心', '排序', '堆', '栈', '队列']

function parseMarkdownProblem(md: string) {
  const lines = md.split('\n').map((l) => l.trim())
  const h1 = lines.find((l) => l.startsWith('#'))?.replace(/^#+\s*/, '') ?? ''
  const inLine = lines.find((l) => /输入[:：]/.test(l))?.replace(/^.*?输入[:：]\s*/, '') ?? ''
  const outLine = lines.find((l) => /输出[:：]/.test(l))?.replace(/^.*?输出[:：]\s*/, '') ?? ''
  const body = lines.filter((l) => l && !l.startsWith('#')).join('\n')
  return {
    title: h1 || lines[0] || 'Markdown 导入题',
    statement: body || md,
    sampleIn: inLine,
    sampleOut: outLine,
  }
}

export default function ProblemsApp({ initialTab }: { initialTab?: ViewTab }) {
  const { slug, name: listParam } = useParams()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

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
    toggleProblemStar,
    updateProblemStatus,
    addSolution,
    addCollection,
  } = useStore()

  // 视图直接由路由派生，路由切换后 tab 不会再卡在上一页
  const viewTab: ViewTab = pathname.startsWith('/lists')
    ? 'lists'
    : pathname.startsWith('/manage')
      ? 'batch'
      : (initialTab ?? 'all')
  const [collectionFilter, setCollectionFilter] = useState(listParam ? decodeURIComponent(listParam) : '全部')
  const [statusFilter, setStatusFilter] = useState('全部')
  const [diffFilter, setDiffFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState(activeProblemId)
  const [detailTab, setDetailTab] = useState<'statement' | 'solutions' | 'notes'>('statement')
  const [solutionIdx, setSolutionIdx] = useState(0)
  const [pendingDelete, setPendingDelete] = useState<{ ids: string[]; label: string } | null>(null)

  // Batch manage state
  const [pickedIds, setPickedIds] = useState<string[]>([])
  const [batchStatus, setBatchStatus] = useState<ProblemStatus>('已完成')

  // Collection create
  const [newColName, setNewColName] = useState('')
  const [addingCol, setAddingCol] = useState(false)

  // Inline edit dialog
  const [editing, setEditing] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editSource, setEditSource] = useState('')
  const [editStmt, setEditStmt] = useState('')
  const [editIo, setEditIo] = useState('')
  const [editIdea, setEditIdea] = useState('')

  // Add solution dialog
  const [addingSol, setAddingSol] = useState(false)
  const [solTitle, setSolTitle] = useState('')
  const [solTime, setSolTime] = useState('O(n)')
  const [solSpace, setSolSpace] = useState('O(n)')
  const [solCode, setSolCode] = useState('')

  // Import modal
  const [importOpen, setImportOpen] = useState(false)
  const [importMode, setImportMode] = useState<ImportMode>('manual')
  const [impTitle, setImpTitle] = useState('')
  const [impSource, setImpSource] = useState('自定义')
  const [impDiff, setImpDiff] = useState<Difficulty>('中等')
  const [impTags, setImpTags] = useState('数组, 哈希表')
  const [impStmt, setImpStmt] = useState('')
  const [impIn, setImpIn] = useState('')
  const [impOut, setImpOut] = useState('')
  const [impMd, setImpMd] = useState('# 合并区间\n给定若干区间，请合并所有重叠区间。\n输入：[[1,3],[2,6]]\n输出：[[1,6]]')
  const [impRaw, setImpRaw] = useState('')
  const [impError, setImpError] = useState('')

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

  const filtered = useMemo(() => {
    let base = problems.filter((p) => {
      if (collectionFilter === '收藏夹' && !p.starred && !p.collections.includes('收藏夹')) return false
      if (collectionFilter !== '全部' && collectionFilter !== '收藏夹' && !p.collections.includes(collectionFilter)) {
        return false
      }
      if (statusFilter !== '全部' && p.status !== statusFilter) return false
      if (diffFilter !== 'all' && p.difficulty !== diffFilter) return false
      return true
    })
    if (query.trim()) {
      const fuse = new Fuse(base, {
        keys: ['title', 'id', 'source', 'statement', 'tags'],
        threshold: 0.36,
      })
      base = fuse.search(query.trim()).map((r) => r.item)
    }
    return base
  }, [problems, collectionFilter, statusFilter, diffFilter, query])

  const selected = problems.find((p) => p.id === selectedId) ?? filtered[0] ?? problems[0]
  const linkedNotes = useMemo(() => notes.filter((n) => n.problemId === selected.id), [notes, selected.id])
  const { containerRef: listRef, style: listIndicatorStyle } = useSlidingIndicator('vertical', [
    selected.id,
    filtered.length,
    viewTab,
  ])
  const { containerRef: detailTabsRef, style: detailTabStyle } = useSlidingIndicator('horizontal', [
    detailTab,
    selected.id,
    viewTab,
  ])

  const openEdit = () => {
    setEditTitle(selected.title)
    setEditSource(selected.source)
    setEditStmt(selected.statement)
    setEditIo(selected.ioSpec)
    setEditIdea(selected.ideaNote)
    setEditing(true)
  }

  const saveEdit = () => {
    updateProblem(selected.id, {
      title: editTitle.trim() || selected.title,
      source: editSource.trim() || selected.source,
      statement: editStmt.trim() || selected.statement,
      ioSpec: editIo.trim() || selected.ioSpec,
      ideaNote: editIdea.trim(),
    })
    setEditing(false)
  }

  const handleImport = () => {
    const tags = impTags
      .split(/[,，\s]+/)
      .map((t) => t.trim())
      .filter(Boolean)

    if (importMode === 'smart') {
      const raw = impRaw.trim()
      if (!raw) {
        setImpError('请先粘贴题目文本')
        return
      }
      const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean)
      const title = lines[0]?.replace(/^#+\s*/, '').slice(0, 60) || '未命名题目'
      const sampleIn = raw.match(/(?:输入|输入样例|Sample Input)\s*[:：]?\s*([^\n]+)/i)?.[1] ?? ''
      const sampleOut = raw.match(/(?:输出|输出样例|Sample Output)\s*[:：]?\s*([^\n]+)/i)?.[1] ?? ''
      const detected = topicWords.filter((w) => raw.includes(w))
      const created = addProblem({
        title,
        difficulty: impDiff,
        tags: detected.length ? detected : tags,
        source: '智能拆解',
        statement: lines.slice(1).join('\n') || raw,
        sampleInput: sampleIn.trim(),
        sampleOutput: sampleOut.trim(),
      })
      setSelectedId(created.id)
      setImportOpen(false)
      setImpRaw('')
      setImpError('')
      return
    }

    if (importMode === 'markdown') {
      const parsed = parseMarkdownProblem(impMd)
      const created = addProblem({
        title: parsed.title,
        difficulty: impDiff,
        tags,
        source: 'Markdown 导入',
        statement: parsed.statement,
        sampleInput: parsed.sampleIn,
        sampleOutput: parsed.sampleOut,
      })
      setSelectedId(created.id)
      setImportOpen(false)
      setImpError('')
      return
    }

    if (!impTitle.trim()) {
      setImpError('请输入题目标题')
      return
    }
    const created = addProblem({
      title: impTitle.trim(),
      difficulty: impDiff,
      tags,
      source: impSource.trim() || '自定义',
      statement: impStmt.trim(),
      sampleInput: impIn.trim(),
      sampleOutput: impOut.trim(),
    })
    setSelectedId(created.id)
    setImportOpen(false)
    setImpTitle('')
    setImpStmt('')
    setImpError('')
  }

  return (
    <ModuleGuard moduleId="problems">
      <AppShell>
        <PageHeader
          title="题库"
          actions={
            <Button size="sm" variant="outline" onClick={() => { setImpError(''); setImportOpen(true) }}>
              <Plus className="h-3.5 w-3.5" />
              <span>导入题目</span>
            </Button>
          }
          tabs={
            <>
              {([
                ['all', '全部题目'],
                ['lists', `题单集合 (${collections.length})`],
                ['batch', '批量管理'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-current={viewTab === key ? 'page' : undefined}
                  onClick={() => navigate(key === 'lists' ? '/lists' : key === 'batch' ? '/manage' : '/problems')}
                  className={cn(
                    'relative px-3 py-2 text-[12.5px] font-medium transition-colors cursor-pointer',
                    viewTab === key ? 'text-[var(--ink)]' : 'text-[var(--muted)] hover:text-[var(--ink)]',
                  )}
                >
                  {label}
                </button>
              ))}
            </>
          }
        />

        {/* Tab 1: Calm Unified 2-Pane Split (Clean List + Tabbed Detail) */}
        {viewTab === 'all' && (
          <div className="grid min-h-[calc(100dvh-180px)] grid-cols-1 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] lg:grid-cols-[312px_minmax(0,1fr)]">
            <section
              aria-label="题目列表"
              className="flex min-w-0 flex-col border-b border-[var(--line)] lg:border-b-0 lg:border-r"
            >
              <div className="space-y-2 border-b border-[var(--line)] p-3">
                <SearchInput
                  value={query}
                  onValueChange={setQuery}
                  placeholder="搜索题号、标题、题面或标签…"
                  className="w-full"
                />
                <div className="grid grid-cols-3 gap-1.5">
                  <Select
                    aria-label="按题单筛选"
                    size="xs"
                    value={collectionFilter}
                    onValueChange={setCollectionFilter}
                    items={[
                      { value: '全部', label: '全部题单' },
                      ...collections.map((c) => ({ value: c, label: c })),
                    ]}
                  />
                  <Select
                    aria-label="按状态筛选"
                    size="xs"
                    value={statusFilter}
                    onValueChange={setStatusFilter}
                    items={[
                      { value: '全部', label: '全部状态' },
                      ...statusOptions.map((s) => ({ value: s, label: s })),
                    ]}
                  />
                  <Select
                    aria-label="按难度筛选"
                    size="xs"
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
              </div>

              <div className="max-h-[calc(100dvh-290px)] min-h-[260px] flex-1 overflow-y-auto overscroll-contain p-2">
                <div ref={listRef as React.RefObject<HTMLDivElement>} className="relative space-y-0.5">
                  <span
                    aria-hidden="true"
                    style={listIndicatorStyle}
                    className="pointer-events-none absolute inset-x-0 top-0 rounded-[var(--radius-md)] bg-[var(--surface-2)]"
                  />
                  {filtered.map((p) => {
                    const active = p.id === selected.id
                    return (
                      <div
                        key={p.id}
                        aria-current={active ? 'true' : undefined}
                        className="group relative z-10 flex items-center justify-between gap-2 rounded-[var(--radius-md)] px-2.5 py-2 transition-colors hover:bg-[var(--surface-2)]/50"
                      >
                        <button
                          type="button"
                          aria-label={`打开题目 ${p.title}`}
                          onClick={() => {
                            setSelectedId(p.id)
                            setSolutionIdx(0)
                          }}
                          className="absolute inset-0 cursor-pointer rounded-[var(--radius-md)]"
                        />
                        <div className="pointer-events-none relative flex min-w-0 flex-1 items-center gap-2">
                          <span
                            title={p.status}
                            className={cn(
                              'h-1.5 w-1.5 shrink-0 rounded-full',
                              p.status === '已完成'
                                ? 'bg-[var(--ok)]'
                                : p.status === '进行中'
                                  ? 'bg-[var(--info)]'
                                  : p.status === '需复习' || p.status === '错题'
                                    ? 'bg-[var(--warn)]'
                                    : 'bg-[var(--line-2)]',
                            )}
                          />
                          <span className="shrink-0 font-mono text-[11px] text-[var(--faint)] num">{p.id}</span>
                          <span className={cn('truncate text-[13px]', active ? 'font-medium text-[var(--ink)]' : 'text-[var(--ink-2)]')}>
                            {p.title}
                          </span>
                        </div>
                        <div className="pointer-events-none relative z-10 flex shrink-0 items-center gap-1.5">
                          <span
                            className={cn(
                              'text-[11px]',
                              p.difficulty === '简单' && 'text-[var(--ok)]',
                              p.difficulty === '中等' && 'text-[var(--warn)]',
                              p.difficulty === '困难' && 'text-[var(--bad)]',
                            )}
                          >
                            {p.difficulty}
                          </span>
                          <button
                            type="button"
                            aria-label={p.starred ? `取消收藏 ${p.title}` : `收藏 ${p.title}`}
                            onClick={(e) => {
                              e.stopPropagation()
                              toggleProblemStar(p.id)
                            }}
                            className={cn(
                              'pointer-events-auto fc-press -m-0.5 rounded p-0.5 cursor-pointer transition-opacity',
                              p.starred
                                ? 'text-[var(--warn)] opacity-100'
                                : 'text-[var(--faint)] opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-[var(--warn)]',
                            )}
                          >
                            <Star className={cn('h-3.5 w-3.5', p.starred && 'fill-[var(--warn)]')} />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                  {filtered.length === 0 && (
                    <div className="px-3 py-12 text-center text-[12.5px] text-[var(--muted)]">
                      没有匹配的题目
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Right Clean Tabbed Detail Pane */}
            <section aria-label="题目详情" className="flex min-w-0 flex-col">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--line)] px-6 py-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--muted)]">
                    <span className="font-mono num">{selected.id}</span>
                    <span className="text-[var(--line-2)]">·</span>
                    <span>{selected.source}</span>
                    <span className="text-[var(--line-2)]">·</span>
                    <span
                      className={cn(
                        'font-medium',
                        selected.difficulty === '简单' && 'text-[var(--ok)]',
                        selected.difficulty === '中等' && 'text-[var(--warn)]',
                        selected.difficulty === '困难' && 'text-[var(--bad)]',
                      )}
                    >
                      {selected.difficulty}
                    </span>
                  </div>
                  <h2 className="mt-1 truncate text-[19px] font-semibold tracking-[-0.02em] text-[var(--ink)]">
                    {selected.title}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Select
                    aria-label="修改题目状态"
                    size="xs"
                    value={selected.status}
                    onValueChange={(v) => updateProblemStatus(selected.id, v as ProblemStatus)}
                    items={statusOptions.map((s) => ({ value: s, label: s }))}
                  />
                  {selected.boards[0] && (
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label="打开画板"
                      title="打开画板"
                      onClick={() => {
                        selectProblem(selected.id)
                        setActiveBoard(selected.id, selected.boards[0].id)
                        setShowCanvas(true)
                        navigate(`/workspace/${selected.id}`)
                      }}
                    >
                      <PenTool className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="icon-sm" variant="ghost" aria-label="更多题目操作" title="更多操作">
                        <MoreHorizontal className="h-3.5 w-3.5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={openEdit}>编辑题目</DropdownMenuItem>
                      {problems.length > 1 && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            destructive
                            onSelect={() =>
                              setPendingDelete({
                                ids: [selected.id],
                                label: `${selected.id}. ${selected.title}`,
                              })
                            }
                          >
                            删除题目
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      selectProblem(selected.id)
                      navigate(`/workspace/${selected.id}`)
                    }}
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    <span>开始编码</span>
                  </Button>
                </div>
              </div>

              {/* Clean Horizontal Sliding Sub-Tabs */}
              <div
                ref={detailTabsRef as React.RefObject<HTMLDivElement>}
                className="relative flex h-10 shrink-0 items-center gap-5 border-b border-[var(--line)] px-6 text-[12.5px]"
              >
                {([
                  ['statement', '题面'],
                  ['solutions', `解法 (${selected.solutions.length})`],
                  ['notes', `关联笔记 (${linkedNotes.length})`],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    data-active={detailTab === key ? 'true' : undefined}
                    onClick={() => setDetailTab(key)}
                    className={cn(
                      'relative flex h-full items-center font-medium transition-colors cursor-pointer',
                      detailTab === key ? 'text-[var(--ink)]' : 'text-[var(--muted)] hover:text-[var(--ink)]',
                    )}
                  >
                    {label}
                  </button>
                ))}
                <span
                  aria-hidden="true"
                  style={detailTabStyle}
                  className="pointer-events-none absolute bottom-0 left-0 h-[2px] rounded-full bg-[var(--ink)]"
                />
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
                {detailTab === 'statement' && (
                  <div className="max-w-[740px] space-y-5">
                    {selected.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {selected.tags.map((t) => (
                          <span
                            key={t}
                            className="rounded-[var(--radius-sm)] bg-[var(--surface-2)] px-2 py-0.5 text-[11.5px] text-[var(--muted)]"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}

                    <MarkdownView content={selected.statement} className="leading-[1.75]" />

                    {selected.ioSpec && (
                      <p className="border-l-2 border-[var(--line-2)] pl-3 text-[12.5px] leading-relaxed text-[var(--muted)]">
                        {selected.ioSpec}
                      </p>
                    )}

                    {selected.samples.length > 0 && (
                      <div className="grid gap-3 pt-1 sm:grid-cols-2">
                        {selected.samples.map((s, i) => (
                          <div
                            key={i}
                            className="space-y-1 rounded-[var(--radius-md)] bg-[var(--bg)] px-3.5 py-2.5 font-mono text-[12px] leading-relaxed"
                          >
                            <div className="text-[10.5px] text-[var(--faint)]">样例 {i + 1}</div>
                            <div className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-2">
                              <span className="text-[var(--faint)]">输入</span>
                              <span className="break-words text-[var(--ink)]">{s.input}</span>
                            </div>
                            <div className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-2">
                              <span className="text-[var(--faint)]">输出</span>
                              <span className="break-words text-[var(--ink)]">{s.output}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {detailTab === 'solutions' && (
                  <div className="max-w-[780px] space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {selected.solutions.length > 0 ? (
                        <SegmentedControl
                          aria-label="切换解法"
                          value={String(solutionIdx)}
                          onValueChange={(v) => setSolutionIdx(Number(v))}
                          items={selected.solutions.map((sol, idx) => ({
                            value: String(idx),
                            label: `${sol.title} · ${sol.time}`,
                          }))}
                        />
                      ) : (
                        <span className="text-[12.5px] text-[var(--muted)]">暂无解法存档</span>
                      )}
                      <Button size="xs" variant="outline" onClick={() => setAddingSol(true)}>
                        <Plus className="h-3 w-3" />
                        <span>记入解法</span>
                      </Button>
                    </div>
                    {selected.solutions[solutionIdx] && (
                      <pre className="max-w-full overflow-x-auto rounded-[var(--radius-md)] bg-[var(--bg)] p-4 font-mono text-[12.5px] leading-6 text-[var(--ink-2)]">
                        {selected.solutions[solutionIdx].code}
                      </pre>
                    )}
                  </div>
                )}

                {detailTab === 'notes' && (
                  <div className="max-w-[680px]">
                    {linkedNotes.length === 0 ? (
                      <p className="py-6 text-[13px] text-[var(--muted)]">暂无关联笔记</p>
                    ) : (
                      <div className="divide-y divide-[var(--line)]">
                        {linkedNotes.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => navigate(`/notes/${n.id}`)}
                            className="fc-press flex w-full items-center justify-between gap-3 py-3 text-left text-[13px] hover:text-[var(--accent-ink)] cursor-pointer"
                          >
                            <span className="truncate font-medium text-[var(--ink)]">{n.title}</span>
                            <span className="shrink-0 text-[12px] text-[var(--faint)]">{n.category}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {/* Tab 2: Collections / Lists */}
        {viewTab === 'lists' && (
          <div className="space-y-4">
            <div className="flex items-center justify-end">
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
                  autoFocus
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

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {collections.map((col) => {
                const members = problems.filter((p) =>
                  col === '收藏夹' ? p.starred || p.collections.includes(col) : p.collections.includes(col),
                )
                const done = members.filter((p) => p.status === '已完成').length
                const pct = members.length ? Math.round((done / members.length) * 100) : 0
                return (
                  <button
                    key={col}
                    type="button"
                    onClick={() => {
                      setCollectionFilter(col)
                      navigate('/problems')
                    }}
                    className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-4 text-left transition-colors hover:border-[var(--line-2)] cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[var(--ink)]">{col}</span>
                      <span className="font-mono text-[12px] text-[var(--muted)] num">{done}/{members.length}</span>
                    </div>
                    <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                      <div className="h-full bg-[var(--accent)]" style={{ width: `${pct}%` }} />
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Tab 3: Batch Manage */}
        {viewTab === 'batch' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] px-4 py-2.5">
              <span className="font-mono text-[12.5px] text-[var(--ink)] num">已勾选 {pickedIds.length} 题</span>
              <div className="flex items-center gap-2">
                <Select
                  aria-label="批量修改目标状态"
                  size="xs"
                  value={batchStatus}
                  onValueChange={(v) => setBatchStatus(v as ProblemStatus)}
                  items={statusOptions.map((s) => ({ value: s, label: s }))}
                />
                <Button
                  size="xs"
                  variant="primary"
                  disabled={!pickedIds.length}
                  onClick={() => {
                    pickedIds.forEach((id) => updateProblem(id, { status: batchStatus }))
                    setPickedIds([])
                  }}
                >
                  应用状态
                </Button>
                <Button
                  size="xs"
                  variant="danger"
                  disabled={!pickedIds.length || pickedIds.length >= problems.length}
                  onClick={() => setPendingDelete({ ids: [...pickedIds], label: `已选 ${pickedIds.length} 道题目` })}
                >
                  批量删除
                </Button>
              </div>
            </div>

            <div className="divide-y divide-[var(--line)] rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)]">
              {problems.map((p) => {
                const checked = pickedIds.includes(p.id)
                return (
                  <label
                    key={p.id}
                    className="flex cursor-pointer items-center justify-between px-4 py-2.5 text-[13px] hover:bg-[var(--surface-2)]/50"
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setPickedIds((prev) =>
                            e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id),
                          )
                        }
                        className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--accent)]"
                      />
                      <span className="font-mono text-[12px] text-[var(--muted)] num">{p.id}.</span>
                      <span className="font-medium text-[var(--ink)]">{p.title}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone="outline">{p.status}</Badge>
                      <Badge tone={p.difficulty === '简单' ? 'ok' : p.difficulty === '中等' ? 'warn' : 'bad'}>
                        {p.difficulty}
                      </Badge>
                    </div>
                  </label>
                )
              })}
            </div>
          </div>
        )}

        {/* Import Modal */}
        <Dialog open={importOpen} onOpenChange={setImportOpen}>
          <DialogContent size="md">
            <DialogHeader>
              <DialogTitle>导入 / 新建题目</DialogTitle>
            </DialogHeader>
            <DialogBody className="space-y-3">
              <Tabs value={importMode} onValueChange={(v) => { setImportMode(v as ImportMode); setImpError('') }}>
                <TabsList className="w-full">
                  <TabsTrigger value="manual">手动录入</TabsTrigger>
                  <TabsTrigger value="markdown">Markdown 导入</TabsTrigger>
                  <TabsTrigger value="smart">文本拆解</TabsTrigger>
                </TabsList>
              </Tabs>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[12px] text-[var(--muted)]">难度</label>
                  <Select
                    aria-label="导入难度"
                    value={impDiff}
                    onValueChange={(v) => setImpDiff(v as Difficulty)}
                    items={[
                      { value: '简单', label: '简单' },
                      { value: '中等', label: '中等' },
                      { value: '困难', label: '困难' },
                    ]}
                    className="w-full"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] text-[var(--muted)]">标签（逗号分隔）</label>
                  <Input value={impTags} onChange={(e) => setImpTags(e.target.value)} />
                </div>
              </div>

              {importMode === 'manual' && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <Input value={impTitle} onChange={(e) => setImpTitle(e.target.value)} placeholder="题目标题" />
                    <Input value={impSource} onChange={(e) => setImpSource(e.target.value)} placeholder="来源（如 LeetCode / NOIP）" />
                  </div>
                  <textarea
                    rows={3}
                    value={impStmt}
                    onChange={(e) => setImpStmt(e.target.value)}
                    placeholder="题面描述（支持 Markdown 与 LaTeX）"
                    className="w-full rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[13px]"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <Input value={impIn} onChange={(e) => setImpIn(e.target.value)} placeholder="样例输入" />
                    <Input value={impOut} onChange={(e) => setImpOut(e.target.value)} placeholder="样例输出" />
                  </div>
                </div>
              )}

              {importMode === 'markdown' && (
                <textarea
                  rows={6}
                  value={impMd}
                  onChange={(e) => setImpMd(e.target.value)}
                  className="w-full rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg)] p-2.5 font-mono text-[12px]"
                />
              )}

              {importMode === 'smart' && (
                <textarea
                  rows={6}
                  value={impRaw}
                  onChange={(e) => setImpRaw(e.target.value)}
                  placeholder="粘贴题目网页文本，自动提取标题、输入/输出样例与关键词标签…"
                  className="w-full rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[13px]"
                />
              )}

              {impError && <p className="text-[12px] text-[var(--bad)]">{impError}</p>}
            </DialogBody>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setImportOpen(false)}>取消</Button>
              <Button variant="primary" onClick={handleImport}>导入题库</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Problem Dialog */}
        <Dialog open={editing} onOpenChange={setEditing}>
          <DialogContent size="md">
            <DialogHeader>
              <DialogTitle>编辑题目 #{selected.id}</DialogTitle>
            </DialogHeader>
            <DialogBody className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} placeholder="标题" />
                <Input value={editSource} onChange={(e) => setEditSource(e.target.value)} placeholder="来源" />
              </div>
              <textarea
                rows={4}
                value={editStmt}
                onChange={(e) => setEditStmt(e.target.value)}
                className="w-full rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[13px]"
              />
              <Input value={editIo} onChange={(e) => setEditIo(e.target.value)} placeholder="输入输出说明" />
              <Input value={editIdea} onChange={(e) => setEditIdea(e.target.value)} placeholder="解题思路备忘" />
            </DialogBody>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setEditing(false)}>取消</Button>
              <Button variant="primary" onClick={saveEdit}>保存修改</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Add Solution Dialog */}
        <Dialog open={addingSol} onOpenChange={setAddingSol}>
          <DialogContent size="md">
            <DialogHeader>
              <DialogTitle>添加新解法</DialogTitle>
            </DialogHeader>
            <DialogBody className="space-y-2.5">
              <div className="grid grid-cols-3 gap-2">
                <Input value={solTitle} onChange={(e) => setSolTitle(e.target.value)} placeholder="解法名称" />
                <Input value={solTime} onChange={(e) => setSolTime(e.target.value)} placeholder="时间 O(n)" />
                <Input value={solSpace} onChange={(e) => setSolSpace(e.target.value)} placeholder="空间 O(1)" />
              </div>
              <textarea
                rows={6}
                value={solCode}
                onChange={(e) => setSolCode(e.target.value)}
                placeholder="粘贴解法源码…"
                className="w-full rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg)] p-2.5 font-mono text-[12px]"
              />
            </DialogBody>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setAddingSol(false)}>取消</Button>
              <Button
                variant="primary"
                onClick={() => {
                  if (!solCode.trim()) return
                  addSolution(selected.id, solTitle || '自定义解法', solTime, solSpace, solCode)
                  setAddingSol(false)
                  setSolTitle('')
                  setSolCode('')
                }}
              >
                保存解法
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <ConfirmDialog
          open={pendingDelete !== null}
          onOpenChange={(open) => !open && setPendingDelete(null)}
          title={pendingDelete && pendingDelete.ids.length > 1 ? `删除 ${pendingDelete.ids.length} 道题目？` : '删除这道题目？'}
          description={`${pendingDelete?.label ?? ''} 的题干、用例、解法与画板会一并删除，且无法恢复。`}
          onConfirm={() => {
            if (!pendingDelete) return
            pendingDelete.ids.forEach((id) => deleteProblem(id))
            setPickedIds([])
            setPendingDelete(null)
          }}
        />
      </AppShell>
    </ModuleGuard>
  )
}
