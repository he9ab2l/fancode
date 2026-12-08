import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import ModuleGuard from '../components/ModuleGuard'
import PageHeader from '../components/PageHeader'
import { Badge, SearchInput, Select } from '../components/ui'
import type { Difficulty, ProblemStatus } from '../lib/data'
import { useStore } from '../lib/store'
import { cn } from '../lib/utils'

const tabs = [
  { to: '/stats', label: '总览', key: 'overview' },
  { to: '/stats/records', label: '刷题记录', key: 'records' },
]

const DIFF_ORDER: readonly Difficulty[] = ['简单', '中等', '困难']
const STATUS_OPTIONS: readonly ProblemStatus[] = ['待做', '进行中', '已完成', '需复习', '错题']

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
  tone?: 'accent' | 'warn' | 'muted'
}) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
      <div
        className={cn(
          'h-full rounded-full transition-[width] duration-300 ease-[var(--ease-out)]',
          tone === 'accent' ? 'bg-[var(--accent)]' : tone === 'warn' ? 'bg-[var(--warn)]' : 'bg-[var(--muted)]',
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

function MetricCell({
  label,
  value,
  unit,
  className,
}: {
  label: string
  value: string | number
  unit?: string
  className?: string
}) {
  return (
    <div className={cn('py-3.5', className)}>
      <div className="text-[11.5px] text-[var(--muted)]">{label}</div>
      <div className="mt-1 flex items-baseline gap-1 font-mono text-[22px] font-semibold leading-none tracking-[-0.02em] text-[var(--ink)] num">
        <span>{value}</span>
        {unit && <span className="text-[12px] font-normal text-[var(--faint)]">{unit}</span>}
      </div>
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
    <div className="flex items-center gap-6">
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
  const { problems, notes, selectProblem } = useStore()

  const activeTab = pathname.startsWith('/stats/records') ? 'records' : 'overview'

  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | ProblemStatus>('all')
  const [diffFilter, setDiffFilter] = useState<'all' | Difficulty>('all')
  const [sortBy, setSortBy] = useState<'recent' | 'attempts' | 'id'>('recent')

  const stats = useMemo(() => {
    const done = problems.filter((p) => p.status === '已完成').length
    const inProgress = problems.filter((p) => p.status === '进行中').length
    const todo = problems.filter((p) => p.status === '待做').length
    const review = problems.filter((p) => p.status === '需复习').length
    const wrong = problems.filter((p) => p.status === '错题').length
    const totalAttempts = problems.reduce((s, p) => s + p.attempts, 0)
    const attemptedProblems = problems.filter((p) => p.attempts > 0).length
    const avgAttempts = attemptedProblems > 0 ? Math.round((totalAttempts / attemptedProblems) * 10) / 10 : 0
    const multiSolutionCount = problems.filter((p) => p.solutions.length >= 2).length

    const allRuns = problems.flatMap((p) => p.runHistory)
    const verifiedRuns = allRuns.filter((r) => r.status !== 'skipped')
    const passedRuns = verifiedRuns.filter((r) => r.status === 'pass').length
    const passRate = verifiedRuns.length > 0 ? Math.round((passedRuns / verifiedRuns.length) * 100) : null
    const avgMs =
      verifiedRuns.length > 0
        ? Math.round((verifiedRuns.reduce((s, r) => s + r.ms, 0) / verifiedRuns.length) * 10) / 10
        : null

    const byDifficulty = DIFF_ORDER.map((diff) => {
      const group = problems.filter((p) => p.difficulty === diff)
      const d = group.filter((p) => p.status === '已完成').length
      return { name: diff, done: d, total: group.length }
    })

    const tagMap = new Map<string, { name: string; done: number; total: number }>()
    for (const p of problems) {
      for (const tag of p.tags) {
        const cur = tagMap.get(tag) ?? { name: tag, done: 0, total: 0 }
        cur.total += 1
        if (p.status === '已完成') cur.done += 1
        tagMap.set(tag, cur)
      }
    }
    const byTag = Array.from(tagMap.values())
      .sort((a, b) => b.total - a.total || a.done - b.done)
      .slice(0, 8)

    const sourceMap = new Map<string, { name: string; done: number; total: number }>()
    for (const p of problems) {
      const src = p.source.split(/\s+#|\s+/)[0] || p.source || '其他'
      const cur = sourceMap.get(src) ?? { name: src, done: 0, total: 0 }
      cur.total += 1
      if (p.status === '已完成') cur.done += 1
      sourceMap.set(src, cur)
    }
    const bySource = Array.from(sourceMap.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 5)

    const totalFiles = problems.reduce((s, p) => s + p.files.length, 0)
    const totalBoards = problems.reduce((s, p) => s + p.boards.length, 0)
    const totalSolutions = problems.reduce((s, p) => s + p.solutions.length, 0)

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
      avgAttempts,
      multiSolutionCount,
      passRate,
      avgMs,
      byDifficulty,
      byTag,
      bySource,
      totalFiles,
      totalBoards,
      totalSolutions,
      activity,
      activeDays,
      maxDayCount,
    }
  }, [problems])

  const filteredRecords = useMemo(() => {
    const q = query.trim().toLowerCase()
    const base = problems.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false
      if (diffFilter !== 'all' && p.difficulty !== diffFilter) return false
      if (q && !p.title.toLowerCase().includes(q) && !p.id.toLowerCase().includes(q) && !p.tags.some((t) => t.toLowerCase().includes(q))) {
        return false
      }
      return true
    })
    return [...base].sort((a, b) => {
      if (sortBy === 'attempts') return b.attempts - a.attempts
      if (sortBy === 'id') return Number(a.id) - Number(b.id)
      return b.runHistory.length - a.runHistory.length || b.attempts - a.attempts
    })
  }, [problems, query, statusFilter, diffFilter, sortBy])

  const donePct = problems.length > 0 ? Math.round((stats.done / problems.length) * 100) : 0

  return (
    <ModuleGuard moduleId="stats">
      <PageHeader
        title="学习统计"
        tabKey={activeTab}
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
                    'relative px-3.5 py-2.5 text-[13px] font-medium no-underline transition-colors',
                    isActive ? 'text-[var(--ink)]' : 'text-[var(--muted)] hover:text-[var(--ink)]',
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
        <div className="divide-y divide-[var(--line)]">
          {/* Top 4-Metric Hairline Strip */}
          <div className="grid grid-cols-2 border-t border-[var(--line)] sm:grid-cols-4 sm:divide-x sm:divide-[var(--line)]">
            <MetricCell label="已完成" value={stats.done} unit={`/ ${problems.length}`} className="sm:pr-5" />
            <MetricCell
              label="运行通过率"
              value={stats.passRate !== null ? stats.passRate : '—'}
              unit={stats.passRate !== null ? '%' : undefined}
              className="sm:px-5"
            />
            <MetricCell label="累计尝试" value={stats.totalAttempts} unit="次" className="sm:px-5" />
            <MetricCell
              label="平均耗时"
              value={stats.avgMs !== null ? stats.avgMs : '—'}
              unit={stats.avgMs !== null ? 'ms' : undefined}
              className="sm:pl-5"
            />
          </div>

          {/* Row 2: Status Distribution + 14-Day Activity */}
          <div className="grid grid-cols-1 divide-y divide-[var(--line)] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
            <section className="py-5 lg:pr-8">
              <div className="mb-4 flex items-baseline justify-between">
                <h2 className="text-[13.5px] font-semibold text-[var(--ink)]">状态分布</h2>
                <span className="font-mono text-[11.5px] text-[var(--faint)] num">{problems.length}</span>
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

            <section className="py-5 lg:pl-8">
              <div className="mb-4 flex items-baseline justify-between">
                <h2 className="text-[13.5px] font-semibold text-[var(--ink)]">近 14 天活跃度</h2>
                <span className="font-mono text-[11.5px] text-[var(--faint)] num">{stats.activeDays} 天</span>
              </div>
              <div className="flex h-[108px] items-end gap-1.5">
                {stats.activity.map((d) => {
                  const h = d.count > 0 ? Math.max(10, Math.round((d.count / stats.maxDayCount) * 100)) : 3
                  return (
                    <div
                      key={d.key}
                      className="group flex h-full flex-1 items-end"
                      title={`${d.key} · ${d.count} 次`}
                    >
                      <div
                        className={cn(
                          'w-full rounded-[3px] transition-colors duration-150',
                          d.count > 0
                            ? 'bg-[var(--accent)]/85 group-hover:bg-[var(--accent)]'
                            : 'bg-[var(--surface-3)]',
                        )}
                        style={{ height: h }}
                      />
                    </div>
                  )
                })}
              </div>
              <div className="mt-2 flex items-center justify-between font-mono text-[10.5px] text-[var(--faint)] num">
                <span>{stats.activity[0]?.key.slice(5)}</span>
                <span>{stats.activity[6]?.key.slice(5)}</span>
                <span>{stats.activity[stats.activity.length - 1]?.key.slice(5)}</span>
              </div>
            </section>
          </div>

          {/* Row 3: Difficulty + Knowledge Tag Mastery */}
          <div className="grid grid-cols-1 divide-y divide-[var(--line)] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
            <section className="py-5 lg:pr-8">
              <h2 className="mb-4 text-[13.5px] font-semibold text-[var(--ink)]">难度进度</h2>
              <ul className="space-y-4">
                {stats.byDifficulty.map((d) => {
                  const pct = d.total > 0 ? Math.round((d.done / d.total) * 100) : 0
                  return (
                    <li key={d.name}>
                      <div className="mb-1.5 flex items-baseline justify-between text-[12.5px]">
                        <span
                          className={cn(
                            'font-medium',
                            d.name === '简单' && 'text-[var(--ok)]',
                            d.name === '中等' && 'text-[var(--warn)]',
                            d.name === '困难' && 'text-[var(--bad)]',
                          )}
                        >
                          {d.name}
                        </span>
                        <span className="font-mono text-[11.5px] text-[var(--muted)] num">
                          {d.done}/{d.total}
                          <span className="ml-1.5 text-[10.5px] text-[var(--faint)]">{pct}%</span>
                        </span>
                      </div>
                      <Meter value={d.done} max={Math.max(1, d.total)} />
                    </li>
                  )
                })}
              </ul>
            </section>

            <section className="py-5 lg:pl-8">
              <h2 className="mb-4 text-[13.5px] font-semibold text-[var(--ink)]">知识点掌握</h2>
              {stats.byTag.length === 0 ? (
                <p className="py-8 text-center text-[12.5px] text-[var(--muted)]">暂无标签数据</p>
              ) : (
                <ul className="space-y-2.5">
                  {stats.byTag.map((t) => {
                    const pct = t.total > 0 ? Math.round((t.done / t.total) * 100) : 0
                    return (
                      <li key={t.name} className="flex items-center gap-3 text-[12.5px]">
                        <span className="w-[68px] shrink-0 truncate text-[var(--ink-2)]">{t.name}</span>
                        <div className="flex-1">
                          <Meter
                            value={t.done}
                            max={Math.max(1, t.total)}
                            tone={pct === 0 ? 'muted' : pct < 50 ? 'warn' : 'accent'}
                          />
                        </div>
                        <span className="w-10 shrink-0 text-right font-mono text-[11.5px] text-[var(--muted)] num">
                          {t.done}/{t.total}
                        </span>
                        <span className="w-9 shrink-0 text-right font-mono text-[10.5px] text-[var(--faint)] num">
                          {pct}%
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </div>

          {/* Row 4: Problem Sources + Practice Depth & Assets */}
          <div className="grid grid-cols-1 divide-y divide-[var(--line)] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
            <section className="py-5 lg:pr-8">
              <h2 className="mb-4 text-[13.5px] font-semibold text-[var(--ink)]">题源分布</h2>
              <ul className="space-y-2.5">
                {stats.bySource.map((s) => (
                  <li key={s.name} className="flex items-center gap-3 text-[12.5px]">
                    <span className="w-[84px] shrink-0 truncate text-[var(--ink-2)]">{s.name}</span>
                    <div className="flex-1">
                      <Meter value={s.done} max={Math.max(1, s.total)} />
                    </div>
                    <span className="w-12 shrink-0 text-right font-mono text-[11.5px] text-[var(--muted)] num">
                      {s.done}/{s.total}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="py-5 lg:pl-8">
              <h2 className="mb-4 text-[13.5px] font-semibold text-[var(--ink)]">投入与沉淀</h2>
              <div className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
                {[
                  ['题均尝试', `${stats.avgAttempts}`],
                  ['多解法题', `${stats.multiSolutionCount}`],
                  ['解法存档', `${stats.totalSolutions}`],
                  ['笔记', `${notes.length}`],
                  ['画板', `${stats.totalBoards}`],
                  ['代码文件', `${stats.totalFiles}`],
                ].map(([label, value]) => (
                  <div key={label}>
                    <div className="text-[11.5px] text-[var(--muted)]">{label}</div>
                    <div className="mt-1 font-mono text-[18px] font-semibold leading-none text-[var(--ink)] num">
                      {value}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {activeTab === 'records' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput
                value={query}
                onValueChange={setQuery}
                placeholder="搜索编号、题目或标签…"
                className="w-full sm:w-60"
              />
              <Select
                aria-label="按状态筛选"
                size="sm"
                value={statusFilter}
                onValueChange={(v) => setStatusFilter(v as 'all' | ProblemStatus)}
                items={[
                  { value: 'all', label: '全部状态' },
                  ...STATUS_OPTIONS.map((s) => ({ value: s, label: s })),
                ]}
              />
              <Select
                aria-label="按难度筛选"
                size="sm"
                value={diffFilter}
                onValueChange={(v) => setDiffFilter(v as 'all' | Difficulty)}
                items={[
                  { value: 'all', label: '全部难度' },
                  ...DIFF_ORDER.map((d) => ({ value: d, label: d })),
                ]}
              />
            </div>

            <Select
              aria-label="排序方式"
              size="sm"
              value={sortBy}
              onValueChange={(v) => setSortBy(v as typeof sortBy)}
              items={[
                { value: 'recent', label: '按活跃度' },
                { value: 'attempts', label: '按尝试次数' },
                { value: 'id', label: '按编号' },
              ]}
            />
          </div>

          <div className="overflow-x-auto border-y border-[var(--line)]">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[var(--line)] text-[11.5px] font-medium text-[var(--muted)]">
                  <th scope="col" className="w-16 py-2.5 pr-3">编号</th>
                  <th scope="col" className="py-2.5 pr-3">题目</th>
                  <th scope="col" className="w-18 py-2.5 pr-3">难度</th>
                  <th scope="col" className="w-20 py-2.5 pr-3">状态</th>
                  <th scope="col" className="w-20 py-2.5 pr-3">用例</th>
                  <th scope="col" className="w-18 py-2.5 pr-3">尝试</th>
                  <th scope="col" className="w-28 py-2.5 pr-3">复杂度</th>
                  <th scope="col" className="w-24 py-2.5 pr-3">最近更新</th>
                  <th scope="col" className="w-16 py-2.5 text-right" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {filteredRecords.map((p) => {
                  const passed = p.cases.filter((c) => c.status === 'pass').length
                  return (
                    <tr key={p.id} className="group transition-colors hover:bg-[var(--surface-2)]/50">
                      <td className="py-2.5 pr-3 font-mono text-[12px] text-[var(--faint)] num">{p.id}</td>
                      <td className="py-2.5 pr-3">
                        <button
                          type="button"
                          onClick={() => {
                            selectProblem(p.id)
                            navigate(`/workspace/${p.id}`)
                          }}
                          className="font-medium text-[var(--ink)] hover:text-[var(--accent-ink)] text-left cursor-pointer"
                        >
                          {p.title}
                        </button>
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge tone={p.difficulty === '简单' ? 'ok' : p.difficulty === '中等' ? 'warn' : 'bad'}>
                          {p.difficulty}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-3 text-[12px] text-[var(--ink-2)]">{p.status}</td>
                      <td className="py-2.5 pr-3 font-mono text-[12px] text-[var(--muted)] num">
                        {passed}/{p.cases.length}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[12px] text-[var(--muted)] num">{p.attempts}</td>
                      <td className="py-2.5 pr-3 font-mono text-[11.5px] text-[var(--faint)]">
                        {p.timeComplexity} · {p.spaceComplexity}
                      </td>
                      <td className="py-2.5 pr-3 text-[12px] text-[var(--faint)]">{p.updatedAt}</td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            selectProblem(p.id)
                            navigate(`/workspace/${p.id}`)
                          }}
                          className="fc-press inline-flex items-center gap-0.5 text-[12px] font-medium text-[var(--accent-ink)] hover:underline cursor-pointer"
                        >
                          <span>{p.status === '已完成' ? '重做' : '继续'}</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
                {filteredRecords.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-[13px] text-[var(--muted)]">
                      没有匹配的刷题记录
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </ModuleGuard>
  )
}
