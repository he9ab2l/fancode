import { Link, useLocation } from 'react-router-dom'
import AppShell from '../components/AppShell'
import PageHeader from '../components/PageHeader'
import Panel from '../components/Panel'
import { ActivityHeatmap, TagBars, WeekBars } from '../components/Charts'
import { categoryStats, dsStats, monthStats, summaryMetrics, weekStats } from '../lib/data'
import { useStore } from '../lib/store'
import './overview.css'
import './stats.css'

const hours = [
  0, 0, 0, 0, 0, 0, 2, 8, 14, 26, 58, 42, 24, 38, 62, 78, 51, 34, 29, 47, 84, 66, 31, 12,
]
const maxHour = Math.max(...hours)

const tabs = [
  { to: '/stats', label: '总览', key: 'overview' },
  { to: '/stats/skills', label: '能力分布', key: 'skills' },
  { to: '/stats/review', label: '复习队列', key: 'review' },
  { to: '/stats/history', label: '历史', key: 'history' },
]

function tabKey(pathname: string) {
  if (pathname.startsWith('/stats/skills')) return 'skills'
  if (pathname.startsWith('/stats/review')) return 'review'
  if (pathname.startsWith('/stats/history')) return 'history'
  return 'overview'
}

export default function StatsPage() {
  const { pathname } = useLocation()
  const active = tabKey(pathname)
  const { problems, notes, actionHistory } = useStore()
  const done = problems.filter((p) => p.status === '已完成').length
  const review = problems.filter((p) => p.status === '需复习').length
  const practiced = problems.filter((p) => p.attempts > 0).length
  const totalAttempts = problems.reduce((sum, p) => sum + p.attempts, 0)
  const totalFiles = problems.reduce((sum, p) => sum + p.files.length, 0)
  const totalBoards = problems.reduce((sum, p) => sum + p.boards.length, 0)
  const weak = [...categoryStats, ...dsStats]
    .map((row) => ({ ...row, pct: row.total ? Math.round((row.done / row.total) * 100) : 0 }))
    .sort((a, b) => a.pct - b.pct)
    .slice(0, 5)
  const queue = problems.filter((p) => p.status === '需复习' || p.status === '错题')

  return (
    <AppShell>
      <PageHeader
        title="学习统计"
        description="学习投入、能力分布与复习节奏"
        tabs={
          <>
            {tabs.map((tab) => (
              <Link
                key={tab.key}
                to={tab.to}
                className="st-tab"
                data-active={active === tab.key ? '' : undefined}
                aria-current={active === tab.key ? 'page' : undefined}
              >
                {tab.label}
              </Link>
            ))}
          </>
        }
      />

      <div className="st">
        {active === 'overview' && (
          <>
            <Panel className="st-kpis">
              <div>
                <span>累计学习</span>
                <strong className="num">
                  {summaryMetrics.totalHours}
                  <i>h</i>
                </strong>
              </div>
              <div>
                <span>今日</span>
                <strong className="num">
                  {summaryMetrics.todayMinutes}
                  <i>m</i>
                </strong>
              </div>
              <div>
                <span>本周</span>
                <strong className="num">
                  {(summaryMetrics.weekMinutes / 60).toFixed(1)}
                  <i>h</i>
                </strong>
              </div>
              <div>
                <span>连续</span>
                <strong className="num">
                  {summaryMetrics.streakDays}
                  <i>天</i>
                </strong>
              </div>
              <div>
                <span>已完成</span>
                <strong className="num">
                  {done}
                  <i>/ {problems.length}</i>
                </strong>
              </div>
              <div>
                <span>待复习</span>
                <strong className="num">{review}</strong>
              </div>
            </Panel>

            <Panel className="st-panel">
              <div className="st-panel-head">
                <b>学习活跃</b>
                <span className="faint">最近 52 周</span>
              </div>
              <ActivityHeatmap />
            </Panel>

            <div className="st-row is-two">
              <Panel className="st-panel">
                <div className="st-panel-head">
                  <b>最近七天</b>
                  <span className="faint">目标 {summaryMetrics.weekGoal} 分钟 / 周</span>
                </div>
                <WeekBars
                  data={weekStats}
                  goal={Math.round(summaryMetrics.weekGoal / 7)}
                  height={132}
                  width={470}
                />
              </Panel>
              <Panel className="st-panel">
                <div className="st-panel-head">
                  <b>24 小时分布</b>
                </div>
                <div className="st-hours">
                  {hours.map((v, h) => (
                    <div className="st-hour" key={h} title={`${h}:00 · ${v} 分钟`}>
                      <div className="st-hour-track">
                        <div
                          className="st-hour-fill"
                          style={{ height: `${Math.max(3, (v / maxHour) * 100)}%` }}
                        />
                      </div>
                      {h % 4 === 0 && <span className="num">{h}</span>}
                    </div>
                  ))}
                </div>
              </Panel>
            </div>
          </>
        )}

        {active === 'skills' && (
          <>
            <div className="st-row is-two">
              <Panel className="st-panel">
                <div className="st-panel-head">
                  <b>算法覆盖</b>
                </div>
                <TagBars rows={categoryStats} />
              </Panel>
              <Panel className="st-panel">
                <div className="st-panel-head">
                  <b>数据结构覆盖</b>
                </div>
                <TagBars rows={dsStats} />
              </Panel>
            </div>
            <div className="st-row is-two">
              <Panel className="st-panel">
                <div className="st-panel-head">
                  <b>优先复习</b>
                </div>
                <ul className="st-weak">
                  {weak.map((row) => (
                    <li key={row.name}>
                      <span>{row.name}</span>
                      <span className="st-weak-track">
                        <i style={{ width: `${row.pct}%` }} />
                      </span>
                      <b className="num">{row.pct}%</b>
                    </li>
                  ))}
                </ul>
              </Panel>
              <Panel className="st-panel">
                <div className="st-panel-head">
                  <b>资产</b>
                </div>
                <div className="st-assets">
                  <span>
                    文件 <b className="num">{totalFiles}</b>
                  </span>
                  <span>
                    画板 <b className="num">{totalBoards}</b>
                  </span>
                  <span>
                    笔记 <b className="num">{notes.length}</b>
                  </span>
                  <span>
                    练习{' '}
                    <b className="num">
                      {practiced} / {totalAttempts} 次
                    </b>
                  </span>
                </div>
              </Panel>
            </div>
          </>
        )}

        {active === 'review' && (
          <Panel className="st-panel">
            <div className="st-panel-head">
              <b>复习队列</b>
              <span className="faint">{queue.length} 个待复习工作空间</span>
            </div>
            <ul className="st-queue">
              {queue.map((problem) => (
                <li key={problem.id}>
                  <Link to={`/workspace/${problem.id}`}>
                    <b>{problem.title}</b>
                    <span>
                      #{problem.id} · {problem.reviewReason ?? '标记为待复习'} ·{' '}
                      {problem.nextReview ?? '未排期'}
                    </span>
                  </Link>
                  <span className="st-queue-status">{problem.status}</span>
                </li>
              ))}
              {queue.length === 0 && <li className="st-queue-empty">队列为空，去刷题吧。</li>}
            </ul>
          </Panel>
        )}

        {active === 'history' && (
          <>
            <Panel className="st-panel">
              <div className="st-panel-head">
                <b>完成趋势</b>
                <span className="faint">近四周</span>
              </div>
              <WeekBars
                data={monthStats.map((m, i) => ({ day: m.day, minutes: [4, 6, 5, 9][i] }))}
                unitSuffix="题"
                label="近四周完成题数"
                height={140}
                width={620}
              />
            </Panel>
            <Panel className="st-panel">
              <div className="st-panel-head">
                <b>最近操作</b>
                <span className="faint">最近 {Math.min(actionHistory.length, 12)} 条</span>
              </div>
              <ul className="st-history">
                {actionHistory.slice(0, 12).map((item) => (
                  <li key={item.id}>
                    <span>{item.label}</span>
                    <span className="num">{item.at}</span>
                  </li>
                ))}
                {actionHistory.length === 0 && <li className="st-queue-empty">还没有记录。</li>}
              </ul>
            </Panel>
          </>
        )}
      </div>
    </AppShell>
  )
}
