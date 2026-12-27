import { useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useShallow } from 'zustand/react/shallow'
import AppShell from '../components/AppShell'
import ModuleGuard from '../components/ModuleGuard'
import PageHeader from '../components/PageHeader'
import { Badge, EmptyState, UnderlineTabBar } from '../components/ui'
import { useStoreShallow } from '../lib/store'
import { useConfigStore } from '../stores/useConfigStore'

type StatsTabKey = 'overview' | 'history'

const TAB_ROUTES: Record<StatsTabKey, string> = {
  overview: '/stats',
  history: '/stats/history',
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

function getWeekStartIso(): string {
  const now = new Date()
  const day = now.getDay() === 0 ? 7 : now.getDay()
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (day - 1))
  return monday.toISOString().slice(0, 10)
}

interface TooltipPayloadItem {
  name?: string
  value?: number
  dataKey?: string
}

function StatsChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: TooltipPayloadItem[]
  label?: string
}) {
  if (!active || !payload || payload.length === 0) return null
  const done = Number(payload.find((p) => p.dataKey === '已完成')?.value ?? 0)
  const pending = Number(payload.find((p) => p.dataKey === '未完成')?.value ?? 0)
  const total = done + pending
  const rate = total > 0 ? Math.round((done / total) * 100) : 0

  return (
    <div className="min-w-[144px] rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface-overlay)] px-3 py-2 text-[length:var(--text-xs)] shadow-[var(--shadow-raised)]">
      <div className="mb-1.5 flex items-center justify-between gap-3 border-b border-[var(--line)] pb-1">
        <span className="font-medium text-[var(--ink)]">{label}</span>
        <span className="font-mono text-[length:var(--text-micro)] text-[var(--muted)] num">{rate}%</span>
      </div>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[var(--ink-2)]">
            <span className="h-2 w-2 rounded-[var(--radius-xs)] bg-[var(--accent)]" />
            <span>已完成</span>
          </span>
          <span className="font-mono font-medium text-[var(--ink)] num">{done}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[var(--ink-2)]">
            <span className="h-2 w-2 rounded-[var(--radius-xs)] border border-[var(--line-2)] bg-[var(--surface-3)]" />
            <span>未完成</span>
          </span>
          <span className="font-mono font-medium text-[var(--ink)] num">{pending}</span>
        </div>
      </div>
    </div>
  )
}

function ChartLegendInline() {
  return (
    <div className="flex items-center gap-3 text-[length:var(--text-xs)] text-[var(--muted)]">
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-[var(--radius-xs)] bg-[var(--accent)]" />
        <span>已完成</span>
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-[var(--radius-xs)] border border-[var(--line-2)] bg-[var(--surface-3)]" />
        <span>未完成</span>
      </span>
    </div>
  )
}

