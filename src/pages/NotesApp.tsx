import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Fuse from 'fuse.js'
import { Check, Code2, Copy, Pencil, Plus, RotateCcw, Star, Trash2 } from 'lucide-react'
import AppShell from '../components/AppShell'
import MarkdownView from '../components/MarkdownView'
import ModuleGuard from '../components/ModuleGuard'
import PageHeader from '../components/PageHeader'
import QuickCapture from '../components/QuickCapture'
import {
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Input,
  SearchInput,
  Select,
  Textarea,
  UnderlineTabBar,
} from '../components/ui'
import { isModuleEnabled } from '../core/config'
import { selectActiveProblem, useStoreShallow } from '../lib/store'
import { cn } from '../lib/utils'
import { useConfigStore } from '../stores/useConfigStore'
import type { CodeTemplate, NoteCategory, NoteEntry } from '../types/domain'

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
    templates,
    problems,
    activeProblem,
    activeFileId,
    selectProblem,
    toggleNoteStar,
    updateNote,
    deleteNote,
    updateFileContent,
    addTemplate,
    updateTemplate,
    deleteTemplate,
    resetDefaultTemplates,
  } = useStoreShallow((s) => ({
    notes: s.notes,
    templates: s.templates,
    problems: s.problems,
    activeProblem: selectActiveProblem(s),
    activeFileId: s.activeFileId,
    selectProblem: s.selectProblem,
    toggleNoteStar: s.toggleNoteStar,
    updateNote: s.updateNote,
    deleteNote: s.deleteNote,
    updateFileContent: s.updateFileContent,
    addTemplate: s.addTemplate,
    updateTemplate: s.updateTemplate,
    deleteTemplate: s.deleteTemplate,
    resetDefaultTemplates: s.resetDefaultTemplates,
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

  // F5: Custom Code Templates CRUD state
  const [tplDialogOpen, setTplDialogOpen] = useState(false)
  const [editingTpl, setEditingTpl] = useState<CodeTemplate | null>(null)
  const [tplName, setTplName] = useState('')
  const [tplDesc, setTplDesc] = useState('')
  const [tplSnippet, setTplSnippet] = useState('')
  const [pendingDeleteTpl, setPendingDeleteTpl] = useState<CodeTemplate | null>(null)
  const [confirmResetTpls, setConfirmResetTpls] = useState(false)
  const [selectedTplId, setSelectedTplId] = useState(templates[0]?.id ?? '')
  const [tplQuery, setTplQuery] = useState('')
  const [selectNewestTpl, setSelectNewestTpl] = useState(false)

  useEffect(() => {
    if (selectNewestTpl && templates.length > 0) {
      setSelectedTplId(templates[0].id)
      setSelectNewestTpl(false)
    }
  }, [selectNewestTpl, templates])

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

  const filteredTemplates = useMemo(() => {
    const q = tplQuery.trim().toLowerCase()
    if (!q) return templates
    return templates.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.snippet.toLowerCase().includes(q),
    )
  }, [templates, tplQuery])

  const selectedTpl = templates.find((t) => t.id === selectedTplId) ?? filteredTemplates[0] ?? templates[0]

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

  const openCreateTemplate = () => {
    setEditingTpl(null)
    setTplName('')
    setTplDesc('')
    setTplSnippet('')
    setTplDialogOpen(true)
  }

  const openEditTemplate = (tpl: CodeTemplate) => {
    setEditingTpl(tpl)
    setTplName(tpl.name)
    setTplDesc(tpl.description)
    setTplSnippet(tpl.snippet)
    setTplDialogOpen(true)
  }

  const saveTemplate = () => {
    if (!tplName.trim() || !tplSnippet.trim()) return
    if (editingTpl) {
      updateTemplate(editingTpl.id, {
        name: tplName,
        description: tplDesc,
        snippet: tplSnippet,
      })
    } else {
      addTemplate({
        name: tplName,
        description: tplDesc,
        snippet: tplSnippet,
      })
      setSelectNewestTpl(true)
    }
    setTplDialogOpen(false)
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
        { value: 'notes' as const, label: '笔记', count: notes.length },
        { value: 'templates' as const, label: '代码模板', count: templates.length },
      ]
    : undefined

  return (
    <ModuleGuard moduleId="notes">
      <AppShell>
        <PageHeader
          title="知识库"
          actions={
            view === 'templates' && templatesEnabled ? (
              <>
                <Button size="sm" variant="ghost" onClick={() => setConfirmResetTpls(true)}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>恢复内置模板</span>
                </Button>
                <Button size="sm" variant="primary" onClick={openCreateTemplate}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>新建模板</span>
                </Button>
              </>
            ) : (
              <Button size="sm" variant="primary" onClick={() => setCaptureOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                <span>新建笔记</span>
              </Button>
            )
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
            <div className="flex flex-wrap items-center justify-between gap-3">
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
              <span className="font-mono text-[length:var(--text-xs)] text-[var(--muted)] num">共 {filteredNotes.length} 篇</span>
            </div>

            <div className="grid min-h-[500px] grid-cols-1 gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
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
                            'flex w-full items-center justify-between gap-2 rounded-[var(--radius-md)] px-3 py-2 text-left transition-colors duration-[var(--m-in)] cursor-pointer',
                            active ? 'bg-[var(--surface-2)] font-medium text-[var(--ink)]' : 'text-[var(--ink-2)] hover:bg-[var(--surface-2)]/50 hover:text-[var(--ink)]',
                          )}
                        >
                          <span className="truncate text-[length:var(--text-sm)]">{n.title}</span>
                          {n.starred && <Star className="h-3.5 w-3.5 shrink-0 fill-[var(--warn)] text-[var(--warn)]" />}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="min-w-0">
                {!selected ? (
                  <EmptyState title="暂无选中笔记" description="在左侧选择一篇笔记，或点击右上角新建。" />
                ) : editing ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <label htmlFor="note-edit-title" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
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
                        <label htmlFor="note-edit-cat" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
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

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <label htmlFor="note-edit-tags" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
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
                        <label htmlFor="note-edit-prob" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                          关联题目
                        </label>
                        <Select
                          id="note-edit-prob"
                          aria-label="关联题目"
                          value={eProb}
                          onValueChange={setEProb}
                          items={[
                            { value: NO_PROBLEM_VALUE, label: '不关联题目' },
                            ...problems.map((p) => ({ value: p.id, label: `${p.id} ${p.title}` })),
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
                        className="bg-[var(--bg)] font-mono text-[length:var(--text-xs)]"
                      />
                      <div className="max-h-[300px] overflow-y-auto rounded-[var(--radius-md)] bg-[var(--bg)] p-4">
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
                        <div className="flex items-center gap-2 text-[length:var(--text-xs)] text-[var(--muted)]">
                          <Badge tone={selected.category === '错题' ? 'warn' : 'outline'}>{selected.category}</Badge>
                          <span className="text-[var(--faint)]">更新于 {selected.updatedAt}</span>
                        </div>
                        <h2 className="mt-2 text-[length:var(--text-lg)] font-semibold leading-7 tracking-[-0.02em] text-[var(--ink)]">
                          {selected.title}
                        </h2>
                        {selected.tags.length > 0 && (
                          <p className="mt-1 text-[length:var(--text-xs)] text-[var(--muted)]">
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
                          打开关联题目 {selected.problemId}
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
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SearchInput
                value={tplQuery}
                onValueChange={setTplQuery}
                placeholder="搜索模板名称、说明或代码…"
                className="w-60"
              />
              <span className="font-mono text-[length:var(--text-xs)] text-[var(--muted)] num">
                共 {filteredTemplates.length} 份
              </span>
            </div>

            {templates.length === 0 ? (
              <EmptyState
                title="暂无代码模板"
                description="点击右上角「新建模板」添加自己的常用算法骨架，或恢复内置模板。"
                action={
                  <Button size="sm" variant="outline" onClick={openCreateTemplate}>
                    新建模板
                  </Button>
                }
              />
            ) : (
              <div className="grid min-h-[500px] grid-cols-1 gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
                <div className="min-w-0 overflow-hidden lg:border-r lg:border-[var(--line)] lg:pr-4">
                  {filteredTemplates.length === 0 ? (
                    <EmptyState
                      title="没有匹配的模板"
                      description="尝试调整搜索关键词。"
                      action={
                        tplQuery ? (
                          <Button size="xs" variant="outline" onClick={() => setTplQuery('')}>
                            清空搜索
                          </Button>
                        ) : undefined
                      }
                    />
                  ) : (
                    <div className="space-y-0.5">
                      {filteredTemplates.map((tpl) => {
                        const active = selectedTpl?.id === tpl.id
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => setSelectedTplId(tpl.id)}
                            className={cn(
                              'flex w-full items-center justify-between gap-2 rounded-[var(--radius-md)] px-3 py-2 text-left transition-colors duration-[var(--m-in)] cursor-pointer',
                              active
                                ? 'bg-[var(--surface-2)] font-medium text-[var(--ink)]'
                                : 'text-[var(--ink-2)] hover:bg-[var(--surface-2)]/50 hover:text-[var(--ink)]',
                            )}
                          >
                            <span className="truncate text-[length:var(--text-sm)]">{tpl.name}</span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>

                <div className="min-w-0">
                  {!selectedTpl ? (
                    <EmptyState title="暂无选中模板" description="在左侧选择一个代码模板，或点击右上角新建。" />
                  ) : (
                    <article className="space-y-5">
                      <div className="flex flex-wrap items-start justify-between gap-3 pb-1">
                        <div className="min-w-0">
                          <h2 className="text-[length:var(--text-lg)] font-semibold leading-7 tracking-[-0.02em] text-[var(--ink)]">
                            {selectedTpl.name}
                          </h2>
                          {selectedTpl.description && (
                            <p className="mt-1 text-[length:var(--text-sm)] text-[var(--muted)]">{selectedTpl.description}</p>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <Button size="icon-sm" variant="ghost" aria-label={`编辑模板 ${selectedTpl.name}`} onClick={() => openEditTemplate(selectedTpl)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label={`删除模板 ${selectedTpl.name}`}
                            onClick={() => setPendingDeleteTpl(selectedTpl)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-[var(--muted)] hover:text-[var(--bad)]" />
                          </Button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button size="sm" variant="primary" onClick={() => insertToWorkspace(selectedTpl.snippet)}>
                          <Code2 className="h-3.5 w-3.5" />
                          <span>插入编码台</span>
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => void copyText(selectedTpl.id, selectedTpl.snippet)}>
                          {copiedId === selectedTpl.id ? <Check className="h-3.5 w-3.5 text-[var(--ok)]" /> : <Copy className="h-3.5 w-3.5" />}
                          <span>{copiedId === selectedTpl.id ? '已复制' : '复制代码'}</span>
                        </Button>
                      </div>

                      <pre className="m-0 overflow-x-auto rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg)] p-4 font-mono text-[length:var(--text-xs)] leading-6 text-[var(--ink)]">
                        {selectedTpl.snippet}
                      </pre>
                    </article>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {captureOpen && <QuickCapture open={captureOpen} onOpenChange={setCaptureOpen} initialMode="note" />}

        {/* F5: Create / Edit Template Dialog */}
        <Dialog open={tplDialogOpen} onOpenChange={setTplDialogOpen}>
          <DialogContent size="md">
            <DialogHeader>
              <DialogTitle>{editingTpl ? '编辑代码模板' : '新建代码模板'}</DialogTitle>
              <DialogDescription>保存后会同步到编码台左侧「插入常用模板」面板。</DialogDescription>
            </DialogHeader>
            <DialogBody className="space-y-3">
              <div className="space-y-1">
                <label htmlFor="tpl-name" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                  模板名称
                </label>
                <Input
                  id="tpl-name"
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="例如：线段树 · 区间求和"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="tpl-desc" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                  简要说明
                </label>
                <Input
                  id="tpl-desc"
                  value={tplDesc}
                  onChange={(e) => setTplDesc(e.target.value)}
                  placeholder="适用场景与复杂度备注"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="tpl-snippet" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                  代码片段
                </label>
                <Textarea
                  id="tpl-snippet"
                  rows={8}
                  value={tplSnippet}
                  onChange={(e) => setTplSnippet(e.target.value)}
                  placeholder="粘贴 C/C++ 算法模板代码…"
                  className="font-mono text-[length:var(--text-xs)]"
                />
              </div>
            </DialogBody>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setTplDialogOpen(false)}>
                取消
              </Button>
              <Button variant="primary" disabled={!tplName.trim() || !tplSnippet.trim()} onClick={saveTemplate}>
                保存模板
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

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

        <ConfirmDialog
          open={Boolean(pendingDeleteTpl)}
          onOpenChange={(open) => !open && setPendingDeleteTpl(null)}
          title="删除代码模板"
          description={`确定删除模板「${pendingDeleteTpl?.name ?? ''}」？删除后无法撤销。`}
          onConfirm={() => {
            if (pendingDeleteTpl) deleteTemplate(pendingDeleteTpl.id)
            setPendingDeleteTpl(null)
          }}
        />

        <ConfirmDialog
          open={confirmResetTpls}
          onOpenChange={setConfirmResetTpls}
          title="恢复内置模板"
          description="将使用内置的 4 份算法模板覆盖当前自定义模板列表，确定继续吗？"
          confirmLabel="恢复内置"
          onConfirm={resetDefaultTemplates}
        />
      </AppShell>
    </ModuleGuard>
  )
}
