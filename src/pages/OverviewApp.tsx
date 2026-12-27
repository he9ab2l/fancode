import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check, PenTool, Play, Plus, Trash2 } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import AppShell from '../components/AppShell'
import ModuleGuard from '../components/ModuleGuard'
import PageHeader from '../components/PageHeader'
import { Badge, Button, EmptyState, Input, SegmentedControl, Select, Textarea } from '../components/ui'
import { isModuleEnabled } from '../core/config'
import { selectActiveBoard, selectActiveProblem, useStoreShallow } from '../lib/store'
import { cn } from '../lib/utils'
import { useConfigStore } from '../stores/useConfigStore'
import type { StudyTask } from '../types/domain'

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

function getWeekStartIso(): string {
  const now = new Date()
  const day = now.getDay() === 0 ? 7 : now.getDay()
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (day - 1))
  return monday.toISOString().slice(0, 10)
}

export default function OverviewApp() {
  const navigate = useNavigate()
  const { canvasEnabled, dailyGoalMinutes, weeklyGoalMinutes, dailyProblemGoal } = useConfigStore(
    useShallow((s) => ({
      canvasEnabled: isModuleEnabled(s.config, 'tool-canvas'),
      dailyGoalMinutes: s.config.dailyGoalMinutes,
      weeklyGoalMinutes: s.config.weeklyGoalMinutes,
      dailyProblemGoal: s.config.dailyProblemGoal,
    })),
  )

  const {
    problems,
    notesCount,
    studySessions,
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
  } = useStoreShallow((s) => ({
    problems: s.problems,
    notesCount: s.notes.length,
    studySessions: s.studySessions,
    activeProblem: selectActiveProblem(s),
    activeBoard: selectActiveBoard(s),
    recentIds: s.recentIds,
    tasks: s.tasks,
    dailySummary: s.dailySummary,
    selectProblem: s.selectProblem,
    setShowCanvas: s.setShowCanvas,
    addTask: s.addTask,
    toggleTask: s.toggleTask,
    deleteTask: s.deleteTask,
    setDailySummary: s.setDailySummary,
  }))

  const [taskTitle, setTaskTitle] = useState('')
  const [taskKind, setTaskKind] = useState<StudyTask['kind']>('计划')
  const [taskFilter, setTaskFilter] = useState<'all' | StudyTask['kind']>('all')

  const metrics = useMemo(() => {
    const doneCount = problems.filter((p) => p.status === '已完成').length
    const donePct = problems.length > 0 ? Math.round((doneCount / problems.length) * 100) : 0
    const allRuns = problems.flatMap((p) => p.runHistory)
    const verifiedRuns = allRuns.filter((r) => r.status !== 'skipped')
    const passRate =
      verifiedRuns.length > 0
        ? Math.round((verifiedRuns.filter((r) => r.status === 'pass').length / verifiedRuns.length) * 100)
        : null
    const totalBoards = problems.reduce((sum, p) => sum + p.boards.length, 0)
    const reviewList = problems.filter((p) => p.status === '需复习' || p.status === '错题' || p.nextReview)

    // F7: Real daily/weekly goal metrics derived exclusively from studySessions & completedAt
    const todayIso = getTodayIso()
    const todayLocale = new Date().toLocaleDateString('zh-CN')
    const weekStartIso = getWeekStartIso()
    const todayMinutes = studySessions.filter((s) => s.date === todayIso).reduce((sum, s) => sum + s.minutes, 0)
    const weekMinutes = studySessions.filter((s) => s.date >= weekStartIso).reduce((sum, s) => sum + s.minutes, 0)
    const todayDoneProblems = problems.filter(
      (p) => p.status === '已完成' && (p.completedAt === todayLocale || p.completedAt === todayIso),
    ).length

    return {
      doneCount,
      donePct,
      totalRuns: allRuns.length,
      passRate,
      totalBoards,
      reviewList,
      todayMinutes,
      weekMinutes,
      todayDoneProblems,
    }
  }, [problems, studySessions])

  const firstFile = activeProblem.files[0]
  const firstFilePath = firstFile ? (firstFile.folder ? `${firstFile.folder}/${firstFile.name}` : firstFile.name) : 'main.cpp'
  const passedCount = activeProblem.cases.filter((c) => c.status === 'pass').length
  const previewLines = (firstFile?.content ?? '').split('\n').slice(0, 7).join('\n')

  const recentProblems = useMemo(
    () =>
      recentIds
        .map((id) => problems.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .slice(0, 4),
    [recentIds, problems],
  )

  const visibleTasks = useMemo(
    () => tasks.filter((t) => taskFilter === 'all' || t.kind === taskFilter),
    [tasks, taskFilter],
  )
  const openTaskCount = tasks.filter((t) => !t.done).length

  const submitTask = (e: React.FormEvent) => {
    e.preventDefault()
    if (!taskTitle.trim()) return
    addTask(taskTitle, taskKind, '今天')
    setTaskTitle('')
  }

  const dailyMinPct = dailyGoalMinutes > 0 ? Math.min(100, Math.round((metrics.todayMinutes / dailyGoalMinutes) * 100)) : 0
  const weekMinPct = weeklyGoalMinutes > 0 ? Math.min(100, Math.round((metrics.weekMinutes / weeklyGoalMinutes) * 100)) : 0

  return (
    <ModuleGuard moduleId="overview">
      <AppShell>
        <PageHeader
          title="概览"
          actions={
            <Button variant="outline" size="sm" asChild>
              <Link to="/problems">浏览题库</Link>
            </Button>
          }
        />

        <div className="fc-section-stack">
          {/* Active Problem Resume Stage */}
          <section
            aria-labelledby="ov-resume-title"
            className="grid grid-cols-1 overflow-hidden rounded-[var(--radius-lg)] bg-[var(--bg)]/70 lg:grid-cols-[1.05fr_1fr]"
          >
            <div className="flex flex-col justify-between gap-4 p-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-[length:var(--text-xs)] text-[var(--muted)]">
                  <span className="font-mono num">#{activeProblem.id}</span>
                  <span>·</span>
                  <span>最近编辑 {activeProblem.updatedAt}</span>
                  <span>·</span>
                  <span className="font-mono">{activeProblem.standard}</span>
                </div>
                <h2
                  id="ov-resume-title"
                  className="text-[length:var(--text-lg)] font-semibold leading-7 tracking-[-0.02em] text-[var(--ink)]"
                >
                  {activeProblem.title}
                </h2>
                <p className="font-mono text-[length:var(--text-xs)] text-[var(--muted)] num">
                  {firstFilePath} · {activeProblem.files.length} 个文件 ·{' '}
                  <span className="text-[var(--ok)]">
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
              <div className="mb-2 flex items-center justify-between text-[length:var(--text-xs)] text-[var(--muted)]">
                <span className="font-mono">{firstFile?.name ?? 'main.cpp'}</span>
                <Link
                  to={`/workspace/${activeProblem.id}`}
                  className="font-medium text-[var(--accent-ink)] no-underline hover:underline"
                >
                  打开编码台
                </Link>
              </div>
              <pre className="m-0 overflow-x-auto font-mono text-[length:var(--text-xs)] leading-6 text-[var(--ink-2)]">
                {previewLines}
              </pre>
            </div>
          </section>

          {/* Compact Metric Strip (ADS 4-col KPI strip + F7 real study goals) */}
          <section aria-label="练习指标" className="grid grid-cols-2 gap-6 py-1 sm:grid-cols-4">
            <div>
              <div className="text-[length:var(--text-xs)] text-[var(--muted)]">完成进度</div>
              <div className="mt-1 flex items-baseline gap-1.5 font-mono text-[length:var(--text-lg)] font-semibold leading-7 text-[var(--ink)] num">
                <span>{metrics.doneCount}</span>
                <span className="text-[length:var(--text-xs)] font-normal text-[var(--muted)]">
                  / {problems.length} ({metrics.donePct}%)
                </span>
              </div>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                <div className="h-full bg-[var(--accent)] transition-[width] duration-300" style={{ width: `${metrics.donePct}%` }} />
              </div>
            </div>

            <div>
              <div className="text-[length:var(--text-xs)] text-[var(--muted)]">今日专注 / 题量</div>
              <div className="mt-1 flex items-baseline gap-1.5 font-mono text-[length:var(--text-lg)] font-semibold leading-7 text-[var(--ink)] num">
                <span>{metrics.todayMinutes}m</span>
                <span className="text-[length:var(--text-xs)] font-normal text-[var(--muted)]">
                  / {dailyGoalMinutes}m · {metrics.todayDoneProblems}/{dailyProblemGoal} 题
                </span>
              </div>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                <div className="h-full bg-[var(--accent)] transition-[width] duration-300" style={{ width: `${dailyMinPct}%` }} />
              </div>
            </div>

            <div>
              <div className="text-[length:var(--text-xs)] text-[var(--muted)]">本周专注进度</div>
              <div className="mt-1 flex items-baseline gap-1.5 font-mono text-[length:var(--text-lg)] font-semibold leading-7 text-[var(--ink)] num">
                <span>{metrics.weekMinutes}m</span>
                <span className="text-[length:var(--text-xs)] font-normal text-[var(--muted)]">
                  / {weeklyGoalMinutes}m ({weekMinPct}%)
                </span>
              </div>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                <div className="h-full bg-[var(--info)] transition-[width] duration-300" style={{ width: `${weekMinPct}%` }} />
              </div>
            </div>

            <div>
              <div className="text-[length:var(--text-xs)] text-[var(--muted)]">验证通过率 / 资产</div>
              <div className="mt-1 font-mono text-[length:var(--text-lg)] font-semibold leading-7 text-[var(--ink)] num">
                {metrics.passRate !== null ? `${metrics.passRate}%` : '—'}{' '}
                <span className="text-[length:var(--text-xs)] font-normal text-[var(--muted)]">
                  · {notesCount} 笔记 / {metrics.totalBoards} 画板
                </span>
              </div>
            </div>
          </section>

          {/* Lower 2-Column Workspace Summary */}
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.25fr_1fr]">
            {/* Left: Tasks & Daily Note */}
            <div className="space-y-8">
              <section aria-labelledby="ov-task-title">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <h2 id="ov-task-title" className="text-[length:var(--text-md)] font-semibold leading-6 tracking-[-0.015em] text-[var(--ink)]">
                      学习计划
                    </h2>
                    <span className="font-mono text-[length:var(--text-xs)] text-[var(--muted)] num">{openTaskCount} 未完成</span>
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

                <form onSubmit={submitTask} className="mb-3 flex gap-2">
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
                    placeholder="添加学习或复习任务…"
                    aria-label="新任务内容"
                    className="flex-1"
                  />
                  <Button type="submit" size="sm" variant="secondary" aria-label="添加任务">
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </form>

                {visibleTasks.length === 0 ? (
                  <EmptyState title="当前分类暂无任务" className="py-6" />
                ) : (
                  <ul className="divide-y divide-[var(--line)]">
                    {visibleTasks.map((t) => (
                      <li key={t.id} className="fc-row-pad flex items-center justify-between gap-2 text-[length:var(--text-sm)]">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={t.done}
                            aria-label={t.done ? `标为未完成 ${t.title}` : `完成 ${t.title}`}
                            onClick={() => toggleTask(t.id)}
                            className={cn(
                              'flex h-4 w-4 shrink-0 items-center justify-center rounded-[var(--radius-xs)] border transition-colors duration-[var(--m-in)] cursor-pointer',
                              t.done
                                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]'
                                : 'border-[var(--line-2)] hover:border-[var(--ink)]',
                            )}
                          >
                            {t.done && <Check className="h-3 w-3" />}
                          </button>
                          <Badge tone={t.kind === '复习' ? 'warn' : 'outline'}>{t.kind}</Badge>
                          <span className={cn('truncate', t.done ? 'text-[var(--faint)] line-through' : 'text-[var(--ink)]')}>
                            {t.title}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-[length:var(--text-xs)] text-[var(--faint)]">{t.due}</span>
                          <button
                            type="button"
                            aria-label={`删除 ${t.title}`}
                            onClick={() => deleteTask(t.id)}
                            className="flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] text-[var(--faint)] transition-colors duration-[var(--m-in)] hover:bg-[var(--bad-soft)] hover:text-[var(--bad)] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section aria-labelledby="ov-daily-note">
                <h2 id="ov-daily-note" className="mb-2 text-[length:var(--text-md)] font-semibold leading-6 tracking-[-0.015em] text-[var(--ink)]">
                  今日备注
                </h2>
                <Textarea
                  rows={2}
                  value={dailySummary}
                  onChange={(e) => setDailySummary(e.target.value)}
                  aria-label="今日备注"
                  placeholder="记录今天的训练重点与待巩固问题…"
                  className="bg-[var(--bg)]/60 text-[var(--ink-2)]"
                />
              </section>
            </div>

            {/* Right: Review Queue & Recent Activity */}
            <div className="space-y-8">
              <section aria-labelledby="ov-review-title">
                <div className="mb-3 flex items-baseline justify-between">
                  <h2 id="ov-review-title" className="text-[length:var(--text-md)] font-semibold leading-6 tracking-[-0.015em] text-[var(--ink)]">
                    待复习队列
                  </h2>
                  <Link
                    to="/problems"
                    className="text-[length:var(--text-xs)] text-[var(--muted)] transition-colors duration-[var(--m-in)] hover:text-[var(--ink)] no-underline"
                  >
                    全部题目
                  </Link>
                </div>
                {metrics.reviewList.length === 0 ? (
                  <EmptyState title="暂无待复习题目" className="py-5" />
                ) : (
                  <div className="divide-y divide-[var(--line)]">
                    {metrics.reviewList.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          selectProblem(p.id)
                          navigate(`/workspace/${p.id}`)
                        }}
                        className="fc-row-pad flex w-full items-center justify-between gap-2 text-left transition-colors duration-[var(--m-in)] hover:bg-[var(--surface-2)]/45 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-[length:var(--text-sm)] font-medium text-[var(--ink)]">
                            <span className="mr-1.5 font-mono text-[length:var(--text-xs)] text-[var(--muted)] num">#{p.id}</span>
                            {p.title}
                          </div>
                          <div className="mt-0.5 truncate text-[length:var(--text-xs)] text-[var(--muted)]">
                            {p.reviewReason ?? p.nextReview ?? p.status}
                          </div>
                        </div>
                        <span className="shrink-0 text-[length:var(--text-xs)] text-[var(--accent-ink)]">打开</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              <section aria-labelledby="ov-recent-title">
                <h2 id="ov-recent-title" className="mb-3 text-[length:var(--text-md)] font-semibold leading-6 tracking-[-0.015em] text-[var(--ink)]">
                  最近练习
                </h2>
                <div className="divide-y divide-[var(--line)]">
                  {recentProblems.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        selectProblem(p.id)
                        navigate(`/workspace/${p.id}`)
                      }}
                      className="fc-row-pad flex w-full items-center justify-between text-left text-[length:var(--text-sm)] transition-colors duration-[var(--m-in)] hover:bg-[var(--surface-2)]/45 cursor-pointer"
                    >
                      <span className="truncate font-medium text-[var(--ink)]">
                        <span className="mr-1.5 font-mono text-[length:var(--text-xs)] text-[var(--muted)] num">#{p.id}</span>
                        {p.title}
                      </span>
                      <span className="shrink-0 text-[length:var(--text-xs)] text-[var(--faint)]">{p.updatedAt}</span>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </div>
      </AppShell>
    </ModuleGuard>
  )
}