export default function StatsPage() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { dailyGoalMinutes, weeklyGoalMinutes, dailyProblemGoal } = useConfigStore(
    useShallow((s) => ({
      dailyGoalMinutes: s.config.dailyGoalMinutes,
      weeklyGoalMinutes: s.config.weeklyGoalMinutes,
      dailyProblemGoal: s.config.dailyProblemGoal,
    })),
  )
  const { problems, notesCount, studySessions, selectProblem } = useStoreShallow((s) => ({
    problems: s.problems,
    notesCount: s.notes.length,
    studySessions: s.studySessions,
    selectProblem: s.selectProblem,
  }))

  const activeTab: StatsTabKey = pathname.startsWith('/stats/history') ? 'history' : 'overview'

  const stats = useMemo(() => {
    const done = problems.filter((p) => p.status === '已完成').length
    const inProgress = problems.filter((p) => p.status === '进行中').length

    const allRuns = problems
      .flatMap((p) => p.runHistory.map((r) => ({ ...r, problemId: p.id, problemTitle: p.title })))
      .sort((a, b) => {
        const ka = `${a.isoDate ?? '0000-00-00'} ${a.at}`
        const kb = `${b.isoDate ?? '0000-00-00'} ${b.at}`
        return kb.localeCompare(ka)
      })

    const verifiedRuns = allRuns.filter((r) => r.status !== 'skipped')
    const passedRuns = verifiedRuns.filter((r) => r.status === 'pass').length
    const passRate = verifiedRuns.length > 0 ? Math.round((passedRuns / verifiedRuns.length) * 100) : null

    const byDifficulty = (['简单', '中等', '困难'] as const).map((diff) => {
      const group = problems.filter((p) => p.difficulty === diff)
      return {
        name: diff,
        已完成: group.filter((p) => p.status === '已完成').length,
        未完成: group.filter((p) => p.status !== '已完成').length,
      }
    })

    const tagMap = new Map<string, { name: string; 已完成: number; 未完成: number }>()
    for (const p of problems) {
      for (const tag of p.tags) {
        const cur = tagMap.get(tag) ?? { name: tag, 已完成: 0, 未完成: 0 }
        if (p.status === '已完成') cur.已完成 += 1
        else cur.未完成 += 1
        tagMap.set(tag, cur)
      }
    }
    const byTag = Array.from(tagMap.values())
      .sort((a, b) => b.已完成 + b.未完成 - (a.已完成 + a.未完成))
      .slice(0, 8)

    const totalFiles = problems.reduce((s, p) => s + p.files.length, 0)
    const totalBoards = problems.reduce((s, p) => s + p.boards.length, 0)

    const todayIso = getTodayIso()
    const todayLocale = new Date().toLocaleDateString('zh-CN')
    const weekStartIso = getWeekStartIso()
    const todayMinutes = studySessions.filter((s) => s.date === todayIso).reduce((sum, s) => sum + s.minutes, 0)
    const weekMinutes = studySessions.filter((s) => s.date >= weekStartIso).reduce((sum, s) => sum + s.minutes, 0)
    const todayDone = problems.filter(
      (p) => p.status === '已完成' && (p.completedAt === todayLocale || p.completedAt === todayIso),
    ).length

    return {
      done,
      inProgress,
      allRuns,
      passRate,
      byDifficulty,
      byTag,
      totalFiles,
      totalBoards,
      todayMinutes,
      weekMinutes,
      todayDone,
    }
  }, [problems, studySessions])

  return (
    <ModuleGuard moduleId="stats">
      <AppShell>
        <PageHeader
          title="统计"
          description="按当前题库、专注计时与真实运行记录实时汇总，不包含模拟数据。"
          tabs={
            <UnderlineTabBar
              aria-label="统计视图"
              value={activeTab}
              onValueChange={(next) => navigate(TAB_ROUTES[next])}
              items={[
                { value: 'overview', label: '概览与分布' },
                { value: 'history', label: '运行记录', count: stats.allRuns.length },
              ]}
            />
          }
        />

        {activeTab === 'overview' && (
          <div className="fc-section-stack">
            {/* Clean 4-column flat KPI strip */}
            <section aria-label="核心统计" className="grid grid-cols-2 gap-6 py-1 sm:grid-cols-4">
              <div>
                <div className="text-[length:var(--text-xs)] text-[var(--muted)]">已完成题目</div>
                <div className="mt-1 font-mono text-[length:var(--text-xl)] font-semibold leading-8 text-[var(--ink)] num">
                  {stats.done}{' '}
                  <span className="text-[length:var(--text-sm)] font-normal text-[var(--muted)]">/ {problems.length}</span>
                </div>
              </div>
              <div>
                <div className="text-[length:var(--text-xs)] text-[var(--muted)]">今日 / 本周专注时长</div>
                <div className="mt-1 font-mono text-[length:var(--text-xl)] font-semibold leading-8 text-[var(--ink)] num">
                  {stats.todayMinutes}m{' '}
                  <span className="text-[length:var(--text-sm)] font-normal text-[var(--muted)]">/ {stats.weekMinutes}m</span>
                </div>
              </div>
              <div>
                <div className="text-[length:var(--text-xs)] text-[var(--muted)]">运行次数与通过率</div>
                <div className="mt-1 font-mono text-[length:var(--text-xl)] font-semibold leading-8 text-[var(--ink)] num">
                  {stats.allRuns.length}{' '}
                  <span className="text-[length:var(--text-sm)] font-normal text-[var(--muted)]">
                    ({stats.passRate !== null ? `${stats.passRate}%` : '—'})
                  </span>
                </div>
              </div>
              <div>
                <div className="text-[length:var(--text-xs)] text-[var(--muted)]">文件 / 画板 / 笔记</div>
                <div className="mt-1 font-mono text-[length:var(--text-xl)] font-semibold leading-8 text-[var(--ink)] num">
                  {stats.totalFiles}
                  <span className="mx-1 text-[length:var(--text-sm)] font-normal text-[var(--faint)]">/</span>
                  {stats.totalBoards}
                  <span className="mx-1 text-[length:var(--text-sm)] font-normal text-[var(--faint)]">/</span>
                  {notesCount}
                </div>
              </div>
            </section>

            {/* Daily & Weekly Goal Progress Strip */}
            <section aria-label="目标达成进度" className="grid grid-cols-1 gap-4 rounded-[var(--radius-lg)] bg-[var(--bg)]/70 p-4 sm:grid-cols-3">
              {[
                { label: '今日专注目标', value: stats.todayMinutes, goal: dailyGoalMinutes, unit: '分钟' },
                { label: '本周专注目标', value: stats.weekMinutes, goal: weeklyGoalMinutes, unit: '分钟' },
                { label: '今日完成题数', value: stats.todayDone, goal: dailyProblemGoal, unit: '题' },
              ].map((g) => {
                const pct = g.goal > 0 ? Math.min(100, Math.round((g.value / g.goal) * 100)) : 0
                return (
                  <div key={g.label} className="space-y-2">
                    <div className="flex items-baseline justify-between text-[length:var(--text-xs)]">
                      <span className="text-[var(--muted)]">{g.label}</span>
                      <span className="font-mono text-[var(--ink)] num">
                        {g.value}/{g.goal} {g.unit} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
                      <div className="h-full bg-[var(--accent)] transition-[width] duration-300" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })}
            </section>

            {/* Recharts Charts (clean hover without gray column cursor, high-contrast custom tooltip) */}
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[length:var(--text-md)] font-semibold leading-6 tracking-[-0.015em] text-[var(--ink)]">
                    难度分布
                  </h2>
                  <ChartLegendInline />
                </div>
                <div className="h-[256px] w-full min-w-0 overflow-hidden rounded-[var(--radius-lg)] bg-[var(--bg)]/60 p-4">
                  <ResponsiveContainer width="100%" height={224} minWidth={0} debounce={50}>
                    <BarChart data={stats.byDifficulty} margin={{ top: 8, right: 12, left: -16, bottom: 0 }} barCategoryGap="32%">
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <RechartsTooltip cursor={false} content={<StatsChartTooltip />} />
                      <Bar
                        dataKey="已完成"
                        stackId="a"
                        fill="var(--accent)"
                        radius={[3, 3, 0, 0]}
                        maxBarSize={36}
                        activeBar={{ fillOpacity: 0.85 }}
                      />
                      <Bar
                        dataKey="未完成"
                        stackId="a"
                        fill="var(--surface-3)"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={36}
                        activeBar={{ fillOpacity: 0.85 }}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[length:var(--text-md)] font-semibold leading-6 tracking-[-0.015em] text-[var(--ink)]">
                    高频标签题量
                  </h2>
                  <ChartLegendInline />
                </div>
                {stats.byTag.length === 0 ? (
                  <EmptyState title="暂无标签数据" className="h-[256px] rounded-[var(--radius-lg)] bg-[var(--bg)]/60" />
                ) : (
                  <div className="h-[256px] w-full min-w-0 overflow-hidden rounded-[var(--radius-lg)] bg-[var(--bg)]/60 p-4">
                    <ResponsiveContainer width="100%" height={224} minWidth={0} debounce={50}>
                      <BarChart data={stats.byTag} margin={{ top: 8, right: 12, left: -16, bottom: 0 }} barCategoryGap="28%">
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
                        <XAxis dataKey="name" interval={0} tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                        <RechartsTooltip cursor={false} content={<StatsChartTooltip />} />
                        <Bar
                          dataKey="已完成"
                          stackId="a"
                          fill="var(--accent)"
                          radius={[3, 3, 0, 0]}
                          maxBarSize={28}
                          activeBar={{ fillOpacity: 0.85 }}
                        />
                        <Bar
                          dataKey="未完成"
                          stackId="a"
                          fill="var(--surface-3)"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={28}
                          activeBar={{ fillOpacity: 0.85 }}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <section className="space-y-3">
            <h2 className="text-[length:var(--text-md)] font-semibold leading-6 tracking-[-0.015em] text-[var(--ink)]">
              运行记录
            </h2>
            {stats.allRuns.length === 0 ? (
              <EmptyState title="暂无运行记录" description="在编码台运行代码后会自动记录在这里。" className="py-8" />
            ) : (
              <div className="divide-y divide-[var(--line)]">
                {stats.allRuns.slice(0, 20).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      selectProblem(r.problemId)
                      navigate(`/workspace/${r.problemId}`)
                    }}
                    className="fc-row-pad flex w-full items-center justify-between gap-3 rounded-[var(--radius-sm)] px-2 text-left text-[length:var(--text-sm)] transition-colors duration-[var(--m-in)] hover:bg-[var(--surface-2)]/45 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[var(--ink)]">
                        <span className="mr-2 font-mono text-[length:var(--text-xs)] text-[var(--muted)] num">{r.problemId}</span>
                        {r.problemTitle}
                      </div>
                      <div className="text-[length:var(--text-xs)] text-[var(--muted)] num">
                        {r.isoDate ? `${r.isoDate} ` : ''}
                        {r.at}
                        {r.ms > 0 ? ` · ${r.ms} ms` : ''}
                        {r.mem !== '—' ? ` · ${r.mem}` : ''}
                      </div>
                    </div>
                    <Badge tone={r.status === 'pass' ? 'ok' : r.status === 'skipped' ? 'outline' : 'bad'}>
                      {r.status === 'compile_error'
                        ? '编译失败'
                        : r.status === 'skipped'
                          ? '未执行'
                          : `${r.passed}/${r.total}`}
                    </Badge>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}
      </AppShell>
    </ModuleGuard>
  )
}
