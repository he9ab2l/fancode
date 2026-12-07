import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Fuse from 'fuse.js'
import { Check, Code2, Copy, Pencil, Plus, Star, Trash2 } from 'lucide-react'
import AppShell from '../components/AppShell'
import MarkdownView from '../components/MarkdownView'
import ModuleGuard from '../components/ModuleGuard'
import PageHeader from '../components/PageHeader'
import QuickCapture from '../components/QuickCapture'
import { Badge, Button, ConfirmDialog, Input, SearchInput, Select } from '../components/ui'
import { codeTemplates, type NoteEntry } from '../lib/data'
import { useStore } from '../lib/store'
import { cn } from '../lib/utils'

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

export default function NotesApp({ initialTab }: { initialTab?: 'notes' | 'templates' }) {
  const { id: routeNoteId } = useParams()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const {
    notes,
    problems,
    activeProblem,
    activeFileId,
    selectProblem,
    toggleNoteStar,
    updateNote,
    deleteNote,
    updateFileContent,
  } = useStore()

  const [view, setView] = useState<'notes' | 'templates'>(
    initialTab ?? (pathname.startsWith('/templates') ? 'templates' : 'notes'),
  )
  const [category, setCategory] = useState<string>(searchParams.get('category') || '全部')
  const [tagFilter, setTagFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState(routeNoteId ?? notes[0]?.id ?? '')
  const [editing, setEditing] = useState(false)
  const [eTitle, setETitle] = useState('')
  const [eBody, setEBody] = useState('')
  const [eCat, setECat] = useState<NoteEntry['category']>('算法笔记')
  const [eTags, setETags] = useState('')
  const [eProb, setEProb] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [captureOpen, setCaptureOpen] = useState(false)
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)

  useEffect(() => {
    if (routeNoteId) {
      setView('notes')
      setSelectedId(routeNoteId)
    }
  }, [routeNoteId])

  const allTags = useMemo(() => {
    const s = new Set<string>()
    notes.forEach((n) => n.tags.forEach((t) => s.add(t)))
    return Array.from(s)
  }, [notes])

  const filteredNotes = useMemo(() => {
    let base = notes.filter((n) => {
      if (category === '已收藏' && !n.starred) return false
      if (category !== '全部' && category !== '已收藏' && n.category !== category) return false
      if (tagFilter !== 'all' && !n.tags.includes(tagFilter)) return false
      return true
    })
    if (query.trim()) {
      const fuse = new Fuse(base, { keys: ['title', 'body', 'tags', 'category'], threshold: 0.38 })
      base = fuse.search(query.trim()).map((r) => r.item)
    }
    return base
  }, [notes, category, tagFilter, query])

  const selected = notes.find((n) => n.id === selectedId) ?? filteredNotes[0]

  const startEdit = (n: NoteEntry) => {
    setETitle(n.title)
    setEBody(n.body)
    setECat(n.category)
    setETags(n.tags.join(', '))
    setEProb(n.problemId ?? '')
    setEditing(true)
  }

  const saveEdit = () => {
    if (!selected) return
    updateNote(selected.id, {
      title: eTitle.trim() || '无标题笔记',
      body: eBody,
      category: eCat,
      tags: eTags.split(/[,，\s]+/).map((t) => t.trim()).filter(Boolean),
      problemId: eProb || undefined,
    })
    setEditing(false)
  }

  const insertToWorkspace = (snippet: string) => {
    const file = activeProblem.files.find((f) => f.id === activeFileId) ?? activeProblem.files[0]
    if (file) {
      updateFileContent(activeProblem.id, file.id, `${file.content.trimEnd()}\n\n// 插入片段\n${snippet}\n`)
    }
    navigate(`/workspace/${activeProblem.id}`)
  }

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard?.writeText(text)
    } catch {
      // ignore clipboard block
    }
    setCopiedId(id)
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1400)
  }

  return (
    <ModuleGuard moduleId="notes">
      <AppShell>
        <PageHeader
          title="知识库"
          actions={
            <Button size="sm" variant="primary" onClick={() => setCaptureOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              <span>新建笔记</span>
            </Button>
          }
          tabs={
            <>
              <button
                type="button"
                onClick={() => setView('notes')}
                className={cn(
                  'relative px-3 py-2 text-[12.5px] font-medium cursor-pointer',
                  view === 'notes'
                    ? 'text-[var(--ink)] after:absolute after:inset-x-1 after:bottom-0 after:h-[1.5px] after:bg-[var(--ink)]'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]',
                )}
              >
                全部笔记 ({notes.length})
              </button>
              <button
                type="button"
                onClick={() => setView('templates')}
                className={cn(
                  'relative px-3 py-2 text-[12.5px] font-medium cursor-pointer',
                  view === 'templates'
                    ? 'text-[var(--ink)] after:absolute after:inset-x-1 after:bottom-0 after:h-[1.5px] after:bg-[var(--ink)]'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]',
                )}
              >
                代码模板 ({codeTemplates.length})
              </button>
            </>
          }
        />

        {view === 'notes' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {filterCats.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(c)}
                    className={cn(
                      'rounded-[var(--radius-sm)] border px-2.5 py-1 text-[12px] transition-colors cursor-pointer',
                      category === c
                        ? 'border-[var(--ink)] bg-[var(--surface-2)] font-medium text-[var(--ink)]'
                        : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--ink)]',
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <Select
                  aria-label="按标签筛选"
                  size="xs"
                  value={tagFilter}
                  onValueChange={setTagFilter}
                  items={[
                    { value: 'all', label: '全部标签' },
                    ...allTags.map((t) => ({ value: t, label: t })),
                  ]}
                />
                <SearchInput value={query} onValueChange={setQuery} placeholder="搜索笔记…" className="w-52" />
              </div>
            </div>

            <div className="grid min-h-[500px] grid-cols-1 gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
              {/* Left Note Index */}
              <div className="min-w-0 overflow-hidden lg:border-r lg:border-[var(--line)] lg:pr-4">
                <div className="space-y-0.5">
                  {filteredNotes.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      aria-current={selected?.id === n.id ? 'true' : undefined}
                      onClick={() => {
                        setSelectedId(n.id)
                        setEditing(false)
                      }}
                      className={cn(
                        'block w-full cursor-pointer rounded-[var(--radius-md)] px-3 py-2.5 text-left transition-colors',
                        selected?.id === n.id ? 'bg-[var(--surface-2)]' : 'hover:bg-[var(--surface-2)]/50',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge tone={n.category === '错题' ? 'warn' : 'outline'}>{n.category}</Badge>
                        <span className="text-[11px] text-[var(--faint)]">{n.updatedAt}</span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <span className="truncate text-[13.5px] font-medium text-[var(--ink)]">{n.title}</span>
                        {n.starred && <Star className="h-3.5 w-3.5 shrink-0 fill-[var(--warn)] text-[var(--warn)]" />}
                      </div>
                      <p className="mt-1 line-clamp-2 text-[12px] text-[var(--muted)]">{n.body}</p>
                    </button>
                  ))}
                  {filteredNotes.length === 0 && (
                    <div className="py-12 text-center text-[13px] text-[var(--muted)]">没有匹配的笔记</div>
                  )}
                </div>
              </div>

              {/* Right Reader / Split Editor */}
              <div className="min-w-0">
                {!selected ? (
                  <div className="flex h-full items-center justify-center text-[13px] text-[var(--muted)]">
                    暂无选中笔记
                  </div>
                ) : editing ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        aria-label="笔记标题"
                        value={eTitle}
                        onChange={(e) => setETitle(e.target.value)}
                        placeholder="笔记标题"
                      />
                      <Select
                        aria-label="编辑笔记分类"
                        value={eCat}
                        onValueChange={(v) => setECat(v as NoteEntry['category'])}
                        items={filterCats.filter((c) => c !== '全部' && c !== '已收藏').map((c) => ({ value: c, label: c }))}
                        className="w-full"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        aria-label="笔记标签（逗号分隔）"
                        value={eTags}
                        onChange={(e) => setETags(e.target.value)}
                        placeholder="标签（逗号分隔）"
                      />
                      <Select
                        aria-label="关联题目"
                        value={eProb}
                        onValueChange={setEProb}
                        items={[
                          { value: '', label: '不关联题目' },
                          ...problems.map((p) => ({ value: p.id, label: `#${p.id} ${p.title}` })),
                        ]}
                        className="w-full"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <textarea
                        aria-label="笔记正文（Markdown）"
                        rows={12}
                        value={eBody}
                        onChange={(e) => setEBody(e.target.value)}
                        className="w-full rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg)] p-3 font-mono text-[12.5px] focus:border-[var(--accent)] focus:outline-none"
                      />
                      <div className="rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg)] p-3 overflow-y-auto max-h-[300px]">
                        <MarkdownView content={eBody} />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" onClick={() => setEditing(false)}>取消</Button>
                      <Button variant="primary" onClick={saveEdit}>保存笔记</Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--line)] pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <Badge tone={selected.category === '错题' ? 'warn' : 'outline'}>{selected.category}</Badge>
                          <span className="text-[12px] text-[var(--faint)]">更新于 {selected.updatedAt}</span>
                        </div>
                        <h2 className="mt-1.5 text-[18px] font-semibold text-[var(--ink)]">{selected.title}</h2>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {selected.tags.map((t) => (
                            <Badge key={t} tone="neutral">#{t}</Badge>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label="收藏笔记"
                          onClick={() => toggleNoteStar(selected.id)}
                        >
                          <Star className={cn('h-4 w-4', selected.starred && 'fill-[var(--warn)] text-[var(--warn)]')} />
                        </Button>
                        <Button size="icon-sm" variant="ghost" aria-label="编辑笔记" onClick={() => startEdit(selected)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label="删除笔记"
                          onClick={() => setPendingDeleteId(selected.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-[var(--muted)] hover:text-[var(--bad)]" />
                        </Button>
                      </div>
                    </div>

                    <MarkdownView content={selected.body} />

                    <div className="flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-3">
                      {(selected.category === '代码片段' || selected.category === '算法模板' || selected.category === '代码笔记') && (
                        <Button size="sm" variant="primary" onClick={() => insertToWorkspace(selected.body)}>
                          <Code2 className="h-3.5 w-3.5" />
                          <span>插入到当前编码台</span>
                        </Button>
                      )}
                      {selected.problemId && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            selectProblem(selected.problemId!)
                            navigate(`/workspace/${selected.problemId}`)
                          }}
                        >
                          跳转到关联题目 #{selected.problemId} →
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {view === 'templates' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {codeTemplates.map((tpl) => (
              <div key={tpl.id} className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-[14px] font-semibold text-[var(--ink)]">{tpl.name}</h2>
                  <div className="flex items-center gap-1.5">
                    <Button size="xs" variant="outline" onClick={() => copyText(tpl.id, tpl.snippet)}>
                      {copiedId === tpl.id ? <Check className="h-3 w-3 text-[var(--ok)]" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedId === tpl.id ? '已复制' : '复制'}</span>
                    </Button>
                    <Button size="xs" variant="primary" onClick={() => insertToWorkspace(tpl.snippet)}>
                      插入编码台
                    </Button>
                  </div>
                </div>
                <pre className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg)] p-3 font-mono text-[12px] text-[var(--ink-2)]">
                  {tpl.snippet}
                </pre>
              </div>
            ))}
          </div>
        )}

        <QuickCapture open={captureOpen} onOpenChange={setCaptureOpen} initialMode="note" />

        <ConfirmDialog
          open={pendingDeleteId !== null}
          onOpenChange={(open) => !open && setPendingDeleteId(null)}
          title="删除这篇笔记？"
          description="笔记正文与标签会一并删除，且无法恢复。"
          onConfirm={() => {
            if (!pendingDeleteId) return
            deleteNote(pendingDeleteId)
            setPendingDeleteId(null)
          }}
        />
      </AppShell>
    </ModuleGuard>
  )
}
