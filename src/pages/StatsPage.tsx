import AppShell from '../components/AppShell'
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

export default function StatsPage() {
  const { problems, notes } = useStore()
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

  return (
    <AppShell>
      <div className="st">
        <header className="st-head">
          <h1>统计</h1>
        </header>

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
              <b>完成趋势</b>
            </div>
            <WeekBars
              data={monthStats.map((m, i) => ({ day: m.day, minutes: [4, 6, 5, 9][i] }))}
              unitSuffix="题"
              label="近四周完成题数"
              height={120}
              width={470}
            />
          </Panel>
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
      </div>
    </AppShell>
  )
}
