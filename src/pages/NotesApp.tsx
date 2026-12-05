import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Button, Input, Modal, SearchField, Select } from '../components/ui'
import AppShell from '../components/AppShell'
import Panel from '../components/Panel'
import QuickCapture from '../components/QuickCapture'
import { type NoteEntry } from '../lib/data'
import { useStore } from '../lib/store'
import {
  CanvasIcon,
  CheckIcon,
  CopyIcon,
  PencilIcon,
  FileIcon,
  PlusIcon,
  StarIcon,
  TrashIcon,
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
  '错题',
  '已收藏',
] as const

export default function NotesApp() {
  const navigate = useNavigate()
  const { id: routeNoteId } = useParams()
  const [searchParams] = useSearchParams()
  const {
    notes,
    activeProblem,
    activeFileId,
    problems,
    selectProblem,
    setShowCanvas,
    toggleNoteStar,
    updateNote,
    deleteNote,
    updateFileContent,
  } = useStore()

  const [category, setCategory] = useState<string>(searchParams.get('category') ?? '全部')
  const [tagFilter, setTagFilter] = useState<string>('all')
  const [query, setQuery] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [captureOpen, setCaptureOpen] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [eTitle, setETitle] = useState('')
  const [eBody, setEBody] = useState('')
  const [eCategory, setECategory] = useState<NoteEntry['category']>('算法笔记')
  const [eTags, setETags] = useState('')
  const [eProblem, setEProblem] = useState('')

  const allTags = useMemo(() => {
    const set = new Set<string>()
    notes.forEach((n) => n.tags.forEach((t) => set.add(t)))
    return Array.from(set)
  }, [notes])

  const filteredNotes = useMemo(() => {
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
    navigate(`/workspace/${problemId}`)
  }

  function openEdit(n: NoteEntry) {
    setEditId(n.id)
    setETitle(n.title)
    setEBody(n.body)
    setECategory(n.category)
    setETags(n.tags.join(', '))
    setEProblem(n.problemId ?? '')
  }

  useEffect(() => {
    if (!routeNoteId) return
    const note = notes.find((n) => n.id === routeNoteId)
    if (note) openEdit(note)
    else navigate('/notes', { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeNoteId])

  const closeEdit = () => {
    setEditId(null)
    if (routeNoteId) navigate('/notes')
  }

  const saveEdit = () => {
    if (!editId) return
    updateNote(editId, {
      title: eTitle.trim() || '无标题笔记',
      body: eBody,
      category: eCategory,
      tags: eTags
        .split(/[,，\s]+/)
        .map((t) => t.trim())
        .filter(Boolean),
      problemId: eProblem || undefined,
    })
    closeEdit()
  }

  return (
    <AppShell>
      <div className="nt-wrap">
        <header className="nt-head">
          <h1>知识库</h1>
          <div className="nt-controls">
            <Select
              aria-label="按自定义标签筛选"
              size="sm"
              value={tagFilter}
              onValueChange={setTagFilter}
              items={[
                { value: 'all', label: '全部标签' },
                ...allTags.map((t) => ({ value: t, label: t })),
              ]}
            />
            <SearchField
              className="nt-search"
              size="sm"
              placeholder="搜索笔记、模板或错题"
              aria-label="搜索知识库"
              value={query}
              onValueChange={setQuery}
            />
            <Button
              size="sm"
              variant="filled"
              icon={<PlusIcon size={13} />}
              onClick={() => setCaptureOpen(true)}
            >
              新建笔记
            </Button>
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

        <div className="nt-grid">
          {filteredNotes.map((n: NoteEntry) => {
            const isCode =
              n.category === '代码片段' || n.category === '算法模板' || n.category === '代码笔记'
            const isCopied = copiedId === n.id
            return (
              <Panel className="nt-card" key={n.id}>
                <div className="nt-card-top">
                  <span className={`chip ${n.category === '错题' ? 'chip-warn' : 'chip-outline'}`}>
                    {n.category}
                  </span>
                  <span className="faint num nt-time">{n.updatedAt}</span>
                  <div className="nt-card-actions">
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
                    <button
                      type="button"
                      className="nt-copy"
                      aria-label={`编辑 ${n.title}`}
                      onClick={() => openEdit(n)}
                    >
                      <PencilIcon size={13} />
                    </button>
                    <button
                      type="button"
                      className="nt-copy"
                      aria-label={`删除 ${n.title}`}
                      onClick={() => deleteNote(n.id)}
                    >
                      <TrashIcon size={12} />
                    </button>
                  </div>
                </div>

                <h2>{n.title}</h2>
                {isCode ? (
                  <pre className="nt-code">{n.body}</pre>
                ) : (
                  <p className="nt-body">{n.body}</p>
                )}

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
              </Panel>
            )
          })}

          {filteredNotes.length === 0 && (
            <Panel className="empty-box nt-empty">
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
            </Panel>
          )}
        </div>
      </div>

      <Modal
        open={Boolean(editId)}
        onOpenChange={(open) => !open && closeEdit()}
        title="编辑笔记"
        size="sm"
        footer={
          <>
            <Button onClick={closeEdit}>取消</Button>
            <Button variant="filled" onClick={saveEdit}>
              保存
            </Button>
          </>
        }
      >
        <div className="nt-form">
          <Input aria-label="笔记标题" value={eTitle} onValueChange={setETitle} autoFocus />
          <div className="nt-form-row">
            <Select
              aria-label="笔记分类"
              value={eCategory}
              onValueChange={(v) => setECategory(v as NoteEntry['category'])}
              items={filterCats
                .filter((c) => c !== '全部' && c !== '已收藏')
                .map((c) => ({ value: c, label: c }))}
            />
            <Select
              aria-label="关联题目"
              value={eProblem}
              onValueChange={setEProblem}
              items={[
                { value: '', label: '不关联题目' },
                ...problems.map((p) => ({ value: p.id, label: `#${p.id} ${p.title}` })),
              ]}
            />
          </div>
          <Input
            aria-label="标签"
            placeholder="标签，用逗号分隔"
            value={eTags}
            onValueChange={setETags}
          />
          <textarea
            className="nt-form-body"
            aria-label="笔记正文，支持简单 Markdown"
            value={eBody}
            onChange={(e) => setEBody(e.target.value)}
            rows={10}
          />
        </div>
      </Modal>

      <QuickCapture open={captureOpen} onOpenChange={setCaptureOpen} initialMode="note" />
    </AppShell>
  )
}
