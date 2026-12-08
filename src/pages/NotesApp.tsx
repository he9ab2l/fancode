import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Fuse from 'fuse.js'
import { Check, Code2, Copy, Pencil, Plus, Star, Trash2 } from 'lucide-react'
import AppShell from '../components/AppShell'
import MarkdownView from '../components/MarkdownView'
import ModuleGuard from '../components/ModuleGuard'
import PageHeader from '../components/PageHeader'
import QuickCapture from '../components/QuickCapture'
import { Button, ConfirmDialog, Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle, Input, SearchInput, Select, useSlidingIndicator } from '../components/ui'
import type { NoteEntry } from '../lib/data'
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
    templates,
    problems,
    activeProblem,
    activeFileId,
    selectProblem,
    toggleNoteStar,
    updateNote,
    deleteNote,
    addTemplate,
    deleteTemplate,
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
  const [addingTemplate, setAddingTemplate] = useState(false)
  const [tplName, setTplName] = useState('')
  const [tplSnippet, setTplSnippet] = useState('')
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
  const { containerRef: noteListRef, style: noteListStyle } = useSlidingIndicator('vertical', [
    selected?.id,
    filteredNotes.length,
    view,
  ])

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
          tabKey={view}
          actions={
            view === 'templates' ? (
              <Button size="sm" variant="primary" onClick={() => setAddingTemplate(true)}>
                <Plus className="h-3.5 w-3.5" />
                <span>新建模板</span>
              </Button>
            ) : (
              <Button size="sm" variant="primary" onClick={() => setCaptureOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                <span>新建笔记</span>
              </Button>
            )
          }
          tabs={
            <>
              <button
                type="button"
                aria-current={view === 'notes' ? 'page' : undefined}
                onClick={() => setView('notes')}
                className={cn(
                  'relative px-3 py-2 text-[12.5px] font-medium transition-colors cursor-pointer',
                  view === 'notes' ? 'text-[var(--ink)]' : 'text-[var(--muted)] hover:text-[var(--ink)]',
                )}
              >
                全部笔记 ({notes.length})
              </button>
              <button
                type="button"
                aria-current={view === 'templates' ? 'page' : undefined}
                onClick={() => setView('templates')}
                className={cn(
                  'relative px-3 py-2 text-[12.5px] font-medium transition-colors cursor-pointer',
                  view === 'templates' ? 'text-[var(--ink)]' : 'text-[var(--muted)] hover:text-[var(--ink)]',
                )}
              >
                代码模板 ({templates.length})
              </button>
            </>
          }
        />

        {view === 'notes' && (
          <div className="grid min-h-[calc(100dvh-180px)] grid-cols-1 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] lg:grid-cols-[300px_minmax(0,1fr)]">
            {/* Left Note Index: Filters live right above the list they filter */}
            <aside className="flex min-w-0 flex-col border-b border-[var(--line)] lg:border-b-0 lg:border-r">
              <div className="space-y-2 border-b border-[var(--line)] p-3">
                <SearchInput value={query} onValueChange={setQuery} placeholder="搜索笔记…" className="w-full" />
                <div className="grid grid-cols-2 gap-1.5">
                  <Select
                    aria-label="按分类筛选"
                    size="xs"
                    value={category}
                    onValueChange={setCategory}
                    items={filterCats.map((c) => ({ value: c, label: c === '全部' ? '全部分类' : c }))}
                  />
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
                </div>
              </div>

              <div className="max-h-[calc(100dvh-290px)] min-h-[240px] flex-1 overflow-y-auto overscroll-contain p-2">
                <div ref={noteListRef as React.RefObject<HTMLDivElement>} className="relative space-y-0.5">
                  <span
                    aria-hidden="true"
                    style={noteListStyle}
                    className="pointer-events-none absolute inset-x-0 top-0 rounded-[var(--radius-md)] bg-[var(--surface-2)]"
                  />
                  {filteredNotes.map((n) => {
                    const active = selected?.id === n.id
                    return (
                      <button
                        key={n.id}
                        type="button"
                        aria-current={active ? 'true' : undefined}
                        onClick={() => {
                          setSelectedId(n.id)
                          setEditing(false)
                        }}
                        className="relative z-10 block w-full cursor-pointer rounded-[var(--radius-md)] px-3 py-2.5 text-left transition-colors hover:bg-[var(--surface-2)]/50"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={cn('truncate text-[13px]', active ? 'font-medium text-[var(--ink)]' : 'text-[var(--ink-2)]')}>
                            {n.title}
                          </span>
                          {n.starred && <Star className="h-3 w-3 shrink-0 fill-[var(--warn)] text-[var(--warn)]" />}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[var(--faint)]">
                          <span>{n.category}</span>
                          <span>·</span>
                          <span>{n.updatedAt}</span>
                        </div>
                      </button>
                    )
                  })}
                  {filteredNotes.length === 0 && (
                    <div className="py-12 text-center text-[12.5px] text-[var(--muted)]">没有匹配的笔记</div>
                  )}
                </div>
              </div>
            </aside>

            {/* Right Clean Reader / Editor Canvas */}
            <section className="flex min-w-0 flex-col">
              {!selected ? (
                <div className="flex flex-1 items-center justify-center text-[13px] text-[var(--muted)]">
                  暂无选中笔记
                </div>
              ) : editing ? (
                <div className="flex flex-1 flex-col gap-3 p-5">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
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
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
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
                        ...problems.map((p) => ({ value: p.id, label: `${p.id}. ${p.title}` })),
                      ]}
                      className="w-full"
                    />
                  </div>
                  <div className="grid flex-1 grid-cols-1 gap-3 md:grid-cols-2">
                    <textarea
                      aria-label="笔记正文（Markdown）"
                      rows={14}
                      value={eBody}
                      onChange={(e) => setEBody(e.target.value)}
                      className="h-full w-full rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg)] p-3 font-mono text-[12.5px] focus:border-[var(--muted)] focus:outline-none"
                    />
                    <div className="max-h-[420px] overflow-y-auto rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg)] p-3.5">
                      <MarkdownView content={eBody} />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <Button variant="ghost" onClick={() => setEditing(false)}>取消</Button>
                    <Button variant="primary" onClick={saveEdit}>保存笔记</Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[var(--line)] px-6">
                    <div className="flex min-w-0 items-center gap-2 text-[12px] text-[var(--muted)]">
                      <span>{selected.category}</span>
                      <span className="text-[var(--line-2)]">·</span>
                      <span className="text-[var(--faint)]">{selected.updatedAt}</span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {(selected.category === '代码片段' || selected.category === '算法模板' || selected.category === '代码笔记') && (
                        <Button size="xs" variant="secondary" onClick={() => insertToWorkspace(selected.body)}>
                          <Code2 className="h-3.5 w-3.5" />
                          <span>插入编码台</span>
                        </Button>
                      )}
                      {selected.problemId && (
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            selectProblem(selected.problemId!)
                            navigate(`/workspace/${selected.problemId}`)
                          }}
                        >
                          {selected.problemId} →
                        </Button>
                      )}
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label="收藏笔记"
                        onClick={() => toggleNoteStar(selected.id)}
                      >
                        <Star className={cn('h-3.5 w-3.5', selected.starred && 'fill-[var(--warn)] text-[var(--warn)]')} />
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

                  <div className="min-h-0 flex-1 overflow-y-auto px-7 py-6">
                    <article className="max-w-[700px] space-y-4">
                      <div>
                        <h2 className="text-[20px] font-semibold leading-snug tracking-[-0.02em] text-[var(--ink)]">
                          {selected.title}
                        </h2>
                        {selected.tags.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {selected.tags.map((t) => (
                              <span
                                key={t}
                                className="rounded-[var(--radius-sm)] bg-[var(--surface-2)] px-2 py-0.5 text-[11.5px] text-[var(--muted)]"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <MarkdownView content={selected.body} className="leading-[1.8]" />
                    </article>
                  </div>
                </>
              )}
            </section>
          </div>
        )}

        {view === 'templates' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {templates.map((tpl) => (
              <div key={tpl.id} className="space-y-2.5 border-b border-[var(--line)] pb-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="truncate text-[14px] font-semibold text-[var(--ink)]">{tpl.name}</h2>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button size="xs" variant="outline" onClick={() => copyText(tpl.id, tpl.snippet)}>
                      {copiedId === tpl.id ? <Check className="h-3 w-3 text-[var(--ok)]" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedId === tpl.id ? '已复制' : '复制'}</span>
                    </Button>
                    <Button size="xs" variant="secondary" onClick={() => insertToWorkspace(tpl.snippet)}>
                      插入编码台
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`删除模板 ${tpl.name}`}
                      onClick={() => deleteTemplate(tpl.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[var(--muted)] hover:text-[var(--bad)]" />
                    </Button>
                  </div>
                </div>
                <pre className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] p-3 font-mono text-[12px] text-[var(--ink-2)]">
                  {tpl.snippet}
                </pre>
              </div>
            ))}
            {templates.length === 0 && (
              <div className="col-span-full py-12 text-center text-[13px] text-[var(--muted)]">暂无代码模板</div>
            )}
          </div>
        )}

        <Dialog open={addingTemplate} onOpenChange={setAddingTemplate}>
          <DialogContent size="sm">
            <DialogHeader>
              <DialogTitle>新建代码模板</DialogTitle>
            </DialogHeader>
            <DialogBody className="space-y-3">
              <Input
                aria-label="模板名称"
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                placeholder="模板名称，如：Dijkstra 最短路"
                autoFocus
              />
              <textarea
                aria-label="模板代码"
                rows={7}
                value={tplSnippet}
                onChange={(e) => setTplSnippet(e.target.value)}
                placeholder="输入可复用代码片段…"
                className="w-full rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg)] p-2.5 font-mono text-[12px] text-[var(--ink)] placeholder:text-[var(--faint)] focus:border-[var(--muted)] focus:outline-none"
              />
            </DialogBody>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setAddingTemplate(false)}>取消</Button>
              <Button
                variant="primary"
                disabled={!tplName.trim() || !tplSnippet.trim()}
                onClick={() => {
                  addTemplate(tplName, tplSnippet)
                  setTplName('')
                  setTplSnippet('')
                  setAddingTemplate(false)
                }}
              >
                保存模板
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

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
