import { Link } from 'react-router-dom'
import { SegmentedControl, Progress } from 'glisse'
import AppShell from '../components/AppShell'
import { WeekBars, ActivityHeatmap, GoalRing, TagBars, Spark } from '../components/Charts'
import CodeBlock from '../components/CodeBlock'
import LinkButton from '../components/LinkButton'
import { activities, categories, reviewQueue, resume, stats, week } from '../lib/data'
import {
  ArrowRight,
  ArrowUpRight,
  Play,
  Clock,
  Flame,
  Target,
  Code,
  Bug,
  Library,
  Canvas,
  Note,
  CheckCircle,
  Plus,
  Layers,
  ChevronRight,
} from '../components/Icons'
import './dashboard.css'

const kindIcon = {
  code: <Code />,
  problem: <Library />,
  canvas: <Canvas />,
  note: <Note />,
  run: <Play />,
}

export default function Dashboard() {
  const hour = new Date().getHours()
  const greet = hour < 6 ? '夜深了' : hour < 12 ? '早上好' : hour < 18 ? '下午好' : '晚上好'
  const dueToday = reviewQueue.filter((r) => r.due === '今天').length

  return (
    <AppShell title="学习概览" subtitle="12 月 4 日 · 连续第 11 天" flush>
      <div className="dash page">
        <div className="dash-head">
          <div>
            <h1>
              {greet}，Lin<span className="dash-dot" aria-hidden="true" />
            </h1>
            <p>今天还有 {stats.todayGoal - stats.today} 分钟的目标。接着上次的 two-sum 继续。</p>
          </div>
          <div className="dash-head-actions">
            <span className="chip chip-outline">
              <i className="demo-dot" aria-hidden="true" /> 演示数据
            </span>
            <LinkButton to="/ide" icon={<Plus />}>
              新建工作区
            </LinkButton>
            <LinkButton to="/ide" tone="filled" icon={<Play />}>
              继续编码
            </LinkButton>
          </div>
        </div>

        {/* ------------------------------------------------------- resume + goal */}
        <div className="dash-top">
          <section className="resume card" aria-labelledby="resume-title">
            <div className="resume-bar">
              <span className="resume-tag">
                <Layers size={12} /> 上次中断
              </span>
              <span className="resume-when">{resume.edited}</span>
            </div>
            <div className="resume-body">
              <div className="resume-meta">
                <h2 id="resume-title">{resume.workspace}</h2>
                <p>
                  {resume.file} <span aria-hidden="true">·</span> {resume.problem}
                </p>
                <div className="resume-chips">
                  <span className="chip chip-accent">{resume.standard}</span>
                  <span className="chip">{resume.status} · {resume.savedAt}</span>
                  <span className="chip chip-ok">
                    <CheckCircle size={11} /> 3 个用例通过
                  </span>
                </div>
                <div className="resume-actions">
                  <LinkButton to="/ide" tone="filled" icon={<Play />}>
                    运行
                  </LinkButton>
                  <LinkButton to="/debug" icon={<Bug />}>
                    调试
                  </LinkButton>
                  <Link className="resume-open" to="/ide">
                    打开工作区 <ChevronRight size={12} />
                  </Link>
                </div>
              </div>
              <div className="resume-code">
                <CodeBlock lines={resume.code} compact active={8} breakpoints={[7]} />
              </div>
            </div>
          </section>

          <section className="goal card" aria-labelledby="goal-title">
            <div className="card-head">
              <div>
                <h3 id="goal-title">今日专注</h3>
                <p>只统计活跃时间，挂起不算</p>
              </div>
              <span className="dot-status ok">进行中</span>
            </div>
            <GoalRing value={stats.today} total={stats.todayGoal} />
            <div className="goal-split">
              <div>
                <span>IDE 活跃</span>
                <b className="num">48m</b>
              </div>
              <div>
                <span>题目与画板</span>
                <b className="num">19m</b>
              </div>
            </div>
            <div className="goal-streak">
              <Flame size={13} />
              <span>
                连续 <b>11</b> 天 · 本周最长一次 112 分钟
              </span>
            </div>
          </section>
        </div>

        {/* ------------------------------------------------------------ stats */}
        <div className="stat-row">
          <article className="stat">
            <div className="stat-top">
              <span>本周学习</span>
              <Clock />
            </div>
            <div className="stat-val">
              <b>{Math.floor(stats.weekMinutes / 60)}</b>
              <span>小时 {stats.weekMinutes % 60} 分</span>
            </div>
            <div className="stat-foot">
              <span>比上周多 1h 12m</span>
              <Spark data={[46, 82, 24, 96, 58, 112, 67]} />
            </div>
          </article>

          <article className="stat">
            <div className="stat-top">
              <span>累计题目</span>
              <Target />
            </div>
            <div className="stat-val">
              <b>{stats.solved}</b>
              <span>/ {stats.totalProblems} 已完成</span>
            </div>
            <div className="stat-foot">
              <span className="grow">
                <span className="meter accent" style={{ display: 'block', marginBottom: 0 }}>
                  <i style={{ width: `${(stats.solved / stats.totalProblems) * 100}%` }} />
                </span>
              </span>
              <em>{Math.round((stats.solved / stats.totalProblems) * 100)}%</em>
            </div>
          </article>

          <article className="stat">
            <div className="stat-top">
              <span>代码运行</span>
              <Play />
            </div>
            <div className="stat-val">
              <b>{stats.runs}</b>
              <span>次累计</span>
            </div>
            <div className="stat-foot">
              <span>编译成功率 94%</span>
              <Spark data={[12, 18, 9, 24, 16, 31, 22]} tone="ok" />
            </div>
          </article>

          <article className="stat">
            <div className="stat-top">
              <span>待复习</span>
              <Note />
            </div>
            <div className="stat-val">
              <b>{dueToday + 2}</b>
              <span>其中今天 {dueToday} 道</span>
            </div>
            <div className="stat-foot">
              <span>3 道超过 7 天未回顾</span>
              <span className="chip chip-warn">优先</span>
            </div>
          </article>
        </div>

        {/* ------------------------------------------------------------- grid */}
        <div className="dash-grid">
          <section className="card dash-chart" aria-labelledby="week-title">
            <div className="card-head">
              <div>
                <h3 id="week-title">学习节奏</h3>
                <p>最近七天 · 每次会话超过 5 分钟才计入</p>
              </div>
              <SegmentedControl
                aria-label="时间范围"
                size="sm"
                items={[
                  { value: 'week', label: '周' },
                  { value: 'month', label: '月' },
                ]}
                defaultValue="week"
              />
            </div>
            <div className="chart-wrap">
              <WeekBars data={week} goal={120} />
            </div>
            <div className="chart-legend">
              <span>
                <i className="lg-bar" aria-hidden="true" /> 每日学习
              </span>
              <span>
                <i className="lg-goal" aria-hidden="true" /> 每日目标 2h
              </span>
              <span className="grow" />
              <span className="muted">日均 69 分钟</span>
            </div>
          </section>

          <section className="card dash-heat" aria-labelledby="heat-title">
            <div className="card-head">
              <div>
                <h3 id="heat-title">活跃日历</h3>
                <p>15 周 · 深色代表投入更多</p>
              </div>
              <span className="chip">11 天连续</span>
            </div>
            <ActivityHeatmap />
            <div className="heat-stats">
              <div>
                <b className="num">98</b>
                <span>活跃天数</span>
              </div>
              <div>
                <b className="num">11</b>
                <span>最长连续</span>
              </div>
              <div>
                <b className="num">86.4</b>
                <span>累计小时</span>
              </div>
            </div>
          </section>

          <section className="card dash-activity" aria-labelledby="act-title">
            <div className="card-head">
              <div>
                <h3 id="act-title">最近活动</h3>
                <p>可以点回任何一条，恢复当时的位置</p>
              </div>
              <Link className="card-link" to="/knowledge">
                全部 <ArrowRight />
              </Link>
            </div>
            <div className="rows activity-rows">
              {activities.map((a) => (
                <Link
                  className="row-item"
                  key={a.title + a.time}
                  to={a.kind === 'canvas' ? '/canvas' : a.kind === 'note' ? '/knowledge' : a.kind === 'problem' ? '/problems' : '/ide'}
                >
                  <span className={`row-ico act-${a.kind}`}>{kindIcon[a.kind]}</span>
                  <span className="row-main">
                    <b>{a.title}</b>
                    <span>{a.detail}</span>
                  </span>
                  {a.chip && (
                    <span className={`chip ${a.chip === '通过' || a.chip === '已完成' ? 'chip-ok' : a.chip === '待复习' ? 'chip-warn' : ''}`}>
                      {a.chip}
                    </span>
                  )}
                  <span className="row-meta">{a.time}</span>
                </Link>
              ))}
            </div>
          </section>

          <section className="card dash-tags" aria-labelledby="tags-title">
            <div className="card-head">
              <div>
                <h3 id="tags-title">算法分类进度</h3>
                <p>按知识点统计练习与完成</p>
              </div>
              <Link className="card-link" to="/knowledge">
                统计 <ArrowUpRight />
              </Link>
            </div>
            <div className="tagbars-wrap">
              <TagBars rows={categories} />
            </div>
          </section>

          <section className="card dash-review" aria-labelledby="review-title">
            <div className="card-head">
              <div>
                <h3 id="review-title">复习队列</h3>
                <p>按遗忘曲线排的下一批</p>
              </div>
              <span className="chip chip-warn">{reviewQueue.length} 待办</span>
            </div>
            <div className="review-list">
              {reviewQueue.map((r) => (
                <div className="review-item" key={r.name}>
                  <div className="review-top">
                    <b>{r.name}</b>
                    <span className={`chip ${r.due === '今天' ? 'chip-warn' : ''}`}>{r.due}</span>
                  </div>
                  <p>{r.reason}</p>
                  <div className="review-foot">
                    <span className="faint">已复习 {r.times} 次</span>
                    <Link className="card-link" to="/problems">
                      去复习 <ChevronRight />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="card dash-quick" aria-labelledby="quick-title">
            <div className="card-head">
              <div>
                <h3 id="quick-title">快速开始</h3>
                <p>最常用的五个入口</p>
              </div>
            </div>
            <div className="quick-grid">
              {[
                { to: '/ide', icon: <Code />, label: '新建代码文件', hint: 'C++17 / 20 / 23' },
                { to: '/problems', icon: <Library />, label: '导入题目', hint: '粘贴、Markdown 或 PDF' },
                { to: '/canvas', icon: <Canvas />, label: '新建画板', hint: '无限画布' },
                { to: '/knowledge', icon: <Note />, label: '记录笔记', hint: 'Markdown' },
                { to: '/knowledge', icon: <Layers />, label: '插入模板', hint: '二分 / DFS / 并查集' },
              ].map((q) => (
                <Link className="quick" to={q.to} key={q.label}>
                  <span className="quick-ico">{q.icon}</span>
                  <span className="quick-txt">
                    <b>{q.label}</b>
                    <span>{q.hint}</span>
                  </span>
                  <Plus size={13} className="quick-plus" />
                </Link>
              ))}
            </div>
            <div className="quick-goal">
              <div className="spread">
                <span className="eyebrow">本周目标</span>
                <span className="num muted">6.3 / 9 小时</span>
              </div>
              <Progress aria-label="本周目标完成度" value={0.7} />
            </div>
          </section>
        </div>

        <p className="dash-note">
          原型说明：所有数字为演示数据。真实版本中，这里只读取由 ActivityEvent 聚合出的统计，不显示推测值。
        </p>
      </div>
    </AppShell>
  )
}
