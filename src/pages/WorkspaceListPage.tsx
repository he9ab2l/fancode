import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Fuse from 'fuse.js'
import { ArrowRight, Code2, Plus, Star, Trash2 } from 'lucide-react'
import AppShell from '../components/AppShell'
import PageHeader from '../components/PageHeader'
import {
  Badge,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  SearchInput,
  SegmentedControl,
  Select,
} from '../components/ui'
import { isModuleEnabled } from '../core/config'
import type { Difficulty, ProblemEntry } from '../lib/data'
import { useStore } from '../lib/store'
import { useConfigStore } from '../stores/useConfigStore'

type Filter = 'all' | 'starred' | 'review'
type SortKey = 'difficulty' | 'id' | 'name' | 'runs'

const difficultyOrder: Record<Difficulty, number> = { 简单: 0, 中等: 1, 困难: 2 }

export default function WorkspaceListPage() {
  const { problems, activeProblem, addProblem, deleteProblem, toggleProblemStar, selectProblem } = useStore()
  const config = useConfigStore((s) => s.config)
  const navigate = useNavigate()

  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<SortKey>('id')
  const [creating, setCreating] = useState(false)
  const [draftTitle, setDraftTitle] = useState('')
  const [draftDifficulty, setDraftDifficulty] = useState<Difficulty>('中等')
  const [pendingDelete, setPendingDelete] = useState<ProblemEntry | null>(null)

  const rows = useMemo(() => {
    let base = problems.filter((p) => {
      if (filter === 'starred' && !p.starred) return false
      if (filter === 'review' && p.status !== '需复习' && p.status !== '错题') return false
      return true
    })

    if (query.trim()) {
      const fuse = new Fuse(base, { keys: ['title', 'id', 'tags', 'source'], threshold: 0.38 })
      base = fuse.search(query.trim()).map((r) => r.item)
    }

    return [...base].sort((a, b) => {
      if (sort === 'id') return Number(a.id) - Number(b.id)
      if (sort === 'name') return a.title.localeCompare(b.title, 'zh-Hans-CN')
      if (sort === 'runs') return b.runHistory.length - a.runHistory.length
      return difficultyOrder[a.difficulty] - difficultyOrder[b.difficulty]
    })
  }, [problems, query, filter, sort])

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
    selectProblem(created.id)
    navigate(`/workspace/${created.id}`)
  }

  return (
    <AppShell>
      <PageHeader
        title="工作空间"
        actions={
          <>
            {isModuleEnabled(config, 'playground') && (
              <Button variant="outline" size="sm" asChild>
                <Link to="/playground">自由演草室</Link>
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

      {/* Compact Filter Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={query}
            onValueChange={setQuery}
            placeholder="搜索题号、标题或标签…"
            className="w-64"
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

      {/* Linear-style Hairline Table */}
      <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)]">
        <table className="w-full border-collapse text-left text-[13px]">
          <caption className="sr-only">全部工作空间：编号、名称、难度、状态、通过用例与最近编辑时间</caption>
          <thead>
            <tr className="border-b border-[var(--line)] text-[11.5px] font-medium text-[var(--muted)]">
              <th scope="col" className="px-3.5 py-2.5 w-20">编号</th>
              <th scope="col" className="px-3.5 py-2.5">工作空间</th>
              <th scope="col" className="px-3.5 py-2.5 w-20">难度</th>
              <th scope="col" className="px-3.5 py-2.5 w-24">状态</th>
              <th scope="col" className="px-3.5 py-2.5 w-24">用例</th>
              <th scope="col" className="px-3.5 py-2.5 w-28">最近编辑</th>
              <th scope="col" className="px-3.5 py-2.5 w-28 text-right">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]">
            {rows.map((p) => {
              const passed = p.cases.filter((c) => c.status === 'pass').length
              return (
                <tr
                  key={p.id}
                  className="group transition-colors hover:bg-[var(--surface-2)]/60"
                >
                  <td className="px-3.5 py-2.5 font-mono text-[12px] text-[var(--muted)] num">#{p.id}</td>
                  <td className="px-3.5 py-2.5">
                    <button
                      type="button"
                      onClick={() => openProblem(p)}
                      className="flex items-center gap-2 font-medium text-[var(--ink)] hover:text-[var(--accent-ink)] cursor-pointer text-left"
                    >
                      <Code2 className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                      <span>{p.title}</span>
                    </button>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <Badge tone={p.difficulty === '简单' ? 'ok' : p.difficulty === '中等' ? 'warn' : 'bad'}>
                      {p.difficulty}
                    </Badge>
                  </td>
                  <td className="px-3.5 py-2.5 text-[12px] text-[var(--ink-2)]">{p.status}</td>
                  <td className="px-3.5 py-2.5 font-mono text-[12px] text-[var(--muted)] num">
                    {passed}/{p.cases.length}
                  </td>
                  <td className="px-3.5 py-2.5 text-[12px] text-[var(--faint)]">{p.updatedAt}</td>
                  <td className="px-3.5 py-2.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={p.starred ? `取消收藏 ${p.title}` : `收藏 ${p.title}`}
                        onClick={() => toggleProblemStar(p.id)}
                        className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--muted)] hover:bg-[var(--surface-2)] cursor-pointer"
                      >
                        <Star className={`h-3.5 w-3.5 ${p.starred ? 'fill-[var(--warn)] text-[var(--warn)]' : ''}`} />
                      </button>
                      {problems.length > 1 && (
                        <button
                          type="button"
                          aria-label={`删除 ${p.title}`}
                          onClick={() => setPendingDelete(p)}
                          className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--faint)] hover:bg-[var(--bad-soft)] hover:text-[var(--bad)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="py-10 text-center text-[13px] text-[var(--muted)]">
                  没有匹配的工作空间
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Create Dialog */}
      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>新建工作空间</DialogTitle>
          </DialogHeader>
          <DialogBody className="space-y-3">
            <div className="space-y-1">
              <label className="text-[12px] text-[var(--muted)]">题目 / 练习名称</label>
              <Input
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="例如：Dijkstra 最短路练习"
                autoFocus
                onKeyDown={(e) => e.key === 'Enter' && createProblem()}
              />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] text-[var(--muted)]">难度标签</label>
              <Select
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

      {/* Delete Confirm Dialog */}
      <Dialog open={Boolean(pendingDelete)} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>确认删除工作空间</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <p className="text-[13px] text-[var(--ink-2)]">
              确定删除「{pendingDelete?.title}」及其关联的源码和画板数据吗？此操作无法撤销。
            </p>
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPendingDelete(null)}>
              取消
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (pendingDelete) deleteProblem(pendingDelete.id)
                setPendingDelete(null)
              }}
            >
              确认删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  )
}
