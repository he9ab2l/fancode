import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Select, Sheet } from 'glisse'
import AppShell from '../components/AppShell'
import QuickCapture from '../components/QuickCapture'
import { StatsView } from '../components/StatsView'
import { stlLibrary, type NoteEntry } from '../lib/data'
import { useStore } from '../lib/store'
import {
  CanvasIcon,
  ChartIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  FileIcon,
  PlayIcon,
  PlusIcon,
  SearchIcon,
  StarIcon,
} from '../components/Icons'
import './notes.css'

const filterCats = [
  '全部',
  '算法笔记',
  '数据结构',
  '数学笔记',
  '代码笔记',
  '代码片段',
  '算法模板',
  'STL 函数库',
  '错题',
  '已收藏',
] as const

export default function NotesApp() {
  const navigate = useNavigate()
  const {
    notes,
    activeProblem,
    activeFileId,
    selectProblem,
    setShowCanvas,
    toggleNoteStar,
    updateFileContent,
  } = useStore()

  const [category, setCategory] = useState<string>('全部')
  const [tagFilter, setTagFilter] = useState<string>('all')
  const [query, setQuery] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [statsOpen, setStatsOpen] = useState(false)
  const [captureOpen, setCaptureOpen] = useState(false)

  const allTags = useMemo(() => {
    const set = new Set<string>()
    notes.forEach((n) => n.tags.forEach((t) => set.add(t)))
    return Array.from(set)
  }, [notes])

  const filteredNotes = useMemo(() => {
    if (category === 'STL 函数库') return []
    const q = query.trim().toLowerCase()
    return notes.filter((n) => {
      if (category === '已收藏' && !n.starred) return false
      if (category !== '全部' && category !== '已收藏' && n.category !== category) return false
      if (tagFilter !== 'all' && !n.tags.includes(tagFilter)) return false
      if (
        q &&
        !n.title.toLowerCase().includes(q) &&
        !n.body.toLowerCase().includes(q) &&
        !n.tags.some((t) => t.toLowerCase().includes(q))
      ) {
        return false
      }
      return true
    })
  }, [notes, category, tagFilter, query])

  const filteredStl = useMemo(() => {
    if (category !== 'STL 函数库') return []
    const q = query.trim().toLowerCase()
    if (!q) return stlLibrary
    return stlLibrary.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.header.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q),
    )
  }, [category, query])

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard?.writeText(text)
    } catch {
      // Clipboard may be blocked in headless context; visual badge confirms
    }
    setCopiedId(id)
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1400)
  }

  const insertSnippetToEditor = (snippet: string) => {
    const file = activeProblem.files.find((f) => f.id === activeFileId) ?? activeProblem.files[0]
    if (file) {
      updateFileContent(activeProblem.id, file.id, `${file.content}\n// 插入片段\n${snippet}`)
    }
    navigate('/workspace')
  }

  const jumpProblem = (problemId: string, withCanvas = false) => {
    selectProblem(problemId)
    if (withCanvas) setShowCanvas(true)
    navigate('/workspace')
  }

  return (
    <AppShell
      tools={
        <>
          <Button size="sm" icon={<ChartIcon size={13} />} onClick={() => setStatsOpen(true)}>
            学习统计
          </Button>
          <Button size="sm" variant="filled" icon={<PlusIcon size={13} />} onClick={() => setCaptureOpen(true)}>
            新建笔记
          </Button>
        </>
      }
    >
      <div className="nt-wrap">
        <header className="nt-head">
          <h1>个人知识库</h1>
          <div className="nt-controls">
            <Select
              aria-label="按自定义标签筛选"
              size="sm"
              value={tagFilter}
              onValueChange={setTagFilter}
              items={[{ value: 'all', label: '全部标签' }, ...allTags.map((t) => ({ value: t, label: t }))]}
            />
            <label className="nt-search">
              <SearchIcon size={13} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索笔记、模板、错题或 STL"
                aria-label="搜索知识库"
              />
              {query && (
                <button type="button" aria-label="清除搜索" onClick={() => setQuery('')}>
                  <CloseIcon size={12} />
                </button>
              )}
            </label>
          </div>
        </header>

        <div className="nt-cat-strip" role="group" aria-label="知识分类">
          {filterCats.map((c) => (
            <button
              key={c}
              type="button"
              className={`nt-cat-pill${category === c ? ' is-active' : ''}`}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>

        {category === 'STL 函数库' ? (
          <div className="nt-grid">
            {filteredStl.map((s) => {
              const isCopied = copiedId === s.id
              return (
                <article className="nt-card panel" key={s.id}>
                  <div className="nt-card-top">
                    <span className="chip chip-accent mono">{s.header}</span>
                    <button
                      type="button"
                      className="nt-copy"
                      aria-label={`复制 ${s.name}`}
                      onClick={() => copyText(s.id, s.snippet)}
                    >
                      {isCopied ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                    </button>
                  </div>

                  <h2>{s.name}</h2>
                  <p className="nt-body">{s.summary}</p>
                  <div className="nt-stl-meta">
                    <div>
                      <span>参数</span>
                      <code className="mono">{s.params}</code>
                    </div>
                    <div>
                      <span>返回</span>
                      <span>{s.returns}</span>
                    </div>
                  </div>
                  <pre className="nt-code">{s.example}</pre>

                  <div className="nt-foot">
                    <button
                      type="button"
                      className="nt-insert"
                      onClick={() => insertSnippetToEditor(s.snippet)}
                    >
                      <PlayIcon size={11} />
                      <span>插入当前代码</span>
                    </button>
                  </div>
                </article>
              )
            })}
            {filteredStl.length === 0 && (
              <div className="empty-box panel nt-empty">
                <b>未找到匹配的 STL 函数</b>
                <p>清空搜索关键词查看全部常用函数说明。</p>
              </div>
            )}
          </div>
        ) : (
          <div className="nt-grid">
            {filteredNotes.map((n: NoteEntry) => {
              const isCode = n.category === '代码片段' || n.category === '算法模板' || n.category === '代码笔记'
              const isCopied = copiedId === n.id
              return (
                <article className={`nt-card panel${n.category === '错题' ? ' is-warn' : ''}`} key={n.id}>
                  <div className="nt-card-top">
                    <span
                      className={`chip ${
                        n.category === '错题' ? 'chip-warn' : isCode ? 'chip-ok' : 'chip-accent'
                      }`}
                    >
                      {n.category}
                    </span>
                    <span className="faint num nt-time">{n.updatedAt}</span>
                    <button
                      type="button"
                      className="nt-star"
                      aria-label={n.starred ? `取消收藏 ${n.title}` : `收藏 ${n.title}`}
                      onClick={() => toggleNoteStar(n.id)}
                    >
                      <StarIcon size={13} filled={n.starred} />
                    </button>
                    <button
                      type="button"
                      className="nt-copy"
                      aria-label={`复制 ${n.title}`}
                      onClick={() => copyText(n.id, n.body)}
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

                    <div className="nt-links">
                      {isCode && (
                        <button
                          type="button"
                          className="nt-insert"
                          onClick={() => insertSnippetToEditor(n.body)}
                        >
                          复用
                        </button>
                      )}
                      {n.codeFile && n.problemId && (
                        <button
                          type="button"
                          className="nt-link-sub"
                          onClick={() => jumpProblem(n.problemId!)}
                        >
                          <FileIcon size={11} />
                          <span>{n.codeFile}</span>
                        </button>
                      )}
                      {n.boardName && n.problemId && (
                        <button
                          type="button"
                          className="nt-link-sub"
                          onClick={() => jumpProblem(n.problemId!, true)}
                        >
                          <CanvasIcon size={11} />
                          <span>{n.boardName}</span>
                        </button>
                      )}
                      {n.problemId && (
                        <button
                          type="button"
                          className="nt-link mono"
                          onClick={() => jumpProblem(n.problemId!)}
                        >
                          #{n.problemId}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}

            {filteredNotes.length === 0 && (
              <div className="empty-box panel nt-empty">
                <b>没有匹配内容</b>
                <p>切换分类、标签或输入新关键词，也可以右上角点击「新建笔记」。</p>
                <Button
                  size="sm"
                  onClick={() => {
                    setCategory('全部')
                    setTagFilter('all')
                    setQuery('')
                  }}
                >
                  重置筛选
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      <Sheet open={statsOpen} onOpenChange={setStatsOpen} title="个人学习统计" closeButton className="stats-sheet">
        <StatsView />
      </Sheet>

      <QuickCapture open={captureOpen} onOpenChange={setCaptureOpen} initialMode="note" />
    </AppShell>
  )
}
