import { Link } from 'react-router-dom'
import { SegmentedControl } from 'glisse'
import AppShell from '../components/AppShell'
import { WeekBars, ActivityHeatmap } from '../components/Charts'
import CodeBlock from '../components/CodeBlock'
import LinkButton from '../components/LinkButton'
import { activities, reviewQueue, resume, stats, week } from '../lib/data'
import {
  ArrowRight,
  Play,
  Code,
  Bug,
  Library,
  Canvas,
  Note,
  CheckCircle,
  Plus,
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
  const left = Math.max(0, stats.todayGoal - stats.today)
  const solvedPct = Math.round((stats.solved / stats.totalProblems) * 100)

  return (
    <AppShell title="学习概览" subtitle="12 月 4 日" flush>
      <div className="dash page">
        <header className="dash-head">
          <div>
            <h1>{greet}，Lin</h1>
            <p>
              连续第 {stats.streak} 天 · 今天还差 {left} 分钟达成目标
            </p>
          </div>
          <div className="dash-head-actions">
            <LinkButton to="/ide" icon={<Plus />}>
              新建工作区
            </LinkButton>
            <LinkButton to="/ide" tone="filled" icon={<Play />}>
              继续编码
            </LinkButton>
          </div>
        </header>

        {/* ------------------------------------------------------------ resume */}
        <section className="resume card" aria-labelledby="resume-title">
          <div className="resume-meta">
            <div className="resume-bar">
              <span className="resume-tag">上次中断</span>
              <span className="resume-when">{resume.edited}</span>
            </div>
            <h2 id="resume-title">{resume.workspace}</h2>
            <p>
              {resume.file} · {resume.problem}
            </p>
            <div className="resume-chips">
              <span className="chip">{resume.standard}</span>
              <span className="chip">
                {resume.status} {resume.savedAt}
              </span>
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
            </div>
            <Link className="resume-open" to="/ide">
              打开工作区 <ChevronRight size={12} />
            </Link>
          </div>
          <div className="resume-code">
            <CodeBlock lines={resume.code} active={8} breakpoints={[7]} />
            <div className="resume-run">
              <span className="dot-status ok">编译通过</span>
              <span>输出 0 1</span>
              <span>0.8 ms</span>
              <span>1.4 MB</span>
              <span className="resume-run-end">第 8 行 · 缩进 2</span>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------- strip */}
        <div className="strip card" role="group" aria-label="学习数据">
          <div className="strip-cell">
            <span className="strip-label">今日专注</span>
            <b className="num">
              {stats.today}
              <em> / {stats.todayGoal} 分钟</em>
            </b>
            <span className="strip-meter" aria-hidden="true">
              <i style={{ width: `${(stats.today / stats.todayGoal) * 100}%` }} />
            </span>
          </div>
          <div className="strip-cell">
            <span className="strip-label">本周学习</span>
            <b className="num">
              {Math.floor(stats.weekMinutes / 60)}
              <em> 小时 {stats.weekMinutes % 60} 分</em>
            </b>
            <span className="strip-foot">比上周多 1h 12m</span>
          </div>
          <div className="strip-cell">
            <span className="strip-label">已完成题目</span>
            <b className="num">
              {stats.solved}
              <em> / {stats.totalProblems}</em>
            </b>
            <span className="strip-foot">{solvedPct}% 完成率</span>
          </div>
          <div className="strip-cell">
            <span className="strip-label">待复习</span>
            <b className="num">
              {reviewQueue.length}
              <em> 道</em>
            </b>
            <span className="strip-foot">
              今天 <span className="strip-warn">1</span> 道 · 最长 3 天未回顾
            </span>
          </div>
        </div>

        {/* -------------------------------------------------------- queue + log */}
        <div className="dash-main">
          <section className="card dash-review" aria-labelledby="review-title">
            <div className="card-head">
              <div>
                <h3 id="review-title">复习队列</h3>
                <p>按遗忘曲线排的下一批</p>
              </div>
              <Link className="card-link" to="/problems">
                全部 <ArrowRight />
              </Link>
            </div>
            <div className="review-list">
              {reviewQueue.map((r) => (
                <Link className="review-item" to="/problems" key={r.name}>
                  <span className="review-due">{r.due}</span>
                  <span className="review-txt">
                    <b>{r.name}</b>
                    <span>{r.reason}</span>
                  </span>
                  <span className="review-times">已复习 {r.times} 次</span>
                  <ChevronRight size={13} />
                </Link>
              ))}
            </div>
            <div className="review-foot">
              <span>共 3 道待复习 · 间隔按 1 → 3 → 7 天递增</span>
            </div>
          </section>

          <section className="card dash-activity" aria-labelledby="act-title">
            <div className="card-head">
              <div>
                <h3 id="act-title">最近活动</h3>
                <p>点回任意一条，恢复当时的位置</p>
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
                  <span className="row-meta">{a.time}</span>
                </Link>
              ))}
            </div>
          </section>
        </div>

        {/* ------------------------------------------------------------- trend */}
        <div className="dash-lower">
          <section className="card dash-chart" aria-labelledby="week-title">
            <div className="card-head">
              <div>
                <h3 id="week-title">学习节奏</h3>
                <p>最近七天 · 日均 69 分钟</p>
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
              <WeekBars data={week} goal={120} width={620} height={188} />
            </div>
          </section>

          <section className="card dash-heat" aria-labelledby="heat-title">
            <div className="card-head">
              <div>
                <h3 id="heat-title">活跃日历</h3>
                <p>15 周 · 98 天有记录，最长连续 11 天</p>
              </div>
            </div>
            <div className="heat-row">
              <ActivityHeatmap />
              <dl className="heat-facts">
                <div>
                  <dt>有记录</dt>
                  <dd className="num">98 天</dd>
                </div>
                <div>
                  <dt>最长连续</dt>
                  <dd className="num">11 天</dd>
                </div>
                <div>
                  <dt>本月</dt>
                  <dd className="num">12 天</dd>
                </div>
              </dl>
            </div>
          </section>
        </div>

        <p className="dash-note">原型说明：以上数字为演示数据，真实版本只读取由学习事件聚合出的结果。</p>
      </div>
    </AppShell>
  )
}
