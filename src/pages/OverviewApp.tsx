import { useNavigate } from 'react-router-dom'
import { Button } from 'glisse'
import AppShell from '../components/AppShell'
import CodeBlock from '../components/CodeBlock'
import LinkButton from '../components/LinkButton'
import { summaryMetrics } from '../lib/data'
import { useStore } from '../lib/store'
import { ChevronRightIcon, PlayIcon } from '../components/Icons'
import './overview.css'

export default function OverviewApp() {
  const navigate = useNavigate()
  const { problems, activeProblem, selectProblem } = useStore()

  const passedCount = activeProblem.cases.filter((c) => c.status === 'pass').length
  const solvedCount = problems.filter((p) => p.status === '已完成').length
  const reviewList = problems.filter((p) => p.status === '需复习' || p.nextReview)
  const previewLines = activeProblem.files[0]?.content.split('\n').slice(0, 10) ?? []

  const openInWorkspace = (problemId: string) => {
    selectProblem(problemId)
    navigate('/workspace')
  }

  return (
    <AppShell>
      <div className="ov">
        <header className="ov-head">
          <h1>当前进度</h1>
        </header>

        <section className="ov-resume panel" aria-labelledby="ov-resume-title">
          <div className="ov-resume-meta">
            <div className="ov-resume-top">
              <span className="chip chip-outline mono">#{activeProblem.id}</span>
              <span className="muted num">{activeProblem.updatedAt}</span>
            </div>
            <h2 id="ov-resume-title">{activeProblem.title}</h2>
            <p className="muted mono">{activeProblem.files[0]?.name}</p>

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
              breakpoints={activeProblem.breakpoints}
              active={activeProblem.debugFrames[0]?.line}
            />
          </div>
        </section>

        <section className="ov-strip panel" aria-label="学习摘要">
          <div className="ov-cell">
            <span className="muted">今日专注</span>
            <b className="num">
              {summaryMetrics.todayMinutes}
              <em> / {summaryMetrics.todayGoal} 分钟</em>
            </b>
          </div>
          <div className="ov-cell">
            <span className="muted">已完成题目</span>
            <b className="num">
              {solvedCount}
              <em> / {problems.length}</em>
            </b>
          </div>
          <div className="ov-cell">
            <span className="muted">待复习</span>
            <b className="num">
              {reviewList.length}
              <em> 题</em>
            </b>
          </div>
        </section>

        <div className="ov-lists">
          <section className="panel" aria-labelledby="ov-review-title">
            <div className="panel-head">
              <h3 id="ov-review-title">待复习</h3>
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
              <h3 id="ov-recent-title">工作区列表</h3>
              <LinkButton to="/notes" size="sm">
                沉淀
              </LinkButton>
            </div>
            <ul className="ov-rows">
              {problems.slice(0, 5).map((p) => (
                <li key={p.id}>
                  <button type="button" className="ov-row" onClick={() => openInWorkspace(p.id)}>
                    <span className="mono ov-id">#{p.id}</span>
                    <span className="ov-row-main">
                      <b>{p.title}</b>
                      <span className="muted mono truncate">
                        {p.files[0]?.name} · {p.tags.join(' · ')}
                      </span>
                    </span>
                    <span className="faint num ov-time">{p.updatedAt}</span>
                    <ChevronRightIcon size={14} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </AppShell>
  )
}
