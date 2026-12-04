import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button, Input, Modal, SegmentedControl, Select } from 'glisse'
import AppShell from '../components/AppShell'
import { useStore } from '../lib/store'
import type { Difficulty, ProblemStatus } from '../lib/data'
import { CanvasIcon, CheckIcon, CloseIcon, NoteIcon, PlayIcon, PlusIcon, SearchIcon, StarIcon, TrashIcon } from '../components/Icons'
import './problems.css'

const statusFilters = ['全部', '待做', '进行中', '已完成', '需复习'] as const
type ImportMode = 'manual' | 'markdown' | 'file' | 'batch'

const diffTone: Record<Difficulty, string> = {
  简单: 'ok',
  中等: 'warn',
  困难: 'bad',
}

function parseMarkdownProblem(md: string) {
  const lines = md.split('\n').map((l) => l.trim())
  const h1 = lines.find((l) => l.startsWith('#'))?.replace(/^#+\s*/, '') ?? ''
  const inLine = lines.find((l) => /输入[:：]/.test(l))?.replace(/^.*?输入[:：]\s*/, '') ?? ''
  const outLine = lines.find((l) => /输出[:：]/.test(l))?.replace(/^.*?输出[:：]\s*/, '') ?? ''
  const body = lines.filter((l) => l && !l.startsWith('#')).join('\n')
  return { title: h1 || lines[0] || 'Markdown 导入题', statement: body || md, sampleIn: inLine, sampleOut: outLine }
}

export default function ProblemsApp() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const {
    problems,
    notes,
    collections,
    activeProblemId,
    selectProblem,
    setActiveBoard,
    setShowCanvas,
    addProblem,
    updateProblem,
    deleteProblem,
    toggleProblemStar,
    updateProblemStatus,
    addSolution,
    addCollection,
  } = useStore()

  const [collectionFilter, setCollectionFilter] = useState<string>('全部')
  const [statusFilter, setStatusFilter] = useState<string>('全部')
  const [diffFilter, setDiffFilter] = useState<string>('all')
  const [tagFilter, setTagFilter] = useState<string>('all')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState(activeProblemId)
  const [solutionIdx, setSolutionIdx] = useState(0)
  const [mobileDetail, setMobileDetail] = useState(false)

  // Collection add
  const [newColOpen, setNewColOpen] = useState(false)
  const [newColName, setNewColName] = useState('')

  // Inline edit state
  const [editing, setEditing] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editSource, setEditSource] = useState('')
  const [editStmt, setEditStmt] = useState('')
  const [editIo, setEditIo] = useState('')
  const [editIdea, setEditIdea] = useState('')

  // Add solution inline
  const [addingSol, setAddingSol] = useState(false)
  const [solTitle, setSolTitle] = useState('')
  const [solTime, setSolTime] = useState('O(n)')
  const [solSpace, setSolSpace] = useState('O(n)')
  const [solCode, setSolCode] = useState('')

  // Multi-source Import Modal
  const [importOpen, setImportOpen] = useState(false)
  const [importMode, setImportMode] = useState<ImportMode>('manual')
  const [impTitle, setImpTitle] = useState('')
  const [impSource, setImpSource] = useState('自定义')
  const [impDiff, setImpDiff] = useState<Difficulty>('中等')
  const [impTags, setImpTags] = useState('数组, 哈希表')
  const [impStmt, setImpStmt] = useState('')
  const [impIn, setImpIn] = useState('')
  const [impOut, setImpOut] = useState('')
  const [impMd, setImpMd] = useState('# 合并区间\n给定若干区间，请合并所有重叠区间。\n输入：[[1,3],[2,6]]\n输出：[[1,6]]')
  const [impUrl, setImpUrl] = useState('')
  const [impBatch, setImpBatch] = useState('')
  const [impFileName, setImpFileName] = useState('')
  const [impError, setImpError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (searchParams.get('import') === '1') {
      setImportOpen(true)
      setSearchParams({}, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const allTags = useMemo(() => {
    const set = new Set<string>()
    problems.forEach((p) => {
      p.tags.forEach((t) => set.add(t))
      p.dataStructures.forEach((d) => set.add(d))
    })
    return Array.from(set)
  }, [problems])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return problems.filter((p) => {
      if (collectionFilter === '收藏夹' && !p.starred && !p.collections.includes('收藏夹')) return false
      if (collectionFilter !== '全部' && collectionFilter !== '收藏夹' && !p.collections.includes(collectionFilter)) return false
      if (statusFilter !== '全部' && p.status !== statusFilter) return false
      if (diffFilter !== 'all' && p.difficulty !== diffFilter) return false
      if (tagFilter !== 'all' && !p.tags.includes(tagFilter) && !p.dataStructures.includes(tagFilter)) return false
      if (
        q &&
        !p.title.toLowerCase().includes(q) &&
        !p.id.includes(q) &&
        !p.source.toLowerCase().includes(q) &&
        !p.tags.some((t) => t.toLowerCase().includes(q))
      ) {
        return false
      }
      return true
    })
  }, [problems, collectionFilter, statusFilter, diffFilter, tagFilter, query])

  const selected = problems.find((p) => p.id === selectedId) ?? filtered[0] ?? problems[0]
  const linkedNotes = useMemo(() => notes.filter((n) => n.problemId === selected.id), [notes, selected.id])

  const beginEdit = () => {
    setEditTitle(selected.title)
    setEditSource(selected.source)
    setEditStmt(selected.statement)
    setEditIo(selected.ioSpec)
    setEditIdea(selected.ideaNote)
    setEditing(true)
  }

  const saveEdit = () => {
    updateProblem(selected.id, {
      title: editTitle.trim() || selected.title,
      source: editSource.trim() || selected.source,
      statement: editStmt.trim() || selected.statement,
      ioSpec: editIo.trim() || selected.ioSpec,
      ideaNote: editIdea.trim(),
    })
    setEditing(false)
  }

  const handleSaveSolution = () => {
    if (!solCode.trim()) return
    addSolution(selected.id, solTitle || '自定义解法', solTime, solSpace, solCode)
    setSolutionIdx(selected.solutions.length)
    setAddingSol(false)
    setSolTitle('')
    setSolCode('')
  }

  const openInWorkspace = (id: string, boardId?: string) => {
    selectProblem(id)
    if (boardId) {
      setActiveBoard(id, boardId)
      setShowCanvas(true)
    }
    navigate('/workspace')
  }

  const handleLocalFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImpFileName(file.name)
    try {
      const lower = file.name.toLowerCase()
      if (lower.endsWith('.json')) {
        const parsed = JSON.parse(await file.text()) as { title?: string; statement?: string; tags?: string[] }
        setImpTitle(parsed.title ?? file.name.replace(/\.json$/i, ''))
        setImpStmt(parsed.statement ?? '')
        if (parsed.tags?.length) setImpTags(parsed.tags.join(', '))
      } else if (lower.endsWith('.pdf')) {
        const buf = await file.arrayBuffer()
        const raw = new TextDecoder('utf-8', { fatal: false }).decode(buf.slice(0, 64000))
        const printable = raw.replace(/[^\x20-\x7E\u4e00-\u9fff\n]/g, ' ').replace(/\s+/g, ' ').slice(0, 260)
        setImpTitle(file.name.replace(/\.pdf$/i, ''))
        setImpSource('PDF 导入')
        setImpStmt(printable.trim() || `来自 PDF 文档：${file.name}`)
      } else {
        const text = await file.text()
        const parsed = parseMarkdownProblem(text)
        setImpTitle(parsed.title || file.name.replace(/\.(md|txt)$/i, ''))
        setImpStmt(parsed.statement)
        setImpIn(parsed.sampleIn)
        setImpOut(parsed.sampleOut)
        setImpSource('本地文件')
      }
      setImpError('')
    } catch {
      setImpError('文件读取失败，请确认格式正确')
    }
    e.target.value = ''
  }

  const handleImport = () => {
    const tags = impTags
      .split(/[,，\s]+/)
      .map((t) => t.trim())
      .filter(Boolean)

    if (importMode === 'markdown') {
      const parsed = parseMarkdownProblem(impMd)
      const created = addProblem({
        title: parsed.title,
        difficulty: impDiff,
        tags,
        source: 'Markdown 导入',
        statement: parsed.statement,
        sampleInput: parsed.sampleIn,
        sampleOutput: parsed.sampleOut,
      })
      setSelectedId(created.id)
      setImportOpen(false)
      navigate('/workspace')
      return
    }

    if (importMode === 'batch') {
      const batchLines = impBatch
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
      if (!batchLines.length && !impUrl.trim()) {
        setImpError('请输入网页 URL 或至少一行题目标题')
        return
      }
      if (impUrl.trim()) {
        const slugTitle = impUrl.split('/').filter(Boolean).pop()?.replace(/-/g, ' ') || 'URL 导入题目'
        const created = addProblem({
          title: impTitle.trim() || slugTitle,
          difficulty: impDiff,
          tags,
          source: impUrl.trim(),
          statement: `从网页地址导入：${impUrl.trim()}`,
          sampleInput: impIn,
          sampleOutput: impOut,
        })
        setSelectedId(created.id)
      }
      let lastId = selectedId
      batchLines.forEach((line) => {
        const created = addProblem({
          title: line,
          difficulty: impDiff,
          tags,
          source: '批量导入',
          statement: `批量创建的算法练习题：${line}`,
          sampleInput: '',
          sampleOutput: '',
        })
        lastId = created.id
      })
      setSelectedId(lastId)
      setImportOpen(false)
      setImpBatch('')
      setImpUrl('')
      setImpError('')
      return
    }

    if (!impTitle.trim()) {
      setImpError('请输入题目名称')
      return
    }
    const created = addProblem({
      title: impTitle,
      difficulty: impDiff,
      tags,
      source: impSource.trim() || '自定义',
      statement: impStmt,
      sampleInput: impIn,
      sampleOutput: impOut,
    })
    setSelectedId(created.id)
    setImportOpen(false)
    setImpTitle('')
    setImpStmt('')
    setImpIn('')
    setImpOut('')
    setImpFileName('')
    setImpError('')
    navigate('/workspace')
  }

  return (
    <AppShell
      flush
      tools={
        <Button size="sm" icon={<PlusIcon size={13} />} onClick={() => setImportOpen(true)}>
          导入题目
        </Button>
      }
    >
      <div className={`pb-grid${mobileDetail ? ' is-detail' : ''}`}>
        <section className="pb-list panel" aria-label="题目列表">
          <div className="pb-toolbar">
            <label className="pb-search">
              <SearchIcon size={13} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索题号、名称、来源或标签"
                aria-label="搜索题目"
              />
              {query && (
                <button type="button" aria-label="清除搜索" onClick={() => setQuery('')}>
                  <CloseIcon size={12} />
                </button>
              )}
            </label>

            <Select
              aria-label="按难度筛选"
              size="sm"
              value={diffFilter}
              onValueChange={setDiffFilter}
              items={[
                { value: 'all', label: '难度' },
                { value: '简单', label: '简单' },
                { value: '中等', label: '中等' },
                { value: '困难', label: '困难' },
              ]}
            />

            <Select
              aria-label="按知识点或数据结构筛选"
              size="sm"
              value={tagFilter}
              onValueChange={setTagFilter}
              items={[{ value: 'all', label: '知识点' }, ...allTags.map((t) => ({ value: t, label: t }))]}
            />
          </div>

          <div className="pb-collections" role="group" aria-label="题单筛选">
            <button
              type="button"
              className={`pb-col-chip${collectionFilter === '全部' ? ' is-active' : ''}`}
              onClick={() => setCollectionFilter('全部')}
            >
              全部题单
            </button>
            {collections.map((c) => (
              <button
                key={c}
                type="button"
                className={`pb-col-chip${collectionFilter === c ? ' is-active' : ''}`}
                onClick={() => setCollectionFilter(c)}
              >
                {c}
              </button>
            ))}
            {newColOpen ? (
              <form
                className="pb-col-form"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (newColName.trim()) {
                    addCollection(newColName.trim())
                    setCollectionFilter(newColName.trim())
                    setNewColName('')
                  }
                  setNewColOpen(false)
                }}
              >
                <input
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  placeholder="题单名"
                  aria-label="新建题单名称"
                  autoFocus
                />
              </form>
            ) : (
              <button
                type="button"
                className="pb-col-add"
                aria-label="新建自定义题单"
                onClick={() => setNewColOpen(true)}
              >
                <PlusIcon size={12} />
              </button>
            )}
          </div>

          <div className="pb-filters" role="group" aria-label="状态筛选">
            {statusFilters.map((st) => (
              <button
                key={st}
                type="button"
                className={`pb-filter${statusFilter === st ? ' is-active' : ''}`}
                onClick={() => setStatusFilter(st)}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="pb-rows">
            {filtered.map((p) => (
              <div
                key={p.id}
                className={`pb-row${selected.id === p.id ? ' is-active' : ''}`}
              >
                <button
                  type="button"
                  className="pb-star"
                  aria-label={p.starred ? `取消收藏 ${p.title}` : `收藏 ${p.title}`}
                  onClick={() => toggleProblemStar(p.id)}
                >
                  <StarIcon size={13} filled={p.starred} />
                </button>
                <button
                  type="button"
                  className="pb-row-btn"
                  onClick={() => {
                    setSelectedId(p.id)
                    setSolutionIdx(0)
                    setEditing(false)
                    setMobileDetail(true)
                  }}
                >
                  <span className="pb-id mono">{p.id}</span>
                  <span className="pb-main">
                    <b>{p.title}</b>
                    <span className="muted truncate">
                      {p.source} · {p.tags.join(' · ')} · 练 {p.attempts} 次
                    </span>
                  </span>
                  <span className={`dot-status ${diffTone[p.difficulty]}`}>{p.difficulty}</span>
                  <span className="chip">{p.status}</span>
                </button>
              </div>
            ))}

            {filtered.length === 0 && (
              <div className="empty-box">
                <b>没有匹配的题目</b>
                <p>清除筛选条件，或直接导入一道新题。</p>
                <div className="pb-empty-actions">
                  <Button
                    size="sm"
                    onClick={() => {
                      setCollectionFilter('全部')
                      setStatusFilter('全部')
                      setDiffFilter('all')
                      setTagFilter('all')
                      setQuery('')
                    }}
                  >
                    清除筛选
                  </Button>
                  <Button size="sm" onClick={() => setImportOpen(true)}>
                    导入题目
                  </Button>
                </div>
              </div>
            )}
          </div>
        </section>

        <aside className="pb-detail panel" aria-label="题目详情">
          <div className="pb-detail-head">
            <div className="pb-detail-top">
              <button type="button" className="pb-back" onClick={() => setMobileDetail(false)}>
                返回列表
              </button>
              <span className="mono muted">#{selected.id}</span>
              <span className="chip chip-outline">{selected.source}</span>
              <span className={`dot-status ${diffTone[selected.difficulty]}`}>{selected.difficulty}</span>
              <div className="pb-detail-ops">
                <button
                  type="button"
                  className="pb-icon-btn"
                  aria-label={selected.starred ? '取消收藏此题' : '收藏此题'}
                  onClick={() => toggleProblemStar(selected.id)}
                >
                  <StarIcon size={14} filled={selected.starred} />
                </button>
                <button
                  type="button"
                  className="pb-icon-btn"
                  onClick={() => (editing ? saveEdit() : beginEdit())}
                >
                  {editing ? <CheckIcon size={13} /> : '编辑'}
                </button>
                {problems.length > 1 && (
                  <button
                    type="button"
                    className="pb-icon-btn is-del"
                    aria-label="删除当前题目"
                    onClick={() => {
                      deleteProblem(selected.id)
                      setMobileDetail(false)
                    }}
                  >
                    <TrashIcon size={13} />
                  </button>
                )}
                <Select
                  aria-label="修改题目状态"
                  size="sm"
                  value={selected.status}
                  onValueChange={(v) => updateProblemStatus(selected.id, v as ProblemStatus)}
                  items={[
                    { value: '待做', label: '待做' },
                    { value: '进行中', label: '进行中' },
                    { value: '已完成', label: '已完成' },
                    { value: '需复习', label: '需复习' },
                  ]}
                />
              </div>
            </div>

            {editing ? (
              <div className="pb-edit-stack">
                <Input aria-label="题目标题" size="sm" value={editTitle} onValueChange={setEditTitle} />
                <Input aria-label="题目来源" size="sm" value={editSource} onValueChange={setEditSource} />
              </div>
            ) : (
              <h1>{selected.title}</h1>
            )}

            <div className="pb-tags">
              {selected.tags.map((t) => (
                <span className="chip" key={t}>
                  {t}
                </span>
              ))}
              <span className="chip chip-outline num">
                练习 {selected.attempts} 次{selected.completedAt ? ` · 完成 ${selected.completedAt}` : ''}
              </span>
            </div>
          </div>

          <div className="pb-detail-body">
            <section>
              <h2>题目描述与输入输出</h2>
              {editing ? (
                <div className="pb-edit-stack">
                  <textarea
                    className="pb-import-area"
                    aria-label="编辑题目描述"
                    rows={3}
                    value={editStmt}
                    onChange={(e) => setEditStmt(e.target.value)}
                  />
                  <Input aria-label="编辑输入输出说明" size="sm" value={editIo} onValueChange={setEditIo} />
                  <Input aria-label="编辑思路与复杂度笔记" size="sm" value={editIdea} onValueChange={setEditIdea} placeholder="解题思路笔记" />
                </div>
              ) : (
                <>
                  <p>{selected.statement}</p>
                  <p className="muted">输入输出：{selected.ioSpec}</p>
                  <p className="muted">{selected.constraintNote}</p>
                </>
              )}
            </section>

            {selected.ideaNote && !editing && (
              <section>
                <h2>解题思路与复杂度</h2>
                <p>{selected.ideaNote}</p>
                <div className="pb-sol-meta muted">
                  <span>时间 {selected.timeComplexity}</span>
                  <span>空间 {selected.spaceComplexity}</span>
                </div>
              </section>
            )}

            <section>
              <h2>示例</h2>
              {selected.samples.map((s, idx) => (
                <div className="pb-sample" key={idx}>
                  <div>
                    <span>输入</span>
                    <code>{s.input}</code>
                  </div>
                  <div>
                    <span>输出</span>
                    <code>{s.output}</code>
                  </div>
                  {s.note && (
                    <div>
                      <span>说明</span>
                      <span className="muted">{s.note}</span>
                    </div>
                  )}
                </div>
              ))}
            </section>

            <section>
              <h2>数据范围与限制</h2>
              <ul className="pb-ranges">
                {selected.ranges.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </section>

            <section>
              <div className="pb-sol-head">
                <h2>多解法管理</h2>
                <button type="button" className="pb-text-action" onClick={() => setAddingSol((v) => !v)}>
                  {addingSol ? '取消' : '+ 添加解法'}
                </button>
              </div>

              {addingSol && (
                <div className="pb-sol-form">
                  <div className="pb-import-row">
                    <Input aria-label="解法名称" size="sm" placeholder="如：单调栈 O(n)" value={solTitle} onValueChange={setSolTitle} />
                    <Input aria-label="时间复杂度" size="sm" placeholder="O(n)" value={solTime} onValueChange={setSolTime} />
                  </div>
                  <Input aria-label="空间复杂度" size="sm" placeholder="空间 O(n)" value={solSpace} onValueChange={setSolSpace} />
                  <textarea
                    className="pb-import-area mono"
                    aria-label="解法代码"
                    rows={4}
                    placeholder="粘贴新解法 C++ 代码"
                    value={solCode}
                    onChange={(e) => setSolCode(e.target.value)}
                  />
                  <Button size="sm" onClick={handleSaveSolution}>
                    保存解法
                  </Button>
                </div>
              )}

              {selected.solutions.length > 0 && (
                <>
                  {selected.solutions.length > 1 && (
                    <SegmentedControl
                      aria-label="切换解法"
                      size="sm"
                      value={String(solutionIdx)}
                      onValueChange={(v) => setSolutionIdx(Number(v))}
                      items={selected.solutions.map((s, idx) => ({ value: String(idx), label: s.title }))}
                    />
                  )}
                  {(() => {
                    const sol = selected.solutions[solutionIdx] ?? selected.solutions[0]
                    return (
                      <>
                        <div className="pb-sol-meta muted">
                          <span>时间 {sol.time}</span>
                          <span>空间 {sol.space}</span>
                          <span>更新于 {sol.updatedAt}</span>
                        </div>
                        <pre className="pb-code">
                          <code>{sol.code}</code>
                        </pre>
                        {sol.versions.length > 0 && (
                          <div className="pb-sol-vers">
                            {sol.versions.map((v, i) => (
                              <div key={i} className="pb-sol-ver">
                                <span className="faint num">{v.savedAt}</span>
                                <span>{v.note}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )
                  })()}
                </>
              )}
            </section>

            <section>
              <h2>关联画板与笔记</h2>
              <div className="pb-links">
                {selected.boards.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className="pb-link-pill"
                    onClick={() => openInWorkspace(selected.id, b.id)}
                  >
                    <CanvasIcon size={12} />
                    <span>画板 · {b.name}</span>
                  </button>
                ))}
                {linkedNotes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    className="pb-link-pill"
                    onClick={() => navigate('/notes')}
                  >
                    <NoteIcon size={12} />
                    <span>{n.title}</span>
                  </button>
                ))}
              </div>
            </section>
          </div>

          <div className="pb-detail-foot">
            <Button
              variant="filled"
              size="md"
              icon={<PlayIcon size={13} />}
              onClick={() => openInWorkspace(selected.id)}
              style={{ width: '100%' }}
            >
              在编码台打开
            </Button>
          </div>
        </aside>
      </div>

      <Modal
        open={importOpen}
        onOpenChange={setImportOpen}
        title="多渠道导入题目"
        size="sm"
        footer={
          <>
            <Button onClick={() => setImportOpen(false)}>取消</Button>
            <Button variant="filled" onClick={handleImport}>
              {importMode === 'batch' ? '执行导入' : '导入并打开'}
            </Button>
          </>
        }
      >
        <div className="pb-import">
          <SegmentedControl
            aria-label="导入方式"
            items={[
              { value: 'manual', label: '手动/文本' },
              { value: 'markdown', label: 'Markdown' },
              { value: 'file', label: '本地/PDF' },
              { value: 'batch', label: 'URL/批量' },
            ]}
            value={importMode}
            onValueChange={(v) => {
              setImportMode(v as ImportMode)
              setImpError('')
            }}
          />

          {importMode === 'manual' && (
            <>
              <div className="pb-import-row">
                <Input
                  aria-label="题目名称"
                  placeholder="例如：合并区间"
                  value={impTitle}
                  onValueChange={(v) => {
                    setImpTitle(v)
                    if (impError) setImpError('')
                  }}
                  autoFocus
                />
                <Input aria-label="来源" placeholder="LeetCode / 自建" value={impSource} onValueChange={setImpSource} />
              </div>
              <div className="pb-import-row">
                <Select
                  aria-label="难度"
                  value={impDiff}
                  onValueChange={(v) => setImpDiff(v as Difficulty)}
                  items={[
                    { value: '简单', label: '简单' },
                    { value: '中等', label: '中等' },
                    { value: '困难', label: '困难' },
                  ]}
                />
                <Input aria-label="标签" placeholder="数组, 排序" value={impTags} onValueChange={setImpTags} />
              </div>
              <textarea
                className="pb-import-area"
                aria-label="题目描述"
                placeholder="粘贴纯文本题面或核心条件"
                value={impStmt}
                onChange={(e) => setImpStmt(e.target.value)}
                rows={4}
              />
              <div className="pb-import-row">
                <Input aria-label="样例输入" placeholder="样例输入" value={impIn} onValueChange={setImpIn} />
                <Input aria-label="样例输出" placeholder="样例输出" value={impOut} onValueChange={setImpOut} />
              </div>
            </>
          )}

          {importMode === 'markdown' && (
            <textarea
              className="pb-import-area mono"
              aria-label="Markdown 题面"
              value={impMd}
              onChange={(e) => setImpMd(e.target.value)}
              rows={8}
            />
          )}

          {importMode === 'file' && (
            <div className="pb-file-box">
              <Button size="sm" onClick={() => fileRef.current?.click()}>
                选择本地文件 (.md / .txt / .json / .pdf)
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept=".md,.txt,.json,.pdf"
                aria-label="选择本地题目文件"
                hidden
                onChange={handleLocalFile}
              />
              {impFileName && <p className="muted">已解析：{impFileName}</p>}
              {impTitle && (
                <Input aria-label="识别题目标题" size="sm" value={impTitle} onValueChange={setImpTitle} />
              )}
              <textarea
                className="pb-import-area"
                aria-label="文件提取描述"
                rows={4}
                placeholder="选择文件后将自动填充题目正文"
                value={impStmt}
                onChange={(e) => setImpStmt(e.target.value)}
              />
            </div>
          )}

          {importMode === 'batch' && (
            <>
              <Input
                aria-label="网页 URL"
                placeholder="https://leetcode.cn/problems/merge-intervals/"
                value={impUrl}
                onValueChange={setImpUrl}
              />
              <textarea
                className="pb-import-area"
                aria-label="批量题目名称（每行一题）"
                placeholder="每行输入一个题目标题进行批量导入"
                value={impBatch}
                onChange={(e) => setImpBatch(e.target.value)}
                rows={5}
              />
            </>
          )}

          {impError && (
            <p className="pb-imp-err" role="alert">
              {impError}
            </p>
          )}
        </div>
      </Modal>
    </AppShell>
  )
}
