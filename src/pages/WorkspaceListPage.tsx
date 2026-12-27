import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Fuse from 'fuse.js'
import { ArrowRight, Code2, Plus, Star, Trash2 } from 'lucide-react'
import AppShell from '../components/AppShell'
import PageHeader from '../components/PageHeader'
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
  SegmentedControl,
  Select,
} from '../components/ui'
import { isModuleEnabled } from '../core/config'
import { selectActiveProblem, useStoreShallow } from '../lib/store'
import { useConfigStore } from '../stores/useConfigStore'
import type { Difficulty, ProblemEntry } from '../types/domain'

type Filter = 'all' | 'starred' | 'review'
type SortKey = 'difficulty' | 'id' | 'name' | 'runs'

const difficultyOrder: Record<Difficulty, number> = { 简单: 0, 中等: 1, 困难: 2 }

export default function WorkspaceListPage() {
  const { problems, activeProblem, addProblem, deleteProblem, toggleProblemStar, selectProblem } = useStoreShallow(
    (s) => ({
      problems: s.problems,
      activeProblem: selectActiveProblem(s),
      addProblem: s.addProblem,
      deleteProblem: s.deleteProblem,
      toggleProblemStar: s.toggleProblemStar,
      selectProblem: s.selectProblem,
    }),
  )
  const playgroundEnabled = useConfigStore((s) => isModuleEnabled(s.config, 'playground'))
  const navigate = useNavigate()

  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<SortKey>('id')
  const [creating, setCreating] = useState(false)
  const [draftTitle, setDraftTitle] = useState('')
  const [draftDifficulty, setDraftDifficulty] = useState<Difficulty>('中等')
  const [pendingDelete, setPendingDelete] = useState<ProblemEntry | null>(null)

  const fuse = useMemo(
    () => new Fuse(problems, { keys: ['title', 'id', 'tags', 'source'], threshold: 0.36 }),
    [problems],
  )

  const rows = useMemo(() => {
    const searched = query.trim() ? fuse.search(query.trim()).map((r) => r.item) : problems
    const filtered = searched.filter((p) => {
      if (filter === 'starred' && !p.starred) return false
      if (filter === 'review' && p.status !== '需复习' && p.status !== '错题') return false
      return true
    })

    return [...filtered].sort((a, b) => {
      if (sort === 'id') return Number(a.id) - Number(b.id)
      if (sort === 'name') return a.title.localeCompare(b.title, 'zh-Hans-CN')
      if (sort === 'runs') return b.runHistory.length - a.runHistory.length
      return difficultyOrder[a.difficulty] - difficultyOrder[b.difficulty]
    })
  }, [problems, fuse, query, filter, sort])

  const openProblem = (problem: ProblemEntry) => {
    selectProblem(problem.id)
    navigate(`/workspace/${problem.id}`)
  }

  const createProblem = () => {
    const created = addProblem({
      title: draftTitle.trim() || '未命名工作空间',
      difficulty: draftDifficulty,
      tags: [],
      statement: '',
      sampleInput: '',
      sampleOutput: '',
    })
    setCreating(false)
    setDraftTitle('')
    navigate(`/workspace/${created.id}`)
  }

  const hasFilter = query.trim().length > 0 || filter !== 'all'

  return (
    <AppShell>
      <PageHeader
        title="工作空间"
        description={`共 ${problems.length} 个题目工作区，可独立维护源码、用例与推演画板。`}
        actions={
          <>
            {playgroundEnabled && (
              <Button variant="ghost" size="sm" asChild>
                <Link to="/playground">演草室</Link>
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => navigate(`/workspace/${activeProblem.id}`)}>
              <span>继续 #{activeProblem.id}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
            <Button variant="primary" size="sm" onClick={() => setCreating(true)}>
              <Plus className="h-3.5 w-3.5" />
              <span>新建工作空间</span>
            </Button>
          </>
        }
      />

      {/* Filter Toolbar (uniform h-8 control row) */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={query}
            onValueChange={setQuery}
            placeholder="搜索题号、标题或标签…"
            className="w-60 sm:w-64"
          />
          <SegmentedControl
            aria-label="筛选工作空间"
            value={filter}
            onValueChange={(v) => setFilter(v as Filter)}
            items={[
              { value: 'all', label: '全部' },
              { value: 'starred', label: '已收藏' },
              { value: 'review', label: '待复习' },
            ]}
          />
        </div>

        <Select
          aria-label="排序方式"
          value={sort}
          onValueChange={(v) => setSort(v as SortKey)}
          items={[
            { value: 'id', label: '按题号' },
            { value: 'difficulty', label: '按难度' },
            { value: 'runs', label: '按运行次数' },
            { value: 'name', label: '按名称' },
          ]}
        />
      </div>

      {/* Flat hairline table directly on shell surface */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-[length:var(--text-sm)]">
          <thead>
            <tr className="border-b border-[var(--line)] text-[length:var(--text-xs)] font-medium text-[var(--muted)]">
              <th scope="col" className="w-20 py-2 pr-3 font-medium">编号</th>
              <th scope="col" className="py-2 pr-3 font-medium">题目</th>
              <th scope="col" className="w-20 py-2 pr-3 font-medium">难度</th>
              <th scope="col" className="w-24 py-2 pr-3 font-medium">状态</th>
              <th scope="col" className="w-24 py-2 pr-3 font-medium">用例</th>
              <th scope="col" className="w-28 py-2 pr-3 font-medium">最近编辑</th>
              <th scope="col" className="w-24 py-2 text-right font-medium">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]">
            {rows.map((p) => {
              const passed = p.cases.filter((c) => c.status === 'pass').length
              return (
                <tr
                  key={p.id}
                  className="group transition-colors duration-[var(--m-in)] hover:bg-[var(--surface-2)]/55"
                >
                  <td className="fc-row-pad pr-3 font-mono text-[length:var(--text-xs)] text-[var(--muted)] num">#{p.id}</td>
                  <td className="fc-row-pad pr-3">
                    <button
                      type="button"
                      onClick={() => openProblem(p)}
                      className="flex items-center gap-2 text-left font-medium text-[var(--ink)] transition-colors duration-[var(--m-in)] hover:text-[var(--accent-ink)] cursor-pointer"
                    >
                      <Code2 className="h-3.5 w-3.5 shrink-0 text-[var(--faint)]" />
                      <span>{p.title}</span>
                    </button>
                  </td>
                  <td className="fc-row-pad pr-3">
                    <Badge tone={p.difficulty === '简单' ? 'ok' : p.difficulty === '中等' ? 'warn' : 'bad'}>
                      {p.difficulty}
                    </Badge>
                  </td>
                  <td className="fc-row-pad pr-3 text-[length:var(--text-xs)] text-[var(--ink-2)]">{p.status}</td>
                  <td className="fc-row-pad pr-3 font-mono text-[length:var(--text-xs)] text-[var(--muted)] num">
                    {passed}/{p.cases.length}
                  </td>
                  <td className="fc-row-pad pr-3 text-[length:var(--text-xs)] text-[var(--faint)]">{p.updatedAt}</td>
                  <td className="fc-row-pad text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={p.starred ? `取消收藏 ${p.title}` : `收藏 ${p.title}`}
                        onClick={() => toggleProblemStar(p.id)}
                        className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--muted)] transition-colors duration-[var(--m-in)] hover:bg-[var(--surface-2)] cursor-pointer"
                      >
                        <Star className={`h-3.5 w-3.5 ${p.starred ? 'fill-[var(--warn)] text-[var(--warn)]' : ''}`} />
                      </button>
                      {problems.length > 1 && (
                        <button
                          type="button"
                          aria-label={`删除 ${p.title}`}
                          onClick={() => setPendingDelete(p)}
                          className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--faint)] transition-colors duration-[var(--m-in)] hover:bg-[var(--bad-soft)] hover:text-[var(--bad)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {rows.length === 0 && (
          <EmptyState
            title="没有匹配的工作空间"
            description="尝试更换关键词，或清空当前筛选条件。"
            action={
              hasFilter ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setQuery('')
                    setFilter('all')
                  }}
                >
                  清空筛选
                </Button>
              ) : undefined
            }
          />
        )}
      </div>

      {/* Create Dialog */}
      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>新建工作空间</DialogTitle>
            <DialogDescription>创建独立的源码目录、默认样例与推演画板。</DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="ws-new-title" className="block text-[length:var(--text-xs)] font-medium text-[var(--ink-2)]">
                题目名称
              </label>
              <Input
                id="ws-new-title"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="例如：Dijkstra 最短路"
                autoFocus
                onKeyDown={(e) => e.key === 'Enter' && createProblem()}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="ws-new-diff" className="block text-[length:var(--text-xs)] font-medium text-[var(--ink-2)]">
                难度
              </label>
              <Select
                id="ws-new-diff"
                aria-label="选择难度"
                value={draftDifficulty}
                onValueChange={(v) => setDraftDifficulty(v as Difficulty)}
                items={[
                  { value: '简单', label: '简单' },
                  { value: '中等', label: '中等' },
                  { value: '困难', label: '困难' },
                ]}
                className="w-full"
              />
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCreating(false)}>
              取消
            </Button>
            <Button variant="primary" onClick={createProblem}>
              创建并打开
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title="删除工作空间"
        description={`确定删除「${pendingDelete?.title ?? ''}」以及关联的源码、测试用例和画板？删除后无法恢复。`}
        onConfirm={() => {
          if (pendingDelete) deleteProblem(pendingDelete.id)
          setPendingDelete(null)
        }}
      />
    </AppShell>
  )
}
