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
import { Badge, EmptyState } from '../components/ui'
import { useStoreShallow } from '../lib/store'
import { cn } from '../lib/utils'

const STATS_TABS = [
  { to: '/stats', label: '概览与分布', key: 'overview' },
  { to: '/stats/review', label: '复习队列', key: 'review' },
  { to: '/stats/history', label: '运行与操作记录', key: 'history' },
]

export default function StatsPage() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { problems, notesCount, actionHistory, selectProblem } = useStoreShallow((s) => ({
    problems: s.problems,
    notesCount: s.notes.length,
    actionHistory: s.actionHistory,
    selectProblem: s.selectProblem,
  }))

  const activeTab = pathname.startsWith('/stats/review')
    ? 'review'
    : pathname.startsWith('/stats/history')
      ? 'history'
      : 'overview'

  const stats = useMemo(() => {
    const done = problems.filter((p) => p.status === '已完成').length
    const inProgress = problems.filter((p) => p.status === '进行中').length
    const review = problems.filter((p) => p.status === '需复习' || p.status === '错题').length

    const allRuns = problems
      .flatMap((p) => p.runHistory.map((r) => ({ ...r, problemId: p.id, problemTitle: p.title })))
      .sort((a, b) => {
        const ka = `${a.isoDate ?? '0000-00-00'} ${a.at}`
        const kb = `${b.isoDate ?? '0000-00-00'} ${b.at}`
        return kb.localeCompare(ka)
      })

    // 本地静态预检未执行用例，不计入通过率分母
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
      allRuns,
      passRate,
      byDifficulty,
      byTag,
      totalFiles,
      totalBoards,
    }
  }, [problems])

  const reviewQueue = useMemo(
    () => problems.filter((p) => p.status === '需复习' || p.status === '错题' || p.nextReview),
    [problems],
  )

  return (
    <ModuleGuard moduleId="stats">
      <AppShell>
        <PageHeader
          title="统计"
          description="按当前题库与已保存的运行记录实时汇总，不包含模拟数据。"
          tabs={
            <>
              {STATS_TABS.map((t) => {
                const isActive = activeTab === t.key
                return (
                  <Link
                    key={t.key}
                    to={t.to}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'relative px-2.5 py-2 text-[13px] font-medium no-underline transition-colors duration-[var(--m-in)]',
                      isActive
                        ? 'text-[var(--ink)] after:absolute after:inset-x-0 after:bottom-0 after:h-[1.5px] after:bg-[var(--ink)]'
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
          <div className="fc-section-stack">
            {/* Clean 4-column flat KPI strip (uniform typography, responsive on mobile) */}
            <section aria-label="核心统计" className="grid grid-cols-2 gap-6 py-1 sm:grid-cols-4">
              <div>
                <div className="text-[12px] text-[var(--muted)]">已完成题目</div>
                <div className="mt-1 font-mono text-[22px] font-semibold text-[var(--ink)] num">
                  {stats.done}{' '}
                  <span className="text-[13px] font-normal text-[var(--muted)]">/ {problems.length}</span>
                </div>
              </div>
              <div>
                <div className="text-[12px] text-[var(--muted)]">进行中 / 待复习</div>
                <div className="mt-1 font-mono text-[22px] font-semibold text-[var(--ink)] num">
                  {stats.inProgress}{' '}
                  <span className="text-[13px] font-normal text-[var(--muted)]">/ {stats.review}</span>
                </div>
              </div>
              <div>
                <div className="text-[12px] text-[var(--muted)]">运行次数与通过率</div>
                <div className="mt-1 font-mono text-[22px] font-semibold text-[var(--ink)] num">
                  {stats.allRuns.length}{' '}
                  <span className="text-[13px] font-normal text-[var(--muted)]">
                    ({stats.passRate !== null ? `${stats.passRate}%` : '—'})
                  </span>
                </div>
              </div>
              <div>
                <div className="text-[12px] text-[var(--muted)]">文件 / 画板 / 笔记</div>
                <div className="mt-1 font-mono text-[22px] font-semibold text-[var(--ink)] num">
                  {stats.totalFiles}
                  <span className="mx-1 text-[13px] font-normal text-[var(--faint)]">/</span>
                  {stats.totalBoards}
                  <span className="mx-1 text-[13px] font-normal text-[var(--faint)]">/</span>
                  {notesCount}
                </div>
              </div>
            </section>

            {/* Recharts Charts — flat background panels without nested borders */}
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
              <section className="space-y-3">
                <h2 className="text-[14.5px] font-semibold tracking-[-0.015em] text-[var(--ink)]">难度分布</h2>
                <div className="h-[250px] w-full rounded-[var(--radius-lg)] bg-[var(--bg)]/60 p-3">
                  <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 420, height: 226 }}>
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
                      <Legend wrapperStyle={{ fontSize: '12px', color: 'var(--muted)' }} />
                      <Bar dataKey="已完成" stackId="a" fill="var(--accent)" maxBarSize={40} />
                      <Bar dataKey="未完成" stackId="a" fill="var(--surface-3)" radius={[4, 4, 0, 0]} maxBarSize={40} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="space-y-3">
                <h2 className="text-[14.5px] font-semibold tracking-[-0.015em] text-[var(--ink)]">高频标签题量</h2>
                {stats.byTag.length === 0 ? (
                  <EmptyState title="暂无标签数据" className="h-[250px] rounded-[var(--radius-lg)] bg-[var(--bg)]/60" />
                ) : (
                  <div className="h-[250px] w-full rounded-[var(--radius-lg)] bg-[var(--bg)]/60 p-3">
                    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 420, height: 226 }}>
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
                        <Legend wrapperStyle={{ fontSize: '12px', color: 'var(--muted)' }} />
                        <Bar dataKey="已完成" stackId="a" fill="var(--accent)" maxBarSize={32} />
                        <Bar dataKey="未完成" stackId="a" fill="var(--surface-3)" radius={[4, 4, 0, 0]} maxBarSize={32} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {activeTab === 'review' && (
          <div>
            {reviewQueue.length === 0 ? (
              <EmptyState title="暂无待复习题目" description="在题库中把题目状态标为「需复习」或「错题」后会出现在这里。" />
            ) : (
              <div className="divide-y divide-[var(--line)]">
                {reviewQueue.map((p) => (
                  <div key={p.id} className="fc-row-pad flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[12px] text-[var(--muted)] num">#{p.id}</span>
                        <span className="font-medium text-[var(--ink)]">{p.title}</span>
                        <Badge tone="warn">{p.status}</Badge>
                      </div>
                      <p className="mt-0.5 text-[12.5px] text-[var(--muted)]">
                        {p.reviewReason ?? p.nextReview ?? '建议重点复查边界用例与复杂度'}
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
                      打开编码台
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'history' && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <section className="space-y-3">
              <h2 className="text-[14.5px] font-semibold tracking-[-0.015em] text-[var(--ink)]">运行记录</h2>
              {stats.allRuns.length === 0 ? (
                <EmptyState title="暂无运行记录" description="在编码台运行代码后会自动记录在这里。" className="py-8" />
              ) : (
                <div className="divide-y divide-[var(--line)]">
                  {stats.allRuns.slice(0, 15).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        selectProblem(r.problemId)
                        navigate(`/workspace/${r.problemId}`)
                      }}
                      className="fc-row-pad flex w-full items-center justify-between gap-3 text-left text-[13px] transition-colors duration-[var(--m-in)] hover:bg-[var(--surface-2)]/45 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-[var(--ink)]">
                          <span className="mr-1.5 font-mono text-[12px] text-[var(--muted)] num">#{r.problemId}</span>
                          {r.problemTitle}
                        </div>
                        <div className="text-[11.5px] text-[var(--muted)] num">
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

            <section className="space-y-3">
              <h2 className="text-[14.5px] font-semibold tracking-[-0.015em] text-[var(--ink)]">操作记录</h2>
              {actionHistory.length === 0 ? (
                <EmptyState title="暂无操作记录" className="py-8" />
              ) : (
                <div className="divide-y divide-[var(--line)]">
                  {actionHistory.map((act) => (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => navigate(act.route || '/overview')}
                      className="fc-row-pad flex w-full items-center justify-between gap-3 text-left text-[13px] transition-colors duration-[var(--m-in)] hover:bg-[var(--surface-2)]/45 cursor-pointer"
                    >
                      <span className="truncate text-[var(--ink-2)]">{act.label}</span>
                      <span className="shrink-0 font-mono text-[11.5px] text-[var(--faint)] num">{act.at}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </AppShell>
    </ModuleGuard>
  )
}
