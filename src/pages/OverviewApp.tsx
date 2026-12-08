import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Check, PenTool, Play, Plus, Trash2 } from 'lucide-react'
import AppShell from '../components/AppShell'
import ModuleGuard from '../components/ModuleGuard'
import PageHeader from '../components/PageHeader'
import { Badge, Button, ConfirmDialog, Input, SegmentedControl, Select } from '../components/ui'
import { isModuleEnabled } from '../core/config'
import type { StudyTask } from '../lib/data'
import { useStore } from '../lib/store'
import { cn } from '../lib/utils'
import { useConfigStore } from '../stores/useConfigStore'

export default function OverviewApp() {
  const navigate = useNavigate()
  const config = useConfigStore((s) => s.config)
  const {
    problems,
    notes,
    activeProblem,
    activeBoard,
    recentIds,
    tasks,
    selectProblem,
    setShowCanvas,
    addTask,
    toggleTask,
    deleteTask,
  } = useStore()

  const [taskTitle, setTaskTitle] = useState('')
  const [taskKind, setTaskKind] = useState<StudyTask['kind']>('计划')
  const [taskFilter, setTaskFilter] = useState<'all' | StudyTask['kind']>('all')
  const [pendingTask, setPendingTask] = useState<StudyTask | null>(null)

  const canvasEnabled = isModuleEnabled(config, 'tool-canvas')
  const passedCount = activeProblem.cases.filter((c) => c.status === 'pass').length
  const doneCount = problems.filter((p) => p.status === '已完成').length
  const reviewList = problems.filter((p) => p.status === '需复习' || p.status === '错题' || p.nextReview)
  const totalRuns = problems.reduce((sum, p) => sum + p.runHistory.length + p.attempts, 0)
  const allRuns = problems.flatMap((p) => p.runHistory)
  const verifiedRuns = allRuns.filter((r) => r.status !== 'skipped')
  const passRate =
    verifiedRuns.length > 0
      ? Math.round((verifiedRuns.filter((r) => r.status === 'pass').length / verifiedRuns.length) * 100)
      : null

  const recentProblems = recentIds
    .map((id) => problems.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .slice(0, 5)

  const visibleTasks = tasks.filter((t) => taskFilter === 'all' || t.kind === taskFilter)
  const openTaskCount = tasks.filter((t) => !t.done).length

  const submitTask = (e: React.FormEvent) => {
    e.preventDefault()
    if (!taskTitle.trim()) return
    addTask(taskTitle, taskKind, '今天')
    setTaskTitle('')
  }

  return (
    <ModuleGuard moduleId="overview">
      <AppShell>
        <PageHeader
          title="概览"
          actions={
            <Button variant="outline" size="sm" asChild>
              <Link to="/problems">题库</Link>
            </Button>
          }
        />

        {/* Compact Resume Bar — zero empty void, zero decorative code preview */}
        <section
          aria-labelledby="ov-resume-title"
          className="flex flex-wrap items-center justify-between gap-4 border-y border-[var(--line)] py-4"
        >
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--muted)]">
              <span className="font-mono text-[var(--accent-ink)] num">{activeProblem.id}</span>
              <span>{activeProblem.standard}</span>
              <span className="text-[var(--line-2)]">·</span>
              <span className="font-mono text-[var(--ok)] num">
                {passedCount}/{activeProblem.cases.length}
              </span>
              <span className="text-[var(--line-2)]">·</span>
              <span className="text-[var(--faint)]">{activeProblem.updatedAt}</span>
            </div>
            <h2 id="ov-resume-title" className="truncate text-[17px] font-semibold tracking-[-0.02em] text-[var(--ink)]">
              {activeProblem.title}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {canvasEnabled && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setShowCanvas(true)
                  navigate(`/workspace/${activeProblem.id}`)
                }}
              >
                <PenTool className="h-3.5 w-3.5" />
                <span>{activeBoard.name}</span>
              </Button>
            )}
            <Button variant="primary" size="sm" onClick={() => navigate(`/workspace/${activeProblem.id}`)}>
              <Play className="h-3.5 w-3.5" />
              <span>继续编码</span>
            </Button>
          </div>
        </section>

        {/* Aligned 4-Metric Hairline Strip */}
        <section
          aria-label="训练指标"
          className="grid grid-cols-2 border-b border-[var(--line)] sm:grid-cols-4 sm:divide-x sm:divide-[var(--line)]"
        >
          {[
            { label: '已完成', value: `${doneCount}`, sub: `/ ${problems.length}` },
            { label: '通过率', value: passRate !== null ? `${passRate}%` : '—' },
            { label: '运行', value: `${totalRuns}` },
            { label: '笔记', value: `${notes.length}` },
          ].map((m, idx) => (
            <div
              key={m.label}
              className={cn(
                'py-3.5',
                idx > 0 && 'sm:pl-5',
                idx < 3 && 'sm:pr-5',
              )}
            >
              <div className="text-[11.5px] text-[var(--muted)]">{m.label}</div>
              <div className="mt-1 flex items-baseline gap-1 font-mono text-[20px] font-semibold leading-none text-[var(--ink)] num">
                <span>{m.value}</span>
                {m.sub && <span className="text-[12px] font-normal text-[var(--faint)]">{m.sub}</span>}
              </div>
            </div>
          ))}
        </section>

        {/* Flat 2-Column Workspace Overview */}
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-0 lg:divide-x lg:divide-[var(--line)]">
          {/* Left: Study Tasks */}
          <section aria-labelledby="ov-task-title" className="min-w-0 lg:pr-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <h3 id="ov-task-title" className="text-[14px] font-semibold text-[var(--ink)]">
                  学习计划
                </h3>
                <span className="font-mono text-[11.5px] text-[var(--faint)] num">{openTaskCount}</span>
              </div>
              <SegmentedControl
                aria-label="筛选任务类型"
                value={taskFilter}
                onValueChange={(v) => setTaskFilter(v as typeof taskFilter)}
                items={[
                  { value: 'all', label: '全部' },
                  { value: '计划', label: '计划' },
                  { value: '待办', label: '待办' },
                  { value: '复习', label: '复习' },
                ]}
              />
            </div>

            <form onSubmit={submitTask} className="mb-3 flex gap-1.5">
              <Select
                aria-label="任务分类"
                value={taskKind}
                onValueChange={(v) => setTaskKind(v as StudyTask['kind'])}
                items={[
                  { value: '计划', label: '计划' },
                  { value: '待办', label: '待办' },
                  { value: '复习', label: '复习' },
                ]}
              />
              <Input
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="添加任务…"
                className="flex-1"
              />
              <Button type="submit" size="icon" variant="secondary" aria-label="添加任务">
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </form>

            <ul className="divide-y divide-[var(--line)]">
              {visibleTasks.map((t) => (
                <li key={t.id} className="group flex items-center justify-between gap-2 py-2.5 text-[13px]">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button
                      type="button"
                      aria-label={t.done ? `标为未完成 ${t.title}` : `完成 ${t.title}`}
                      onClick={() => toggleTask(t.id)}
                      className={cn(
                        'fc-press flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border cursor-pointer',
                        t.done
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]'
                          : 'border-[var(--line-2)] hover:border-[var(--ink)]',
                      )}
                    >
                      {t.done && <Check className="h-3 w-3" />}
                    </button>
                    <Badge tone={t.kind === '复习' ? 'warn' : 'outline'}>{t.kind}</Badge>
                    <span className={cn('truncate', t.done ? 'line-through text-[var(--faint)]' : 'text-[var(--ink)]')}>
                      {t.title}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-[11.5px] text-[var(--faint)]">{t.due}</span>
                    <button
                      type="button"
                      aria-label={`删除 ${t.title}`}
                      onClick={() => setPendingTask(t)}
                      className="fc-press opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 text-[var(--faint)] hover:text-[var(--bad)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
              {visibleTasks.length === 0 && (
                <li className="py-8 text-center text-[12.5px] text-[var(--muted)]">暂无任务</li>
              )}
            </ul>
          </section>

          {/* Right: Review Queue & Recent */}
          <div className="min-w-0 space-y-6 lg:pl-8">
            <section>
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-[14px] font-semibold text-[var(--ink)]">待复习</h3>
                <Link to="/stats/records" className="text-[12px] text-[var(--muted)] hover:text-[var(--ink)] no-underline">
                  全部
                </Link>
              </div>
              {reviewList.length === 0 ? (
                <p className="py-4 text-[12.5px] text-[var(--muted)]">暂无待复习题目</p>
              ) : (
                <div className="divide-y divide-[var(--line)]">
                  {reviewList.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        selectProblem(p.id)
                        navigate(`/workspace/${p.id}`)
                      }}
                      className="fc-press group flex w-full items-center justify-between gap-3 py-2.5 text-left hover:text-[var(--accent-ink)] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-medium text-[var(--ink)] group-hover:text-[var(--accent-ink)]">
                          <span className="mr-1.5 font-mono text-[11.5px] text-[var(--faint)] num">{p.id}.</span>
                          {p.title}
                        </div>
                        {(p.reviewReason || p.nextReview) && (
                          <div className="mt-0.5 truncate text-[11.5px] text-[var(--muted)]">
                            {p.reviewReason ?? p.nextReview}
                          </div>
                        )}
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--faint)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[var(--ink)]" />
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="border-t border-[var(--line)] pt-5">
              <h3 className="mb-2 text-[14px] font-semibold text-[var(--ink)]">最近练习</h3>
              <div className="divide-y divide-[var(--line)]">
                {recentProblems.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      selectProblem(p.id)
                      navigate(`/workspace/${p.id}`)
                    }}
                    className="fc-press group flex w-full items-center justify-between gap-3 py-2 text-left text-[12.5px] cursor-pointer"
                  >
                    <span className="truncate font-medium text-[var(--ink)] group-hover:text-[var(--accent-ink)]">
                      <span className="mr-1.5 font-mono text-[11.5px] text-[var(--faint)] num">{p.id}.</span>
                      {p.title}
                    </span>
                    <span className="shrink-0 text-[11.5px] text-[var(--faint)]">{p.updatedAt}</span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        </div>

        <ConfirmDialog
          open={pendingTask !== null}
          onOpenChange={(open) => !open && setPendingTask(null)}
          title="删除任务"
          description={`删除「${pendingTask?.title ?? ''}」后无法恢复。`}
          onConfirm={() => {
            if (pendingTask) deleteTask(pendingTask.id)
            setPendingTask(null)
          }}
        />
      </AppShell>
    </ModuleGuard>
  )
}
