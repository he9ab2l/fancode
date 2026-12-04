import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, SegmentedControl, Sheet } from 'glisse'
import AppShell from '../components/AppShell'
import QuickCapture from '../components/QuickCapture'
import { TagBars, WeekBars } from '../components/Charts'
import { categoryStats, summaryMetrics, weekStats, type NoteEntry } from '../lib/data'
import { useStore } from '../lib/store'
import { ChartIcon, CheckIcon, CloseIcon, CopyIcon, PlusIcon, SearchIcon } from '../components/Icons'
import './notes.css'

const kindTabs = [
  { value: '全部', label: '全部' },
  { value: '笔记', label: '笔记' },
  { value: '片段', label: '片段' },
  { value: '模板', label: '模板' },
  { value: '错题', label: '错题' },
]

export default function NotesApp() {
  const navigate = useNavigate()
  const { notes, problems, selectProblem } = useStore()

  const [kind, setKind] = useState('全部')
  const [query, setQuery] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [statsOpen, setStatsOpen] = useState(false)
  const [captureOpen, setCaptureOpen] = useState(false)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return notes.filter((n) => {
      if (kind !== '全部' && n.kind !== kind) return false
      if (q && !n.title.toLowerCase().includes(q) && !n.body.toLowerCase().includes(q)) return false
      return true
    })
  }, [notes, kind, query])

  const copyNote = async (n: NoteEntry) => {
    try {
      await navigator.clipboard?.writeText(n.body)
    } catch {
      // Clipboard unavailable in restricted contexts; visual state still confirms
    }
    setCopiedId(n.id)
    window.setTimeout(() => setCopiedId((prev) => (prev === n.id ? null : prev)), 1400)
  }

  const solvedCount = problems.filter((p) => p.status === '已完成').length

  return (
    <AppShell
      tools={
        <>
          <Button size="sm" icon={<ChartIcon size={13} />} onClick={() => setStatsOpen(true)}>
            统计
          </Button>
          <Button size="sm" variant="filled" icon={<PlusIcon size={13} />} onClick={() => setCaptureOpen(true)}>
            新建笔记
          </Button>
        </>
      }
    >
      <div className="nt-wrap">
        <header className="nt-head">
          <h1>知识沉淀</h1>
          <div className="nt-controls">
            <SegmentedControl
              aria-label="按类型筛选"
              size="sm"
              value={kind}
              onValueChange={setKind}
              items={kindTabs}
            />
            <label className="nt-search">
              <SearchIcon size={13} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索笔记或代码片段"
                aria-label="搜索笔记"
              />
              {query && (
                <button type="button" aria-label="清除搜索" onClick={() => setQuery('')}>
                  <CloseIcon size={12} />
                </button>
              )}
            </label>
          </div>
        </header>

        <div className="nt-grid">
          {filtered.map((n) => {
            const isCode = n.kind === '片段' || n.kind === '模板'
            const isCopied = copiedId === n.id
            return (
              <article className={`nt-card panel${n.kind === '错题' ? ' is-warn' : ''}`} key={n.id}>
                <div className="nt-card-top">
                  <span className={`chip ${n.kind === '错题' ? 'chip-warn' : isCode ? 'chip-ok' : 'chip-accent'}`}>
                    {n.kind}
                  </span>
                  <span className="faint num nt-time">{n.updatedAt}</span>
                  <button
                    type="button"
                    className="nt-copy"
                    aria-label={`复制 ${n.title}`}
                    onClick={() => copyNote(n)}
                  >
                    {isCopied ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                  </button>
                </div>

                <h2>{n.title}</h2>
                {isCode ? <pre className="nt-code">{n.body}</pre> : <p className="nt-body">{n.body}</p>}

                <div className="nt-foot">
                  <div className="nt-tags">
                    {n.tags.map((t) => (
                      <span className="chip chip-outline" key={t}>
                        {t}
                      </span>
                    ))}
                  </div>
                  {n.problemId && (
                    <button
                      type="button"
                      className="nt-link mono"
                      onClick={() => {
                        selectProblem(n.problemId!)
                        navigate('/workspace')
                      }}
                    >
                      #{n.problemId}
                    </button>
                  )}
                </div>
              </article>
            )
          })}

          {filtered.length === 0 && (
            <div className="empty-box panel nt-empty">
              <b>没有匹配内容</b>
              <p>切换分类或输入新的关键词，也可以点击右上角「新建笔记」。</p>
              <Button
                size="sm"
                onClick={() => {
                  setKind('全部')
                  setQuery('')
                }}
              >
                重置筛选
              </Button>
            </div>
          )}
        </div>
      </div>

      <Sheet open={statsOpen} onOpenChange={setStatsOpen} title="学习统计" closeButton>
        <div className="nt-stats">
          <div className="nt-stat-grid">
            <div className="nt-stat">
              <span className="muted">累计时长</span>
              <b className="num">{summaryMetrics.totalHours}h</b>
            </div>
            <div className="nt-stat">
              <span className="muted">连续天数</span>
              <b className="num">{summaryMetrics.streakDays} 天</b>
            </div>
            <div className="nt-stat">
              <span className="muted">完成进度</span>
              <b className="num">
                {solvedCount}/{problems.length}
              </b>
            </div>
            <div className="nt-stat">
              <span className="muted">运行通过率</span>
              <b className="num">{summaryMetrics.passRate}%</b>
            </div>
          </div>

          <section className="nt-stat-sec">
            <h3>七日节奏</h3>
            <WeekBars data={weekStats} goal={120} height={116} />
          </section>

          <section className="nt-stat-sec">
            <h3>专题分布</h3>
            <TagBars rows={categoryStats} />
          </section>
        </div>
      </Sheet>

      <QuickCapture open={captureOpen} onOpenChange={setCaptureOpen} />
    </AppShell>
  )
}
