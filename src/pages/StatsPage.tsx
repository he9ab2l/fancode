import { useMemo } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts'
import AppShell from '../components/AppShell'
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

export default function StatsPage() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { problems, notes, actionHistory, selectProblem } = useStore()

  const activeTab = pathname.startsWith('/stats/review')
    ? 'review'
    : pathname.startsWith('/stats/history')
      ? 'history'
      : 'overview'

  const stats = useMemo(() => {
    const done = problems.filter((p) => p.status === '已完成').length
    const inProgress = problems.filter((p) => p.status === '进行中').length
    const review = problems.filter((p) => p.status === '需复习' || p.status === '错题').length
    const totalAttempts = problems.reduce((s, p) => s + p.attempts, 0)
    const allRuns = problems.flatMap((p) =>
      p.runHistory.map((r) => ({ ...r, problemId: p.id, problemTitle: p.title })),
    )
    // 本地静态预检不执行用例，不得进入通过率分母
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

    return {
      done,
      inProgress,
      review,
      totalAttempts,
      allRuns,
      passRate,
      byDifficulty,
      byTag,
      totalFiles,
      totalBoards,
    }
  }, [problems])

  const reviewQueue = problems.filter((p) => p.status === '需复习' || p.status === '错题' || p.nextReview)

  return (
    <ModuleGuard moduleId="stats">
      <AppShell>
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
                      'relative px-3 py-2 text-[12.5px] font-medium no-underline transition-colors',
                      isActive
                        ? 'text-[var(--ink)] after:absolute after:inset-x-1 after:bottom-0 after:h-[1.5px] after:bg-[var(--ink)]'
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
            {/* Real KPI Strip */}
            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--line)] sm:grid-cols-5">
              <div className="bg-[var(--surface)] p-4">
                <div className="text-[12px] text-[var(--muted)]">已完成</div>
                <div className="mt-1 font-mono text-[20px] font-semibold num">
                  {stats.done} <span className="text-[12px] font-normal text-[var(--muted)]">/ {problems.length}</span>
                </div>
              </div>
              <div className="bg-[var(--surface)] p-4">
                <div className="text-[12px] text-[var(--muted)]">进行中</div>
                <div className="mt-1 font-mono text-[20px] font-semibold num">{stats.inProgress}</div>
              </div>
              <div className="bg-[var(--surface)] p-4">
                <div className="text-[12px] text-[var(--muted)]">待复习 / 错题</div>
                <div className="mt-1 font-mono text-[20px] font-semibold num">{stats.review}</div>
              </div>
              <div className="bg-[var(--surface)] p-4">
                <div className="text-[12px] text-[var(--muted)]">运行记录 / 通过率</div>
                <div className="mt-1 font-mono text-[20px] font-semibold num">
                  {stats.allRuns.length}{' '}
                  <span className="text-[12px] font-normal text-[var(--muted)]">
                    ({stats.passRate !== null ? `${stats.passRate}%` : '—'})
                  </span>
                </div>
              </div>
              <div className="bg-[var(--surface)] p-4">
                <div className="text-[12px] text-[var(--muted)]">学习资产</div>
                <div className="mt-1 font-mono text-[14px] font-semibold text-[var(--ink)] num">
                  {stats.totalFiles} 文件 · {stats.totalBoards} 板 · {notes.length} 笔记
                </div>
              </div>
            </div>

            {/* Recharts Charts */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <section className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-4">
                <h2 className="mb-3 text-[13.5px] font-semibold text-[var(--ink)]">难度覆盖分布</h2>
                <div className="h-[240px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.byDifficulty} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <RechartsTooltip
                        contentStyle={{
                          background: 'var(--surface)',
                          borderColor: 'var(--line)',
                          borderRadius: '8px',
                          fontSize: '12px',
                          color: 'var(--ink)',
                        }}
                      />
                      <Bar dataKey="已完成" stackId="a" fill="var(--accent)" radius={[0, 0, 4, 4]} />
                      <Bar dataKey="未完成" stackId="a" fill="var(--surface-3)" radius={[4, 4, 0, 0]} />
                      <Legend
                        wrapperStyle={{ fontSize: '12px', color: 'var(--muted)' }}
                        iconType="square"
                        iconSize={9}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-4">
                <h2 className="mb-3 text-[13.5px] font-semibold text-[var(--ink)]">高频标签题量分布</h2>
                {stats.byTag.length === 0 ? (
                  <div className="flex h-[240px] items-center justify-center text-[12.5px] text-[var(--muted)]">
                    暂无标签数据
                  </div>
                ) : (
                  <div className="h-[240px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.byTag} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
                        <XAxis dataKey="name" interval={0} tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                        <RechartsTooltip
                          contentStyle={{
                            background: 'var(--surface)',
                            borderColor: 'var(--line)',
                            borderRadius: '8px',
                            fontSize: '12px',
                            color: 'var(--ink)',
                          }}
                        />
                        <Bar dataKey="已完成" stackId="a" fill="var(--accent)" radius={[0, 0, 4, 4]} />
                        <Bar dataKey="未完成" stackId="a" fill="var(--surface-3)" radius={[4, 4, 0, 0]} />
                        <Legend
                          wrapperStyle={{ fontSize: '12px', color: 'var(--muted)' }}
                          iconType="square"
                          iconSize={9}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {activeTab === 'review' && (
          <div className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)]">
            {reviewQueue.length === 0 ? (
              <p className="py-12 text-center text-[13px] text-[var(--muted)]">目前没有标记为需复习或错题的题目。</p>
            ) : (
              <div className="divide-y divide-[var(--line)]">
                {reviewQueue.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[12px] text-[var(--muted)]">#{p.id}</span>
                        <span className="font-medium text-[var(--ink)]">{p.title}</span>
                        <Badge tone="warn">{p.status}</Badge>
                      </div>
                      <p className="mt-0.5 text-[12px] text-[var(--muted)]">
                        {p.reviewReason ?? p.nextReview ?? '建议重做关键边界用例'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        selectProblem(p.id)
                        navigate(`/workspace/${p.id}`)
                      }}
                      className="shrink-0 text-[12.5px] font-medium text-[var(--accent-ink)] hover:underline cursor-pointer"
                    >
                      去重做 →
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'history' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-4">
              <h2 className="mb-3 text-[14px] font-semibold text-[var(--ink)]">运行评测流水</h2>
              {stats.allRuns.length === 0 ? (
                <p className="py-8 text-center text-[12.5px] text-[var(--muted)]">暂无运行记录。</p>
              ) : (
                <div className="divide-y divide-[var(--line)]">
                  {stats.allRuns.slice(0, 15).map((r) => (
                    <div key={r.id} className="flex items-center justify-between py-2 text-[12.5px]">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-[var(--ink)]">
                          #{r.problemId} {r.problemTitle}
                        </div>
                        <div className="text-[11px] text-[var(--muted)]">
                          {r.isoDate ? `${r.isoDate} ` : ''}{r.at} · {r.ms} ms · {r.mem}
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
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-4">
              <h2 className="mb-3 text-[14px] font-semibold text-[var(--ink)]">操作历史</h2>
              <div className="divide-y divide-[var(--line)]">
                {actionHistory.map((act) => (
                  <div key={act.id} className="flex items-center justify-between py-2 text-[12.5px]">
                    <span className="truncate text-[var(--ink-2)]">{act.label}</span>
                    <span className="shrink-0 font-mono text-[11px] text-[var(--faint)] num">{act.at}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </AppShell>
    </ModuleGuard>
  )
}
