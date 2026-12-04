import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Input, Select, Sheet } from 'glisse'
import AppShell from '../components/AppShell'
import CodeBlock from '../components/CodeBlock'
import LinkButton from '../components/LinkButton'
import { ActivityHeatmap } from '../components/Charts'
import { StatsView } from '../components/StatsView'
import { recentActivities, summaryMetrics, type StudyTask } from '../lib/data'
import { useStore } from '../lib/store'
import {
  CanvasIcon,
  ChartIcon,
  CheckIcon,
  ChevronRightIcon,
  ClockIcon,
  CloseIcon,
  PlayIcon,
  PlusIcon,
} from '../components/Icons'
import './overview.css'

export default function OverviewApp() {
  const navigate = useNavigate()
  const {
    problems,
    activeProblem,
    activeBoard,
    recentIds,
    tasks,
    dailySummary,
    prefs,
    selectProblem,
    setShowCanvas,
    addTask,
    toggleTask,
    deleteTask,
    setDailySummary,
  } = useStore()

  const [statsOpen, setStatsOpen] = useState(false)
  const [taskTitle, setTaskTitle] = useState('')
  const [taskKind, setTaskKind] = useState<StudyTask['kind']>('计划')
  const [taskFilter, setTaskFilter] = useState<'all' | StudyTask['kind']>('all')

  const passedCount = activeProblem.cases.filter((c) => c.status === 'pass').length
  const solvedCount = problems.filter((p) => p.status === '已完成').length
  const practicedCount = problems.filter((p) => p.attempts > 0).length
  const reviewList = problems.filter((p) => p.status === '需复习' || p.nextReview)
  const previewLines = activeProblem.files[0]?.content.split('\n').slice(0, 9) ?? []
  const enabledBreakpoints = activeProblem.breakpoints.filter((b) => b.enabled).map((b) => b.line)

  const recentProblems = recentIds
    .map((id) => problems.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .slice(0, 4)

  const visibleTasks = tasks.filter((t) => taskFilter === 'all' || t.kind === taskFilter)
  const todayPct = Math.min(100, Math.round((summaryMetrics.todayMinutes / Math.max(prefs.dailyGoalMinutes, 1)) * 100))

  const openInWorkspace = (problemId: string, withCanvas = false) => {
    selectProblem(problemId)
    if (withCanvas) setShowCanvas(true)
    navigate('/workspace')
  }

  const submitTask = (e: React.FormEvent) => {
    e.preventDefault()
    if (!taskTitle.trim()) return
    addTask(taskTitle, taskKind, '今天')
    setTaskTitle('')
  }

  return (
    <AppShell
      tools={
        <Button size="sm" icon={<ChartIcon size={13} />} onClick={() => setStatsOpen(true)}>
          学习统计
        </Button>
      }
    >
      <div className="ov">
        <header className="ov-head">
          <h1>学习概览</h1>
          <div className="ov-quick-links">
            <LinkButton to="/problems?import=1" size="sm">
              导入题目
            </LinkButton>
            <LinkButton to="/notes" size="sm">
              知识与 STL
            </LinkButton>
          </div>
        </header>

        <section className="ov-resume panel" aria-labelledby="ov-resume-title">
          <div className="ov-resume-meta">
            <div className="ov-resume-top">
              <span className="chip chip-outline mono">#{activeProblem.id}</span>
              <span className="muted num">最近编辑 · {activeProblem.updatedAt}</span>
            </div>
            <h2 id="ov-resume-title">{activeProblem.title}</h2>
            <p className="muted mono truncate">
              {activeProblem.files[0]?.folder}/{activeProblem.files[0]?.name} · {activeProblem.files.length} 个文件
            </p>

            <button
              type="button"
              className="ov-board-chip"
              onClick={() => openInWorkspace(activeProblem.id, true)}
            >
              <CanvasIcon size={13} />
              <span className="truncate">画板 · {activeBoard.name}</span>
              <em className="num">{activeBoard.nodes.length} 节点</em>
            </button>

            <div className="ov-chips">
              <span className="chip">{activeProblem.standard}</span>
              <span className="chip chip-ok num">
                {passedCount}/{activeProblem.cases.length} 用例通过
              </span>
            </div>

            <div className="ov-actions">
              <Button variant="filled" size="sm" icon={<PlayIcon size={13} />} onClick={() => navigate('/workspace')}>
                进入编码台
              </Button>
              <LinkButton to="/problems" size="sm">
                题库
              </LinkButton>
            </div>
          </div>

          <div className="ov-resume-code">
            <CodeBlock
              lines={previewLines}
              breakpoints={enabledBreakpoints}
              active={activeProblem.debugFrames[0]?.line}
            />
          </div>
        </section>

        <section className="ov-strip panel" aria-label="核心学习指标">
          <div className="ov-cell">
            <span className="muted">今日时长 / 目标</span>
            <b className="num">
              {summaryMetrics.todayMinutes}
              <em> / {prefs.dailyGoalMinutes} 分钟</em>
            </b>
            <span className="meter" aria-hidden="true">
              <i style={{ width: `${todayPct}%` }} />
            </span>
          </div>
          <div className="ov-cell">
            <span className="muted">本周学习</span>
            <b className="num">
              {summaryMetrics.weekMinutes}
              <em> / {prefs.weeklyGoalMinutes} 分钟</em>
            </b>
          </div>
          <div className="ov-cell">
            <span className="muted">累计学习</span>
            <b className="num">
              {summaryMetrics.totalHours}
              <em> 小时</em>
            </b>
          </div>
          <div className="ov-cell">
            <span className="muted">连续天数</span>
            <b className="num">
              {summaryMetrics.streakDays}
              <em> 天</em>
            </b>
          </div>
          <div className="ov-cell">
            <span className="muted">练习 / 完成题数</span>
            <b className="num">
              {solvedCount}
              <em> / {practicedCount} 题</em>
            </b>
          </div>
          <div className="ov-cell">
            <span className="muted">今日刷题 / 待复习</span>
            <b className="num">
              {summaryMetrics.dailyProblemsDone}
              <em> / {prefs.dailyProblemGoal} · 复习 {reviewList.length}</em>
            </b>
          </div>
        </section>

        <div className="ov-mid">
          <section className="panel" aria-labelledby="ov-task-title">
            <div className="panel-head">
              <h3 id="ov-task-title">学习计划与待办</h3>
              <div className="ov-filter-pills">
                {(['all', '计划', '待办', '复习'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    className={`ov-pill${taskFilter === k ? ' is-active' : ''}`}
                    onClick={() => setTaskFilter(k)}
                  >
                    {k === 'all' ? '全部' : k}
                  </button>
                ))}
              </div>
            </div>

            <form className="ov-task-form" onSubmit={submitTask}>
              <Select
                aria-label="任务类型"
                size="sm"
                value={taskKind}
                onValueChange={(v) => setTaskKind(v as StudyTask['kind'])}
                items={[
                  { value: '计划', label: '计划' },
                  { value: '待办', label: '待办' },
                  { value: '复习', label: '复习' },
                ]}
              />
              <Input
                aria-label="新增学习任务"
                size="sm"
                placeholder="添加学习任务或错题复习项"
                value={taskTitle}
                onValueChange={setTaskTitle}
              />
              <Button size="sm" type="submit" icon={<PlusIcon size={13} />} aria-label="添加任务" />
            </form>

            <ul className="ov-task-list">
              {visibleTasks.map((t) => (
                <li key={t.id} className={t.done ? 'is-done' : undefined}>
                  <button
                    type="button"
                    className="ov-task-check"
                    aria-label={t.done ? `取消完成 ${t.title}` : `完成 ${t.title}`}
                    onClick={() => toggleTask(t.id)}
                  >
                    {t.done && <CheckIcon size={11} />}
                  </button>
                  <span className={`chip ${t.kind === '复习' ? 'chip-warn' : 'chip-outline'}`}>{t.kind}</span>
                  <span className="ov-task-text truncate">{t.title}</span>
                  <span className="faint num ov-task-due">{t.due}</span>
                  {t.problemId && (
                    <button
                      type="button"
                      className="ov-task-go"
                      aria-label={`打开题目 #${t.problemId}`}
                      onClick={() => openInWorkspace(t.problemId!)}
                    >
                      <ChevronRightIcon size={13} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="ov-task-del"
                    aria-label={`删除 ${t.title}`}
                    onClick={() => deleteTask(t.id)}
                  >
                    <CloseIcon size={12} />
                  </button>
                </li>
              ))}
              {visibleTasks.length === 0 && (
                <li className="empty-box">
                  <b>暂无任务</b>
                  <p>在上方输入一条学习计划或待复习内容。</p>
                </li>
              )}
            </ul>
          </section>

          <div className="ov-right-col">
            <section className="panel" aria-labelledby="ov-cal-title">
              <div className="panel-head">
                <h3 id="ov-cal-title">学习活跃日历</h3>
                <button type="button" className="ov-text-btn" onClick={() => setStatsOpen(true)}>
                  详细数据
                </button>
              </div>
              <div className="ov-cal-body">
                <ActivityHeatmap />
              </div>
            </section>

            <section className="panel" aria-labelledby="ov-summary-title">
              <div className="panel-head">
                <h3 id="ov-summary-title">今日学习总结</h3>
                <span className="faint num">自动保存</span>
              </div>
              <div className="ov-summary-body">
                <textarea
                  className="ov-summary-area"
                  aria-label="今日学习总结"
                  rows={3}
                  value={dailySummary}
                  onChange={(e) => setDailySummary(e.target.value)}
                  placeholder="记录今天攻克的算法瓶颈、复盘要点与明日计划"
                />
              </div>
            </section>
          </div>
        </div>

        <div className="ov-lists">
          <section className="panel" aria-labelledby="ov-review-title">
            <div className="panel-head">
              <h3 id="ov-review-title">待复习题目</h3>
              <LinkButton to="/problems" size="sm">
                全部
              </LinkButton>
            </div>
            <ul className="ov-rows">
              {reviewList.map((p) => (
                <li key={p.id}>
                  <button type="button" className="ov-row" onClick={() => openInWorkspace(p.id)}>
                    <span className="chip chip-warn">{p.nextReview ?? '待复习'}</span>
                    <span className="ov-row-main">
                      <b>
                        #{p.id} {p.title}
                      </b>
                      <span className="muted truncate">{p.reviewReason ?? p.tags.join(' · ')}</span>
                    </span>
                    <ChevronRightIcon size={14} />
                  </button>
                </li>
              ))}
              {reviewList.length === 0 && (
                <li className="empty-box">
                  <b>暂无待复习题目</b>
                  <p>在题库中把题目状态标记为「需复习」即可出现在这里。</p>
                </li>
              )}
            </ul>
          </section>

          <section className="panel" aria-labelledby="ov-recent-title">
            <div className="panel-head">
              <h3 id="ov-recent-title">最近练习与动态</h3>
              <LinkButton to="/workspace" size="sm">
                工作台
              </LinkButton>
            </div>
            <ul className="ov-rows">
              {recentProblems.map((p) => (
                <li key={`rec-${p.id}`}>
                  <button type="button" className="ov-row" onClick={() => openInWorkspace(p.id)}>
                    <span className="mono ov-id">#{p.id}</span>
                    <span className="ov-row-main">
                      <b>{p.title}</b>
                      <span className="muted mono truncate">
                        {p.files[0]?.name} · {p.attempts} 次提交 · {p.tags.join(' · ')}
                      </span>
                    </span>
                    <span className="faint num ov-time">{p.updatedAt}</span>
                    <ChevronRightIcon size={14} />
                  </button>
                </li>
              ))}
              {recentActivities.slice(0, 3).map((act, idx) => (
                <li key={`act-${idx}`}>
                  <button type="button" className="ov-row" onClick={() => openInWorkspace(act.problemId)}>
                    <ClockIcon size={13} />
                    <span className="ov-row-main">
                      <b>{act.title}</b>
                      <span className="muted truncate">{act.detail}</span>
                    </span>
                    <span className="faint num ov-time">{act.time}</span>
                    <ChevronRightIcon size={14} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <Sheet open={statsOpen} onOpenChange={setStatsOpen} title="个人学习统计" closeButton className="stats-sheet">
        <StatsView />
      </Sheet>
    </AppShell>
  )
}
