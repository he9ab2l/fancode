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
    dailySummary,
    selectProblem,
    setShowCanvas,
    addTask,
    toggleTask,
    deleteTask,
    setDailySummary,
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
  const totalBoards = problems.reduce((sum, p) => sum + p.boards.length, 0)
  const donePct = problems.length > 0 ? Math.round((doneCount / problems.length) * 100) : 0
  const allRuns = problems.flatMap((p) => p.runHistory)
  const verifiedRuns = allRuns.filter((r) => r.status !== 'skipped')
  const passRate = verifiedRuns.length > 0 ? Math.round((verifiedRuns.filter((r) => r.status === 'pass').length / verifiedRuns.length) * 100) : null

  const previewLines = activeProblem.files[0]?.content.split('\n').slice(0, 7).join('\n') ?? ''
  const recentProblems = recentIds
    .map((id) => problems.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .slice(0, 4)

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

        {/* Hero: Resume Active Problem */}
        <section
          aria-labelledby="ov-resume-title"
          className="grid grid-cols-1 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--bg)]/60 lg:grid-cols-[1.1fr_1fr]"
        >
          <div className="flex flex-col justify-between gap-4 p-5">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-[12px] text-[var(--muted)]">
                <span className="font-mono">#{activeProblem.id}</span>
                <span>·</span>
                <span>最近编辑 {activeProblem.updatedAt}</span>
                <Badge tone="neutral">{activeProblem.standard}</Badge>
              </div>
              <h2 id="ov-resume-title" className="text-[18px] font-semibold tracking-[-0.015em] text-[var(--ink)]">
                {activeProblem.title}
              </h2>
              <p className="font-mono text-[12px] text-[var(--muted)]">
                {activeProblem.files[0]?.folder}/{activeProblem.files[0]?.name} · {activeProblem.files.length} 个文件 ·{' '}
                <span className="text-[var(--ok)] num">
                  {passedCount}/{activeProblem.cases.length} 用例通过
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button variant="primary" size="sm" onClick={() => navigate(`/workspace/${activeProblem.id}`)}>
                <Play className="h-3.5 w-3.5" />
                <span>继续编码</span>
              </Button>
              {canvasEnabled && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setShowCanvas(true)
                    navigate(`/workspace/${activeProblem.id}`)
                  }}
                >
                  <PenTool className="h-3.5 w-3.5" />
                  <span>画板 · {activeBoard.name}</span>
                </Button>
              )}
            </div>
          </div>

          <div className="border-t border-[var(--line)] p-4 lg:border-l lg:border-t-0">
            <div className="mb-2 flex items-center justify-between text-[11.5px] text-[var(--muted)]">
              <span className="font-mono">{activeProblem.files[0]?.name}</span>
              <Link
                to={`/workspace/${activeProblem.id}`}
                className="text-[var(--accent-ink)] no-underline hover:underline"
              >
                进入工作台 →
              </Link>
            </div>
            <pre className="overflow-x-auto font-mono text-[12px] leading-6 text-[var(--ink-2)]">{previewLines}</pre>
          </div>
        </section>

        {/* Honest 4-Metric Strip — flat editorial metrics, zero box borders */}
        <section
          aria-label="真实训练指标"
          className="mt-5 grid grid-cols-2 gap-6 border-y border-[var(--line)] py-4 sm:grid-cols-4"
        >
          <div>
            <div className="text-[12px] text-[var(--muted)]">完成进度</div>
            <div className="mt-1 flex items-baseline gap-1.5 font-mono text-[20px] font-semibold text-[var(--ink)] num">
              <span>{doneCount}</span>
              <span className="text-[12.5px] font-normal text-[var(--muted)]">/ {problems.length} 题 ({donePct}%)</span>
            </div>
            <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
              <div className="h-full bg-[var(--accent)]" style={{ width: `${donePct}%` }} />
            </div>
          </div>

          <div>
            <div className="text-[12px] text-[var(--muted)]">运行通过率</div>
            <div className="mt-1 font-mono text-[20px] font-semibold text-[var(--ink)] num">
              {passRate !== null ? `${passRate}%` : '—'}
            </div>
          </div>

          <div>
            <div className="text-[12px] text-[var(--muted)]">运行次数</div>
            <div className="mt-1 font-mono text-[20px] font-semibold text-[var(--ink)] num">
              {totalRuns} <span className="text-[12.5px] font-normal text-[var(--muted)]">次</span>
            </div>
          </div>

          <div>
            <div className="text-[12px] text-[var(--muted)]">笔记与画板</div>
            <div className="mt-1 font-mono text-[20px] font-semibold text-[var(--ink)] num">
              {notes.length} <span className="text-[12.5px] font-normal text-[var(--muted)]">篇</span> · {totalBoards}{' '}
              <span className="text-[12.5px] font-normal text-[var(--muted)]">板</span>
            </div>
          </div>
        </section>

        {/* Lower 2-Column Section — flat layout directly on surface */}
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[1.25fr_1fr]">
          {/* Left: Tasks & Daily Summary */}
          <div className="space-y-6">
            <section aria-labelledby="ov-task-title">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 id="ov-task-title" className="text-[14px] font-semibold text-[var(--ink)]">
                    学习计划
                  </h3>
                  <span className="font-mono text-[12px] text-[var(--muted)] num">{openTaskCount} 未完成</span>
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
                  placeholder="添加今日学习或复习任务…"
                  className="flex-1"
                />
                <Button type="submit" size="sm" variant="secondary" aria-label="添加任务">
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </form>

              <ul className="divide-y divide-[var(--line)]">
                {visibleTasks.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-2 py-2 text-[13px]">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <button
                        type="button"
                        aria-label={t.done ? `标为未完成 ${t.title}` : `完成 ${t.title}`}
                        onClick={() => toggleTask(t.id)}
                        className={cn(
                          'flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors cursor-pointer',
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
                        className="text-[var(--faint)] hover:text-[var(--bad)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
                {visibleTasks.length === 0 && (
                  <li className="py-6 text-center text-[12.5px] text-[var(--muted)]">暂无任务，轻装前进。</li>
                )}
              </ul>
            </section>

            <section>
              <div className="mb-2 text-[13px] font-semibold text-[var(--ink)]">今日备注</div>
              <textarea
                rows={2}
                value={dailySummary}
                onChange={(e) => setDailySummary(e.target.value)}
                aria-label="今日复盘记录"
                className="w-full rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg)]/60 p-2.5 text-[13px] text-[var(--ink-2)] focus:border-[var(--accent)] focus:outline-none"
              />
            </section>
          </div>

          {/* Right: Review Queue & Recent Real Activity */}
          <div className="space-y-6">
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-[14px] font-semibold text-[var(--ink)]">待复习队列</h3>
                <Link to="/problems" className="text-[12px] text-[var(--muted)] hover:text-[var(--ink)] no-underline">
                  全部题目
                </Link>
              </div>
              {reviewList.length === 0 ? (
                <p className="py-4 text-center text-[12.5px] text-[var(--muted)]">暂无待复习或错题。</p>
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
                      className="flex w-full items-center justify-between gap-2 py-2.5 text-left hover:bg-[var(--surface-2)]/40 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-medium text-[var(--ink)]">
                          <span className="mr-1.5 font-mono text-[var(--muted)]">#{p.id}</span>
                          {p.title}
                        </div>
                        <div className="mt-0.5 truncate text-[11.5px] text-[var(--muted)]">
                          {p.reviewReason ?? p.nextReview ?? p.status}
                        </div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--faint)]" />
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-[14px] font-semibold text-[var(--ink)]">最近练习</h3>
              </div>
              <div className="divide-y divide-[var(--line)]">
                {recentProblems.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      selectProblem(p.id)
                      navigate(`/workspace/${p.id}`)
                    }}
                    className="flex w-full items-center justify-between py-2 text-left text-[12.5px] hover:bg-[var(--surface-2)]/40 cursor-pointer"
                  >
                    <span className="truncate font-medium text-[var(--ink)]">
                      #{p.id} {p.title}
                    </span>
                    <span className="shrink-0 text-[11px] text-[var(--muted)]">{p.updatedAt}</span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        </div>
        <ConfirmDialog
          open={pendingTask !== null}
          onOpenChange={(open) => !open && setPendingTask(null)}
          title="删除这个任务？"
          description={`「${pendingTask?.title ?? ''}」会从学习计划中移除，且无法恢复。`}
          onConfirm={() => {
            if (pendingTask) deleteTask(pendingTask.id)
            setPendingTask(null)
          }}
        />
      </AppShell>
    </ModuleGuard>
  )
}
