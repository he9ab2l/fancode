import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Fuse from 'fuse.js'
import { Check, Code2, Copy, Pencil, Plus, Star, Trash2 } from 'lucide-react'
import AppShell from '../components/AppShell'
import MarkdownView from '../components/MarkdownView'
import ModuleGuard from '../components/ModuleGuard'
import PageHeader from '../components/PageHeader'
import QuickCapture from '../components/QuickCapture'
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  Input,
  SearchInput,
  Select,
  Textarea,
  UnderlineTabBar,
} from '../components/ui'
import { isModuleEnabled } from '../core/config'
import { selectActiveProblem, useStoreShallow } from '../lib/store'
import { codeTemplates } from '../lib/templates'
import { cn } from '../lib/utils'
import { useConfigStore } from '../stores/useConfigStore'
import type { NoteCategory, NoteEntry } from '../types/domain'

const FILTER_CATEGORIES = [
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

const EDIT_CATEGORIES: NoteCategory[] = [
  '算法笔记',
  '数据结构',
  '数学笔记',
  '代码笔记',
  '代码片段',
  '算法模板',
  '错题',
]

const NO_PROBLEM_VALUE = '__none__'

export default function NotesApp({ initialTab }: { initialTab?: 'notes' | 'templates' }) {
  const { id: routeNoteId } = useParams()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const templatesEnabled = useConfigStore((s) => isModuleEnabled(s.config, 'tool-templates'))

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
  } = useStoreShallow((s) => ({
    notes: s.notes,
    problems: s.problems,
    activeProblem: selectActiveProblem(s),
    activeFileId: s.activeFileId,
    selectProblem: s.selectProblem,
    toggleNoteStar: s.toggleNoteStar,
    updateNote: s.updateNote,
    deleteNote: s.deleteNote,
    updateFileContent: s.updateFileContent,
  }))

  const resolvedTab: 'notes' | 'templates' =
    templatesEnabled && (initialTab === 'templates' || pathname.startsWith('/templates')) ? 'templates' : 'notes'

  const [view, setView] = useState<'notes' | 'templates'>(resolvedTab)
  const [category, setCategory] = useState<string>(searchParams.get('category') || '全部')
  const [tagFilter, setTagFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState(routeNoteId ?? notes[0]?.id ?? '')
  const [editing, setEditing] = useState(false)
  const [eTitle, setETitle] = useState('')
  const [eBody, setEBody] = useState('')
  const [eCat, setECat] = useState<NoteCategory>('算法笔记')
  const [eTags, setETags] = useState('')
  const [eProb, setEProb] = useState(NO_PROBLEM_VALUE)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [captureOpen, setCaptureOpen] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<NoteEntry | null>(null)

  useEffect(() => {
    setView(resolvedTab)
  }, [resolvedTab])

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

  const fuse = useMemo(
    () => new Fuse(notes, { keys: ['title', 'body', 'tags', 'category'], threshold: 0.36 }),
    [notes],
  )

  const filteredNotes = useMemo(() => {
    const base = query.trim() ? fuse.search(query.trim()).map((r) => r.item) : notes
    return base.filter((n) => {
      if (category === '已收藏' && !n.starred) return false
      if (category !== '全部' && category !== '已收藏' && n.category !== category) return false
      if (tagFilter !== 'all' && !n.tags.includes(tagFilter)) return false
      return true
    })
  }, [notes, fuse, category, tagFilter, query])

  const selected = notes.find((n) => n.id === selectedId) ?? filteredNotes[0]
  const hasFilter = category !== '全部' || tagFilter !== 'all' || query.trim().length > 0

  const startEdit = (n: NoteEntry) => {
    setETitle(n.title)
    setEBody(n.body)
    setECat(n.category)
    setETags(n.tags.join(', '))
    setEProb(n.problemId ?? NO_PROBLEM_VALUE)
    setEditing(true)
  }

  const saveEdit = () => {
    if (!selected) return
    updateNote(selected.id, {
      title: eTitle.trim() || '无标题笔记',
      body: eBody,
      category: eCat,
      tags: eTags
        .split(/[,，\s]+/)
        .map((t) => t.trim())
        .filter(Boolean),
      problemId: eProb === NO_PROBLEM_VALUE ? undefined : eProb,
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
      // ignore clipboard restrictions
    }
    setCopiedId(id)
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1400)
  }

  const tabItems = templatesEnabled
    ? [
        { value: 'notes' as const, label: '全部笔记', count: notes.length },
        { value: 'templates' as const, label: '代码模板', count: codeTemplates.length },
      ]
    : undefined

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
            tabItems && (
              <UnderlineTabBar
                aria-label="知识库视图"
                value={view}
                onValueChange={(next) => {
                  setView(next)
                  navigate(next === 'templates' ? '/templates' : '/notes', { replace: true })
                }}
                items={tabItems}
              />
            )
          }
        />

        {view === 'notes' && (
          <div className="space-y-5">
            {/* Compact Filter Row (clean dropdowns instead of 9 noisy pill buttons) */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <SearchInput value={query} onValueChange={setQuery} placeholder="搜索标题、正文或标签…" className="w-60" />
                <Select
                  aria-label="按分类筛选"
                  value={category}
                  onValueChange={setCategory}
                  items={FILTER_CATEGORIES.map((c) => ({ value: c, label: c === '全部' ? '全部分类' : c }))}
                />
                <Select
                  aria-label="按标签筛选"
                  value={tagFilter}
                  onValueChange={setTagFilter}
                  items={[
                    { value: 'all', label: '全部标签' },
                    ...allTags.map((t) => ({ value: t, label: t })),
                  ]}
                />
              </div>
              <span className="font-mono text-[12px] text-[var(--muted)] num">共 {filteredNotes.length} 篇</span>
            </div>

            <div className="grid min-h-[500px] grid-cols-1 gap-7 lg:grid-cols-[296px_minmax(0,1fr)]">
              {/* Left Note Index (accessible button rows) */}
              <div className="min-w-0 overflow-hidden lg:border-r lg:border-[var(--line)] lg:pr-4">
                {filteredNotes.length === 0 ? (
                  <EmptyState
                    title="没有匹配的笔记"
                    description="尝试调整分类、标签或搜索关键词。"
                    action={
                      hasFilter ? (
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            setCategory('全部')
                            setTagFilter('all')
                            setQuery('')
                          }}
                        >
                          清空筛选
                        </Button>
                      ) : undefined
                    }
                  />
                ) : (
                  <div className="space-y-0.5">
                    {filteredNotes.map((n) => {
                      const active = selected?.id === n.id
                      return (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setSelectedId(n.id)
                            setEditing(false)
                          }}
                          className={cn(
                            'w-full rounded-[var(--radius-md)] px-3 py-2.5 text-left transition-colors duration-[var(--m-in)] cursor-pointer',
                            active ? 'bg-[var(--surface-2)]' : 'hover:bg-[var(--surface-2)]/50',
                          )}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11.5px] text-[var(--muted)]">
                            <span>{n.category}</span>
                            <span className="text-[var(--faint)]">{n.updatedAt}</span>
                          </div>
                          <div className="mt-1 flex items-center justify-between gap-2">
                            <span className="truncate text-[13.5px] font-medium text-[var(--ink)]">{n.title}</span>
                            {n.starred && <Star className="h-3.5 w-3.5 shrink-0 fill-[var(--warn)] text-[var(--warn)]" />}
                          </div>
                          <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-[var(--muted)]">{n.body}</p>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Right Reader / Split Editor */}
              <div className="min-w-0">
                {!selected ? (
                  <EmptyState title="暂无选中笔记" description="在左侧选择一篇笔记，或点击右上角新建。" />
                ) : editing ? (
                  <div className="space-y-3.5">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="space-y-1">
                        <label htmlFor="note-edit-title" className="block text-[12px] text-[var(--muted)]">
                          标题
                        </label>
                        <Input
                          id="note-edit-title"
                          value={eTitle}
                          onChange={(e) => setETitle(e.target.value)}
                          placeholder="笔记标题"
                        />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="note-edit-cat" className="block text-[12px] text-[var(--muted)]">
                          分类
                        </label>
                        <Select
                          id="note-edit-cat"
                          aria-label="编辑笔记分类"
                          value={eCat}
                          onValueChange={(v) => setECat(v as NoteCategory)}
                          items={EDIT_CATEGORIES.map((c) => ({ value: c, label: c }))}
                          className="w-full"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="space-y-1">
                        <label htmlFor="note-edit-tags" className="block text-[12px] text-[var(--muted)]">
                          标签（逗号分隔）
                        </label>
                        <Input
                          id="note-edit-tags"
                          value={eTags}
                          onChange={(e) => setETags(e.target.value)}
                          placeholder="例如：双指针, 易错"
                        />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="note-edit-prob" className="block text-[12px] text-[var(--muted)]">
                          关联题目
                        </label>
                        <Select
                          id="note-edit-prob"
                          aria-label="关联题目"
                          value={eProb}
                          onValueChange={setEProb}
                          items={[
                            { value: NO_PROBLEM_VALUE, label: '不关联题目' },
                            ...problems.map((p) => ({ value: p.id, label: `#${p.id} ${p.title}` })),
                          ]}
                          className="w-full"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <Textarea
                        rows={12}
                        aria-label="笔记 Markdown 正文"
                        value={eBody}
                        onChange={(e) => setEBody(e.target.value)}
                        className="bg-[var(--bg)] font-mono text-[12.5px]"
                      />
                      <div className="max-h-[300px] overflow-y-auto rounded-[var(--radius-md)] bg-[var(--bg)] p-3.5">
                        <MarkdownView content={eBody} />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" onClick={() => setEditing(false)}>
                        取消
                      </Button>
                      <Button variant="primary" onClick={saveEdit}>
                        保存笔记
                      </Button>
                    </div>
                  </div>
                ) : (
                  <article className="space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-2 pb-1">
                      <div>
                        <div className="flex items-center gap-2 text-[12px] text-[var(--muted)]">
                          <Badge tone={selected.category === '错题' ? 'warn' : 'outline'}>{selected.category}</Badge>
                          <span className="text-[var(--faint)]">更新于 {selected.updatedAt}</span>
                        </div>
                        <h2 className="mt-2 text-[19px] font-semibold tracking-[-0.02em] text-[var(--ink)]">
                          {selected.title}
                        </h2>
                        {selected.tags.length > 0 && (
                          <p className="mt-1 text-[12px] text-[var(--muted)]">
                            {selected.tags.map((t) => `#${t}`).join('  ')}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={selected.starred ? '取消收藏笔记' : '收藏笔记'}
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
                          onClick={() => setPendingDelete(selected)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-[var(--muted)] hover:text-[var(--bad)]" />
                        </Button>
                      </div>
                    </div>

                    <MarkdownView content={selected.body} />

                    <div className="flex flex-wrap items-center gap-2 pt-3">
                      {(selected.category === '代码片段' ||
                        selected.category === '算法模板' ||
                        selected.category === '代码笔记') && (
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
                          打开关联题目 #{selected.problemId}
                        </Button>
                      )}
                    </div>
                  </article>
                )}
              </div>
            </div>
          </div>
        )}

        {view === 'templates' && templatesEnabled && (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {codeTemplates.map((tpl) => (
              <section key={tpl.id} className="space-y-2.5 rounded-[var(--radius-lg)] bg-[var(--bg)]/65 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-[14.5px] font-semibold tracking-[-0.015em] text-[var(--ink)]">{tpl.name}</h2>
                    <p className="mt-0.5 text-[12px] text-[var(--muted)]">{tpl.description}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button size="xs" variant="outline" onClick={() => void copyText(tpl.id, tpl.snippet)}>
                      {copiedId === tpl.id ? <Check className="h-3 w-3 text-[var(--ok)]" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedId === tpl.id ? '已复制' : '复制'}</span>
                    </Button>
                    <Button size="xs" variant="primary" onClick={() => insertToWorkspace(tpl.snippet)}>
                      插入编码台
                    </Button>
                  </div>
                </div>
                <pre className="m-0 overflow-x-auto rounded-[var(--radius-md)] bg-[var(--surface)] p-3 font-mono text-[12px] leading-relaxed text-[var(--ink-2)]">
                  {tpl.snippet}
                </pre>
              </section>
            ))}
          </div>
        )}

        {captureOpen && <QuickCapture open={captureOpen} onOpenChange={setCaptureOpen} initialMode="note" />}

        <ConfirmDialog
          open={Boolean(pendingDelete)}
          onOpenChange={(open) => !open && setPendingDelete(null)}
          title="删除笔记"
          description={`确定删除笔记「${pendingDelete?.title ?? ''}」？此操作无法撤销。`}
          onConfirm={() => {
            if (pendingDelete) deleteNote(pendingDelete.id)
            setPendingDelete(null)
          }}
        />
      </AppShell>
    </ModuleGuard>
  )
}
