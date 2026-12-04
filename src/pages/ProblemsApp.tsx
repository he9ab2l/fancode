import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Input, Modal, SegmentedControl, Select } from 'glisse'
import AppShell from '../components/AppShell'
import { useStore } from '../lib/store'
import type { Difficulty, ProblemStatus } from '../lib/data'
import { CloseIcon, PlayIcon, PlusIcon, SearchIcon } from '../components/Icons'
import './problems.css'

const statusFilters = ['全部', '待做', '进行中', '已完成', '需复习'] as const

const diffTone: Record<Difficulty, string> = {
  简单: 'ok',
  中等: 'warn',
  困难: 'bad',
}

export default function ProblemsApp() {
  const navigate = useNavigate()
  const { problems, activeProblemId, selectProblem, addProblem, updateProblemStatus } = useStore()

  const [statusFilter, setStatusFilter] = useState<string>('全部')
  const [diffFilter, setDiffFilter] = useState<string>('all')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState(activeProblemId)
  const [solutionIdx, setSolutionIdx] = useState(0)
  const [mobileDetail, setMobileDetail] = useState(false)

  const [importOpen, setImportOpen] = useState(false)
  const [impTitle, setImpTitle] = useState('')
  const [impDiff, setImpDiff] = useState<Difficulty>('中等')
  const [impTags, setImpTags] = useState('数组, 哈希表')
  const [impStmt, setImpStmt] = useState('')
  const [impIn, setImpIn] = useState('')
  const [impOut, setImpOut] = useState('')
  const [impError, setImpError] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return problems.filter((p) => {
      if (statusFilter !== '全部' && p.status !== statusFilter) return false
      if (diffFilter !== 'all' && p.difficulty !== diffFilter) return false
      if (q && !p.title.toLowerCase().includes(q) && !p.id.includes(q) && !p.tags.some((t) => t.includes(q))) {
        return false
      }
      return true
    })
  }, [problems, statusFilter, diffFilter, query])

  const selected = problems.find((p) => p.id === selectedId) ?? problems[0]

  const openInWorkspace = (id: string) => {
    selectProblem(id)
    navigate('/workspace')
  }

  const handleImport = () => {
    if (!impTitle.trim()) {
      setImpError('请输入题目名称')
      return
    }
    const created = addProblem({
      title: impTitle,
      difficulty: impDiff,
      tags: impTags
        .split(/[,，\s]+/)
        .map((t) => t.trim())
        .filter(Boolean),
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
                placeholder="搜索题号、名称或标签"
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
                { value: 'all', label: '全部难度' },
                { value: '简单', label: '简单' },
                { value: '中等', label: '中等' },
                { value: '困难', label: '困难' },
              ]}
            />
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
              <button
                key={p.id}
                type="button"
                className={`pb-row${selected.id === p.id ? ' is-active' : ''}`}
                onClick={() => {
                  setSelectedId(p.id)
                  setSolutionIdx(0)
                  setMobileDetail(true)
                }}
              >
                <span className="pb-id mono">{p.id}</span>
                <span className="pb-main">
                  <b>{p.title}</b>
                  <span className="muted truncate">{p.tags.join(' · ')}</span>
                </span>
                <span className={`dot-status ${diffTone[p.difficulty]}`}>{p.difficulty}</span>
                <span className="chip">{p.status}</span>
              </button>
            ))}

            {filtered.length === 0 && (
              <div className="empty-box">
                <b>没有匹配的题目</b>
                <p>清除筛选条件，或直接导入一道新题。</p>
                <div className="pb-empty-actions">
                  <Button
                    size="sm"
                    onClick={() => {
                      setStatusFilter('全部')
                      setDiffFilter('all')
                      setQuery('')
                    }}
                  >
                    清除筛选
                  </Button>
                  <Button size="sm" variant="filled" onClick={() => setImportOpen(true)}>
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
              <span className={`dot-status ${diffTone[selected.difficulty]}`}>{selected.difficulty}</span>
              <div className="pb-status-pick">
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
            <h1>{selected.title}</h1>
            <div className="pb-tags">
              {selected.tags.map((t) => (
                <span className="chip" key={t}>
                  {t}
                </span>
              ))}
            </div>
          </div>

          <div className="pb-detail-body">
            <section>
              <h2>题目描述</h2>
              <p>{selected.statement}</p>
              <p className="muted">{selected.constraintNote}</p>
            </section>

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
              <h2>数据范围</h2>
              <ul className="pb-ranges">
                {selected.ranges.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </section>

            {selected.solutions.length > 0 && (
              <section>
                <div className="pb-sol-head">
                  <h2>参考解法</h2>
                  {selected.solutions.length > 1 && (
                    <SegmentedControl
                      aria-label="切换解法"
                      size="sm"
                      value={String(solutionIdx)}
                      onValueChange={(v) => setSolutionIdx(Number(v))}
                      items={selected.solutions.map((s, idx) => ({ value: String(idx), label: s.title }))}
                    />
                  )}
                </div>
                {(() => {
                  const sol = selected.solutions[solutionIdx] ?? selected.solutions[0]
                  return (
                    <>
                      <div className="pb-sol-meta muted">
                        <span>时间 {sol.time}</span>
                        <span>空间 {sol.space}</span>
                      </div>
                      <pre className="pb-code">
                        <code>{sol.code}</code>
                      </pre>
                    </>
                  )
                })()}
              </section>
            )}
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
        title="导入题目"
        size="sm"
        footer={
          <>
            <Button onClick={() => setImportOpen(false)}>取消</Button>
            <Button variant="filled" onClick={handleImport}>
              导入并打开
            </Button>
          </>
        }
      >
        <div className="pb-import">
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
          {impError && (
            <p className="pb-imp-err" role="alert">
              {impError}
            </p>
          )}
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
            <Input
              aria-label="标签"
              placeholder="数组, 排序"
              value={impTags}
              onValueChange={setImpTags}
            />
          </div>
          <textarea
            className="pb-import-area"
            aria-label="题目描述"
            placeholder="粘贴题面描述或要点"
            value={impStmt}
            onChange={(e) => setImpStmt(e.target.value)}
            rows={4}
          />
          <div className="pb-import-row">
            <Input aria-label="样例输入" placeholder="样例输入" value={impIn} onValueChange={setImpIn} />
            <Input aria-label="样例输出" placeholder="样例输出" value={impOut} onValueChange={setImpOut} />
          </div>
        </div>
      </Modal>
    </AppShell>
  )
}
