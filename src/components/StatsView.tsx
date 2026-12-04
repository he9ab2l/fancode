import { useState } from 'react'
import { SegmentedControl } from 'glisse'
import { categoryStats, dsStats, monthStats, summaryMetrics, weekStats } from '../lib/data'
import { useStore } from '../lib/store'
import { ActivityHeatmap, TagBars, WeekBars } from './Charts'

type StatsTab = 'overview' | 'time' | 'taxonomy' | 'trends'

export function StatsView() {
  const { problems, notes, prefs } = useStore()
  const [tab, setTab] = useState<StatsTab>('overview')

  const totalFiles = problems.reduce((acc, p) => acc + p.files.length, 0)
  const totalBoards = problems.reduce((acc, p) => acc + p.boards.length, 0)
  const doneCount = problems.filter((p) => p.status === '已完成').length
  const practicedCount = problems.filter((p) => p.attempts > 0).length
  const reviewQueueCount = problems.filter((p) => p.status === '需复习').length
  const totalReviews = problems.reduce((acc, p) => acc + p.reviewCount, 0)
  const totalAttempts = problems.reduce((acc, p) => acc + p.attempts, 0)
  const retryCount = problems.reduce((acc, p) => acc + Math.max(0, p.attempts - 1), 0)
  const wrongNoteCount = notes.filter((n) => n.category === '错题').length

  const difficultyRows = (['简单', '中等', '困难'] as const).map((d) => {
    const sub = problems.filter((p) => p.difficulty === d)
    return { name: d, done: sub.filter((p) => p.status === '已完成').length, total: sub.length }
  })

  const weakPoints = [...categoryStats, ...dsStats]
    .map((item) => ({
      ...item,
      pct: item.total > 0 ? Math.round((item.done / item.total) * 100) : 0,
    }))
    .sort((a, b) => a.pct - b.pct)
    .slice(0, 5)

  const problemTrend = [
    { day: '第1周', minutes: 4 },
    { day: '第2周', minutes: 6 },
    { day: '第3周', minutes: 5 },
    { day: '本周', minutes: 9 },
  ]

  return (
    <div className="stats-view">
      <div className="stats-tabs">
        <SegmentedControl
          aria-label="统计维度"
          size="sm"
          value={tab}
          onValueChange={(v) => setTab(v as StatsTab)}
          items={[
            { value: 'overview', label: '概览' },
            { value: 'time', label: '时间' },
            { value: 'taxonomy', label: '分类' },
            { value: 'trends', label: '趋势与薄弱' },
          ]}
        />
      </div>

      {tab === 'overview' && (
        <div className="stats-grid">
          <div className="stats-cards">
            <div className="stats-card">
              <span>题目导入 / 练习</span>
              <strong className="num">
                {problems.length} / {practicedCount}
              </strong>
            </div>
            <div className="stats-card">
              <span>已完成 / 通过人次</span>
              <strong className="num">
                {doneCount} / {totalAttempts}
              </strong>
            </div>
            <div className="stats-card">
              <span>代码运行 / 调试</span>
              <strong className="num">
                {summaryMetrics.runsCount} / {summaryMetrics.debugCount}
              </strong>
            </div>
            <div className="stats-card">
              <span>编译成功 / 失败</span>
              <strong className="num">
                {summaryMetrics.compileSuccessCount} / {summaryMetrics.compileFailCount}
              </strong>
            </div>
            <div className="stats-card">
              <span>工作区 / 文件</span>
              <strong className="num">
                {problems.length} / {totalFiles}
              </strong>
            </div>
            <div className="stats-card">
              <span>画板 / 笔记</span>
              <strong className="num">
                {totalBoards} / {notes.length}
              </strong>
            </div>
            <div className="stats-card">
              <span>重做 / 失败估算</span>
              <strong className="num">
                {retryCount} / {summaryMetrics.compileFailCount}
              </strong>
            </div>
            <div className="stats-card">
              <span>错题 / 待复习</span>
              <strong className="num">
                {wrongNoteCount} / {reviewQueueCount} ({totalReviews} 次)
              </strong>
            </div>
          </div>
        </div>
      )}

      {tab === 'time' && (
        <div className="stats-grid">
          <div className="stats-cards">
            <div className="stats-card">
              <span>今日学习 / 目标</span>
              <strong className="num">
                {summaryMetrics.todayMinutes} / {prefs.dailyGoalMinutes} 分
              </strong>
            </div>
            <div className="stats-card">
              <span>本周 / 本月</span>
              <strong className="num">
                {summaryMetrics.weekMinutes} / {summaryMetrics.monthMinutes} 分
              </strong>
            </div>
            <div className="stats-card">
              <span>日均 / 累计时长</span>
              <strong className="num">
                {summaryMetrics.avgDailyMinutes} 分 · {summaryMetrics.totalHours} 时
              </strong>
            </div>
            <div className="stats-card">
              <span>连续打卡天数</span>
              <strong className="num">{summaryMetrics.streakDays} 天</strong>
            </div>
          </div>

          <section className="panel stats-panel">
            <header className="panel-head">
              <h3>近 7 天学习时长（分钟）</h3>
              <span className="num muted-inline">目标 {prefs.dailyGoalMinutes}m</span>
            </header>
            <div className="stats-body">
              <WeekBars data={weekStats} goal={prefs.dailyGoalMinutes} label="每日学习时长" />
            </div>
          </section>

          <section className="panel stats-panel">
            <header className="panel-head">
              <h3>学习活跃日历</h3>
              <span className="num muted-inline">连续 {summaryMetrics.streakDays} 天</span>
            </header>
            <div className="stats-body">
              <ActivityHeatmap />
            </div>
          </section>
        </div>
      )}

      {tab === 'taxonomy' && (
        <div className="stats-grid">
          <section className="panel stats-panel">
            <header className="panel-head">
              <h3>算法分类练习分布</h3>
            </header>
            <div className="stats-body">
              <TagBars rows={categoryStats} />
            </div>
          </section>

          <section className="panel stats-panel">
            <header className="panel-head">
              <h3>数据结构分类统计</h3>
            </header>
            <div className="stats-body">
              <TagBars rows={dsStats} />
            </div>
          </section>

          <section className="panel stats-panel">
            <header className="panel-head">
              <h3>难度分布</h3>
            </header>
            <div className="stats-body">
              <TagBars rows={difficultyRows} />
            </div>
          </section>
        </div>
      )}

      {tab === 'trends' && (
        <div className="stats-grid">
          <section className="panel stats-panel">
            <header className="panel-head">
              <h3>每月学习趋势（周累计分钟）</h3>
            </header>
            <div className="stats-body">
              <WeekBars data={monthStats} label="每月每周学习分钟" />
            </div>
          </section>

          <section className="panel stats-panel">
            <header className="panel-head">
              <h3>题目完成趋势（周题量）</h3>
            </header>
            <div className="stats-body">
              <WeekBars data={problemTrend} unitSuffix="题" label="每周完成题目数量" />
            </div>
          </section>

          <section className="panel stats-panel">
            <header className="panel-head">
              <h3>薄弱知识点与错题追踪</h3>
              <span className="chip chip-warn">错题 {wrongNoteCount} · 复习 {reviewQueueCount}</span>
            </header>
            <div className="stats-body">
              <TagBars rows={weakPoints} />
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
