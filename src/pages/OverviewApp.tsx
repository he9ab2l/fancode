import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, Input, Select } from '../components/ui'
import AppShell from '../components/AppShell'
import CodeBlock from '../components/CodeBlock'
import Panel from '../components/Panel'
import { ActivityHeatmap } from '../components/Charts'
import { summaryMetrics, type StudyTask } from '../lib/data'
import { useStore } from '../lib/store'
import {
  CanvasIcon,
  CheckIcon,
  ChevronRightIcon,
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
    actionHistory,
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

  const [taskTitle, setTaskTitle] = useState('')
  const [taskKind, setTaskKind] = useState<StudyTask['kind']>('计划')
  const [taskFilter, setTaskFilter] = useState<'all' | StudyTask['kind']>('all')

  const passedCount = activeProblem.cases.filter((c) => c.status === 'pass').length
  const reviewList = problems.filter((p) => p.status === '需复习' || p.nextReview)
  const previewLines = activeProblem.files[0]?.content.split('\n').slice(0, 6) ?? []
  const enabledBreakpoints = activeProblem.breakpoints.filter((b) => b.enabled).map((b) => b.line)

  const recentProblems = recentIds
    .map((id) => problems.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .slice(0, 3)

  const visibleTasks = tasks.filter((t) => taskFilter === 'all' || t.kind === taskFilter)
  const openTasks = visibleTasks.filter((t) => !t.done).length
  const todayPct = Math.min(
    100,
    Math.round((summaryMetrics.todayMinutes / Math.max(prefs.dailyGoalMinutes, 1)) * 100),
  )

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
    <AppShell>
      <div className="ov">
        <header className="ov-head">
          <div>
            <h1>概览</h1>
            <p className="muted">继续上次的工作，或规划今天的学习</p>
          </div>
          <Link to="/workspace" className="ui-btn" data-variant="glass">
            <span className="ui-btn-label">打开工作空间</span>
            <ChevronRightIcon size={13} />
          </Link>
        </header>

        <Panel className="ov-resume" role="region" aria-labelledby="ov-resume-title">
          <div className="ov-resume-meta">
            <div className="ov-resume-top">
              <span className="mono ov-id">#{activeProblem.id}</span>
              <span className="muted num">最近编辑 {activeProblem.updatedAt}</span>
            </div>
            <h2 id="ov-resume-title">{activeProblem.title}</h2>
            <p className="muted mono truncate">
              {activeProblem.files[0]?.folder}/{activeProblem.files[0]?.name} ·{' '}
              {activeProblem.files.length} 个文件
            </p>

            <div className="ov-chips">
              <span className="chip">{activeProblem.standard}</span>
              <span className="chip chip-ok num">
                {passedCount}/{activeProblem.cases.length} 用例通过
              </span>
              <button
                type="button"
                className="ov-board-chip"
                onClick={() => openInWorkspace(activeProblem.id, true)}
              >
                <CanvasIcon size={12} />
                <span className="truncate">画板 · {activeBoard.name}</span>
                <em className="num">{activeBoard.nodes.length}</em>
              </button>
            </div>

            <div className="ov-actions">
              <Button
                variant="filled"
                size="sm"
                icon={<PlayIcon size={13} />}
                onClick={() => navigate('/workspace')}
              >
                继续编码
              </Button>
              <Button size="sm" onClick={() => navigate('/problems')}>
                浏览题库
              </Button>
            </div>
          </div>

          <div className="ov-resume-code">
            <div className="ov-code-head">
              <span className="mono">
                {activeProblem.files[0]?.name}
                <span className="faint">
                  {' '}
                  · {activeProblem.files[0]?.content.split('\n').length ?? 0} 行
                </span>
              </span>
              <Link to="/workspace" className="ov-code-open">
                打开文件
              </Link>
            </div>
            <CodeBlock
              lines={previewLines}
              breakpoints={enabledBreakpoints}
              active={activeProblem.debugFrames[0]?.line}
            />
          </div>
        </Panel>

        <Panel className="ov-strip" role="region" aria-label="核心学习指标">
          <div className="ov-cell">
            <span className="muted">今日时长</span>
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
              <em> 分钟</em>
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
            <span className="muted">完成进度</span>
            <b className="num">
              {problems.filter((p) => p.status === '已完成').length}
              <em> / {problems.length} 题</em>
            </b>
          </div>
        </Panel>

        <div className="ov-mid">
          <div className="ov-main-col">
            <Panel className="ov-tasks" role="region" aria-labelledby="ov-task-title">
              <div className="panel-head">
                <h3 id="ov-task-title">
                  学习计划
                  <span className="ov-count num">{openTasks} 未完成</span>
                </h3>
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
                  placeholder="添加任务"
                  value={taskTitle}
                  onValueChange={setTaskTitle}
                />
                <Button
                  size="sm"
                  type="submit"
                  icon={<PlusIcon size={13} />}
                  aria-label="添加任务"
                />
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
                    <span className="chip chip-outline">{t.kind}</span>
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
                    <p>在上方输入一条学习计划。</p>
                  </li>
                )}
              </ul>
            </Panel>

            <Panel role="region" aria-labelledby="ov-cal-title">
              <div className="panel-head">
                <h3 id="ov-cal-title">学习活跃</h3>
                <Link to="/stats" className="ov-text-btn">
                  统计中心
                </Link>
              </div>
              <div className="ov-cal-body">
                <ActivityHeatmap />
              </div>
            </Panel>
          </div>

          <div className="ov-side-col">
            <Panel className="ov-review" role="region" aria-labelledby="ov-review-title">
              <div className="panel-head">
                <h3 id="ov-review-title">待复习</h3>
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
                        <span className="muted truncate">
                          {p.reviewReason ?? p.tags.join(' · ')}
                        </span>
                      </span>
                      <ChevronRightIcon size={14} />
                    </button>
                  </li>
                ))}
                {reviewList.length === 0 && (
                  <li className="empty-box">
                    <b>复习队列为空</b>
                    <p>在题库把题目标记为「需复习」后会出现在这里。</p>
                  </li>
                )}
              </ul>
            </Panel>

            <Panel role="region" aria-labelledby="ov-summary-title">
              <div className="panel-head">
                <h3 id="ov-summary-title">今日回顾</h3>
              </div>
              <div className="ov-summary-body">
                <textarea
                  className="ov-summary-area"
                  aria-label="今日学习总结"
                  rows={4}
                  value={dailySummary}
                  onChange={(e) => setDailySummary(e.target.value)}
                  placeholder="今天卡住的点、想通的关键、明天先做哪道题。"
                />
              </div>
            </Panel>
          </div>
        </div>

        <div className="ov-lists">
          <Panel role="region" aria-labelledby="ov-recent-title">
            <div className="panel-head">
              <h3 id="ov-recent-title">最近</h3>
            </div>
            <div className="ov-recent-cols">
              <ul className="ov-rows">
                {recentProblems.map((p) => (
                  <li key={`rec-${p.id}`}>
                    <button type="button" className="ov-row" onClick={() => openInWorkspace(p.id)}>
                      <span className="mono ov-id">#{p.id}</span>
                      <span className="ov-row-main">
                        <b>{p.title}</b>
                        <span className="muted mono truncate">
                          {p.files[0]?.name} · {p.attempts} 次提交
                        </span>
                      </span>
                      <span className="faint num ov-time">{p.updatedAt}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <ul className="ov-rows ov-recent-acts">
                {actionHistory.slice(0, 4).map((act) => (
                  <li key={act.id}>
                    <Link to={act.route} className="ov-row">
                      <span className="ov-dot" aria-hidden="true" />
                      <span className="ov-row-main">
                        <b className="truncate">{act.label}</b>
                      </span>
                      <span className="faint num ov-time">{act.at}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </Panel>
        </div>
      </div>
    </AppShell>
  )
}
