import { useMemo } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, CalendarClock, Flame, Target, TrendingUp } from 'lucide-react'
import ModuleGuard from '../components/ModuleGuard'
import PageHeader from '../components/PageHeader'
import { Badge } from '../components/ui'
import { useStore } from '../lib/store'
import { cn } from '../lib/utils'

const tabs = [
  { to: '/stats', label: '总览与分布', key: 'overview' },
  { to: '/stats/review', label: '复习队列', key: 'review' },
  { to: '/stats/history', label: '真实运行历史', key: 'history' },
]

const DIFF_ORDER = ['简单', '中等', '困难'] as const

/** 最近 N 天日期序列（含今天），用于活跃度柱状图 */
function lastDays(n: number) {
  const out: { key: string; label: string }[] = []
  const now = new Date()
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate(),
    ).padStart(2, '0')}`
    out.push({ key: iso, label: String(d.getDate()) })
  }
  return out
}

function Meter({
  value,
  max,
  tone = 'accent',
}: {
  value: number
  max: number
  tone?: 'accent' | 'muted'
}) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
      <div
        className={cn(
          'h-full rounded-full transition-[width] duration-300',
          tone === 'accent' ? 'bg-[var(--accent)]' : 'bg-[var(--muted)]',
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

function StatCard({
  label,
  value,
  unit,
  hint,
  children,
}: {
  label: string
  value: string | number
  unit?: string
  hint?: string
  children?: React.ReactNode
}) {
  return (
    <div className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]">
      <div className="text-[11.5px] font-medium text-[var(--muted)]">{label}</div>
      <div className="mt-1.5 flex items-baseline gap-1 font-mono text-[26px] font-semibold leading-none tracking-[-0.03em] text-[var(--ink)] num">
        {value}
        {unit && <span className="text-[12px] font-normal text-[var(--muted)]">{unit}</span>}
      </div>
      {hint && <div className="mt-1 text-[11px] text-[var(--faint)]">{hint}</div>}
      {children && <div className="mt-3">{children}</div>}
    </div>
  )
}

function Donut({
  segments,
  total,
  centerLabel,
  centerValue,
}: {
  segments: { label: string; value: number; color: string }[]
  total: number
  centerLabel: string
  centerValue: string
}) {
  const r = 52
  const c = 2 * Math.PI * r
  let offset = 0
  return (
    <div className="flex items-center gap-5">
      <div className="relative h-[132px] w-[132px] shrink-0">
        <svg viewBox="0 0 132 132" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="66" cy="66" r={r} fill="none" stroke="var(--surface-3)" strokeWidth="12" />
          {segments.map((s) => {
            const len = total > 0 ? (s.value / total) * c : 0
            const el = (
              <circle
                key={s.label}
                cx="66"
                cy="66"
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth="12"
                strokeLinecap="butt"
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
              />
            )
            offset += len
            return el
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-[24px] font-semibold leading-none text-[var(--ink)] num">
            {centerValue}
          </span>
          <span className="mt-1 text-[10.5px] text-[var(--faint)]">{centerLabel}</span>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-2">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center justify-between gap-2 text-[12.5px]">
            <span className="flex min-w-0 items-center gap-2">
              <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: s.color }} />
              <span className="truncate text-[var(--ink-2)]">{s.label}</span>
            </span>
            <span className="shrink-0 font-mono text-[12px] text-[var(--muted)] num">
              {s.value}
              <span className="text-[10.5px] text-[var(--faint)]">
                {' '}
                · {total > 0 ? Math.round((s.value / total) * 100) : 0}%
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function StatsPage() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { problems, notes, actionHistory, tasks, selectProblem } = useStore()

  const activeTab = pathname.startsWith('/stats/review')
    ? 'review'
    : pathname.startsWith('/stats/history')
      ? 'history'
      : 'overview'

  const stats = useMemo(() => {
    const done = problems.filter((p) => p.status === '已完成').length
    const inProgress = problems.filter((p) => p.status === '进行中').length
    const todo = problems.filter((p) => p.status === '待做').length
    const review = problems.filter((p) => p.status === '需复习').length
    const wrong = problems.filter((p) => p.status === '错题').length
    const totalAttempts = problems.reduce((s, p) => s + p.attempts, 0)
    const allRuns = problems.flatMap((p) =>
      p.runHistory.map((r) => ({ ...r, problemId: p.id, problemTitle: p.title })),
    )
    // 本地静态预检不执行用例，不得进入通过率分母
    const verifiedRuns = allRuns.filter((r) => r.status !== 'skipped')
    const passedRuns = verifiedRuns.filter((r) => r.status === 'pass').length
    const passRate =
      verifiedRuns.length > 0 ? Math.round((passedRuns / verifiedRuns.length) * 100) : null
    const avgMs =
      verifiedRuns.length > 0
        ? Math.round((verifiedRuns.reduce((s, r) => s + r.ms, 0) / verifiedRuns.length) * 10) / 10
        : null

    const byDifficulty = DIFF_ORDER.map((diff) => {
      const group = problems.filter((p) => p.difficulty === diff)
      const d = group.filter((p) => p.status === '已完成').length
      return { name: diff, done: d, rest: group.length - d, total: group.length }
    })

    const tagMap = new Map<string, { name: string; done: number; rest: number }>()
    for (const p of problems) {
      for (const tag of p.tags) {
        const cur = tagMap.get(tag) ?? { name: tag, done: 0, rest: 0 }
        if (p.status === '已完成') cur.done += 1
        else cur.rest += 1
        tagMap.set(tag, cur)
      }
    }
    const byTag = Array.from(tagMap.values())
      .sort((a, b) => b.done + b.rest - (a.done + a.rest))
      .slice(0, 7)

    const totalFiles = problems.reduce((s, p) => s + p.files.length, 0)
    const totalBoards = problems.reduce((s, p) => s + p.boards.length, 0)
    const totalSolutions = problems.reduce((s, p) => s + p.solutions.length, 0)
    const starred = problems.filter((p) => p.starred).length

    // 近 14 天运行活跃度（无 isoDate 的历史数据不计入，避免伪造日期）
    const days = lastDays(14)
    const perDay = new Map<string, number>()
    for (const r of allRuns) {
      if (!r.isoDate) continue
      perDay.set(r.isoDate, (perDay.get(r.isoDate) ?? 0) + 1)
    }
    const activity = days.map((d) => ({ ...d, count: perDay.get(d.key) ?? 0 }))
    const activeDays = activity.filter((a) => a.count > 0).length
    const maxDayCount = Math.max(1, ...activity.map((a) => a.count))

    return {
      done,
      inProgress,
      todo,
      review,
      wrong,
      totalAttempts,
      allRuns,
      verifiedRuns,
      passedRuns,
      passRate,
      avgMs,
      byDifficulty,
      byTag,
      totalFiles,
      totalBoards,
      totalSolutions,
      starred,
      activity,
      activeDays,
      maxDayCount,
    }
  }, [problems])

  const reviewQueue = problems.filter(
    (p) => p.status === '需复习' || p.status === '错题' || p.nextReview,
  )
  const donePct = problems.length > 0 ? Math.round((stats.done / problems.length) * 100) : 0
  const openTasks = tasks.filter((t) => !t.done).length

  return (
    <ModuleGuard moduleId="stats">
      <PageHeader
        title="学习统计"
        tabs={
          <>
            {tabs.map((t) => {
              const isActive = activeTab === t.key
              return (
                <Link
                  key={t.key}
                  to={t.to}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'relative -mb-px px-3.5 py-2.5 text-[13px] font-medium no-underline transition-colors',
                    isActive
                      ? 'text-[var(--ink)] after:absolute after:inset-x-2 after:bottom-0 after:h-[2px] after:rounded-full after:bg-[var(--ink)]'
                      : 'text-[var(--muted)] hover:text-[var(--ink)]',
                  )}
                >
                  {t.label}
                </Link>
              )
            })}
          </>
        }
      />

      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* KPI row */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label="完成度"
              value={`${donePct}`}
              unit="%"
              hint={`${stats.done} / ${problems.length} 题已完成`}
            >
              <Meter value={stats.done} max={problems.length} />
            </StatCard>
            <StatCard
              label="运行通过率"
              value={stats.passRate !== null ? `${stats.passRate}` : '—'}
              unit={stats.passRate !== null ? '%' : undefined}
              hint={`${stats.verifiedRuns.length} 次已验证运行`}
            >
              <Meter value={stats.passedRuns} max={Math.max(1, stats.verifiedRuns.length)} />
            </StatCard>
            <StatCard
              label="平均耗时"
              value={stats.avgMs !== null ? `${stats.avgMs}` : '—'}
              unit={stats.avgMs !== null ? 'ms' : undefined}
              hint={`累计尝试 ${stats.totalAttempts} 次`}
            >
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--faint)]">
                <TrendingUp className="h-3 w-3" />
                仅统计真实执行
              </div>
            </StatCard>
            <StatCard
              label="复习压力"
              value={reviewQueue.length}
              unit="题"
              hint={`需复习 ${stats.review} · 错题 ${stats.wrong}`}
            >
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--faint)]">
                <CalendarClock className="h-3 w-3" />
                待办任务 {openTasks} 项
              </div>
            </StatCard>
          </div>

          {/* Status donut + activity */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <section className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]">
              <div className="mb-4 flex items-baseline justify-between">
                <h2 className="text-[13.5px] font-semibold text-[var(--ink)]">题目状态构成</h2>
                <span className="font-mono text-[11.5px] text-[var(--faint)] num">
                  共 {problems.length} 题
                </span>
              </div>
              <Donut
                total={problems.length}
                centerValue={`${donePct}%`}
                centerLabel="已完成"
                segments={[
                  { label: '已完成', value: stats.done, color: 'var(--accent)' },
                  { label: '进行中', value: stats.inProgress, color: 'var(--info)' },
                  { label: '需复习', value: stats.review, color: 'var(--warn)' },
                  { label: '错题', value: stats.wrong, color: 'var(--bad)' },
                  { label: '待做', value: stats.todo, color: 'var(--surface-3)' },
                ]}
              />
            </section>

            <section className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]">
              <div className="mb-4 flex items-baseline justify-between">
                <h2 className="text-[13.5px] font-semibold text-[var(--ink)]">近 14 天运行活跃度</h2>
                <span className="font-mono text-[11.5px] text-[var(--faint)] num">
                  {stats.activeDays} 天有记录
                </span>
              </div>
              <div className="flex h-[112px] items-end gap-[3px]">
                {stats.activity.map((d, i) => {
                  const h = d.count > 0 ? Math.max(6, (d.count / stats.maxDayCount) * 96) : 3
                  return (
                    <div
                      key={d.key}
                      className="group relative flex flex-1 flex-col items-center justify-end"
                      title={`${d.key} · ${d.count} 次运行`}
                    >
                      <div
                        className={cn(
                          'w-full rounded-[3px] transition-colors',
                          d.count > 0
                            ? 'bg-[var(--accent)]/80 group-hover:bg-[var(--accent)]'
                            : 'bg-[var(--surface-3)]',
                        )}
                        style={{ height: h }}
                      />
                      {(i === 0 || i === stats.activity.length - 1 || i === 6) && (
                        <span className="mt-1.5 font-mono text-[10px] text-[var(--faint)] num">
                          {d.label}
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-[11px] text-[var(--faint)]">
                <Flame className="h-3 w-3" />
                只有带日期的真实运行才计入，静态预检不算。
              </p>
            </section>
          </div>

          {/* Difficulty + tags */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]">
              <h2 className="mb-4 text-[13.5px] font-semibold text-[var(--ink)]">难度完成情况</h2>
              <ul className="space-y-4">
                {stats.byDifficulty.map((d) => {
                  const pct = d.total > 0 ? Math.round((d.done / d.total) * 100) : 0
                  return (
                    <li key={d.name}>
                      <div className="mb-1.5 flex items-baseline justify-between text-[12.5px]">
                        <span className="flex items-center gap-2 text-[var(--ink-2)]">
                          <Target
                            className={cn(
                              'h-3 w-3',
                              d.name === '简单' && 'text-[var(--ok)]',
                              d.name === '中等' && 'text-[var(--warn)]',
                              d.name === '困难' && 'text-[var(--bad)]',
                            )}
                          />
                          {d.name}
                        </span>
                        <span className="font-mono text-[11.5px] text-[var(--muted)] num">
                          {d.done}/{d.total}
                          <span className="ml-1 text-[10.5px] text-[var(--faint)]">{pct}%</span>
                        </span>
                      </div>
                      <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full">
                        <div
                          className="h-full rounded-l-full bg-[var(--accent)]"
                          style={{ width: `${pct}%` }}
                        />
                        <div className="h-full flex-1 rounded-r-full bg-[var(--surface-3)]" />
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>

            <section className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]">
              <div className="mb-4 flex items-baseline justify-between">
                <h2 className="text-[13.5px] font-semibold text-[var(--ink)]">知识点覆盖</h2>
                <span className="text-[11px] text-[var(--faint)]">按题量排序</span>
              </div>
              {stats.byTag.length === 0 ? (
                <p className="py-10 text-center text-[12.5px] text-[var(--muted)]">暂无标签数据</p>
              ) : (
                <ul className="space-y-2.5">
                  {stats.byTag.map((t) => {
                    const total = t.done + t.rest
                    const pct = total > 0 ? Math.round((t.done / total) * 100) : 0
                    return (
                      <li key={t.name} className="flex items-center gap-3 text-[12.5px]">
                        <span className="w-[68px] shrink-0 truncate text-[var(--ink-2)]">
                          {t.name}
                        </span>
                        <div className="flex-1">
                          <Meter value={t.done} max={Math.max(1, total)} />
                        </div>
                        <span className="w-12 shrink-0 text-right font-mono text-[11px] text-[var(--muted)] num">
                          {t.done}/{total}
                        </span>
                        <span className="w-8 shrink-0 text-right font-mono text-[10.5px] text-[var(--faint)] num">
                          {pct}%
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </div>

          {/* Assets */}
          <section className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]">
            <h2 className="mb-3 text-[13.5px] font-semibold text-[var(--ink)]">学习资产</h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                ['笔记', notes.length],
                ['代码文件', stats.totalFiles],
                ['画板', stats.totalBoards],
                ['解法存档', stats.totalSolutions],
              ].map(([label, value]) => (
                <div key={String(label)}>
                  <div className="font-mono text-[20px] font-semibold leading-none text-[var(--ink)] num">
                    {value}
                  </div>
                  <div className="mt-1 text-[11.5px] text-[var(--muted)]">{label}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {activeTab === 'review' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatCard label="待复习 + 错题" value={reviewQueue.length} unit="题" />
            <StatCard label="已收藏" value={stats.starred} unit="题" />
            <StatCard
              label="复习记录"
              value={problems.reduce((s, p) => s + p.reviewCount, 0)}
              unit="次"
            />
          </div>
          {reviewQueue.length === 0 ? (
            <div className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] py-16 text-center text-[13px] text-[var(--muted)]">
              目前没有标记为需复习或错题的题目。
            </div>
          ) : (
            <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-card)]">
              {reviewQueue.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11.5px] text-[var(--faint)]">{p.id}</span>
                      <span className="truncate font-medium text-[13px] text-[var(--ink)]">
                        {p.title}
                      </span>
                      <Badge tone={p.status === '错题' ? 'bad' : 'warn'}>{p.status}</Badge>
                    </div>
                    <p className="mt-1 truncate text-[12px] text-[var(--muted)]">
                      {p.reviewReason ?? p.nextReview ?? '建议重做关键边界用例'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      selectProblem(p.id)
                      navigate(`/workspace/${p.id}`)
                    }}
                    className="flex shrink-0 items-center gap-1 text-[12.5px] font-medium text-[var(--accent-ink)] hover:underline cursor-pointer"
                  >
                    去重做
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {activeTab === 'history' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="运行记录" value={stats.allRuns.length} unit="条" />
            <StatCard label="已验证" value={stats.verifiedRuns.length} unit="次" />
            <StatCard label="通过" value={stats.passedRuns} unit="次" />
            <StatCard
              label="通过率"
              value={stats.passRate ?? '—'}
              unit={stats.passRate !== null ? '%' : undefined}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <section className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-card)]">
              <h2 className="border-b border-[var(--line)] px-4 py-3 text-[13px] font-semibold text-[var(--ink)]">
                运行评测流水
              </h2>
              {stats.allRuns.length === 0 ? (
                <p className="py-12 text-center text-[12.5px] text-[var(--muted)]">暂无运行记录。</p>
              ) : (
                <ul className="divide-y divide-[var(--line)]">
                  {stats.allRuns.slice(0, 15).map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate text-[12.5px] font-medium text-[var(--ink)]">
                          <span className="mr-1.5 font-mono text-[11px] text-[var(--faint)]">
                            #{r.problemId}
                          </span>
                          {r.problemTitle}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-[var(--muted)] num">
                          {r.isoDate ? `${r.isoDate} ` : ''}
                          {r.at} · {r.ms} ms · {r.mem}
                        </div>
                      </div>
                      <Badge
                        tone={r.status === 'pass' ? 'ok' : r.status === 'skipped' ? 'outline' : 'bad'}
                      >
                        {r.status === 'compile_error'
                          ? '编译错误'
                          : r.status === 'skipped'
                            ? '未验证'
                            : `${r.passed}/${r.total}`}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-card)]">
              <h2 className="border-b border-[var(--line)] px-4 py-3 text-[13px] font-semibold text-[var(--ink)]">
                操作历史
              </h2>
              {actionHistory.length === 0 ? (
                <p className="py-12 text-center text-[12.5px] text-[var(--muted)]">
                  暂无操作记录。
                </p>
              ) : (
                <ul className="divide-y divide-[var(--line)]">
                  {actionHistory.map((act) => (
                    <li
                      key={act.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-[12.5px]"
                    >
                      <span className="truncate text-[var(--ink-2)]">{act.label}</span>
                      <span className="shrink-0 font-mono text-[11px] text-[var(--faint)] num">
                        {act.at}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </ModuleGuard>
  )
}
