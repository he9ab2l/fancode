import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AppShell from '../components/AppShell'
import PageHeader from '../components/PageHeader'
import {
  Button,
  Input,
  Menu,
  Modal,
  SearchField,
  SegmentedControl,
  Select,
} from '../components/ui'
import { CodeIcon, PlusIcon, StarIcon, TrashIcon } from '../components/Icons'
import { useStore } from '../lib/store'
import type { Difficulty, ProblemEntry } from '../lib/data'
import './workspace-list.css'

type Filter = 'all' | 'starred' | 'review'
type SortKey = 'difficulty' | 'id' | 'name' | 'runs'

const difficultyOrder: Record<Difficulty, number> = { 简单: 0, 中等: 1, 困难: 2 }

function lastRun(problem: ProblemEntry) {
  return problem.runHistory[problem.runHistory.length - 1]
}

export default function WorkspaceListPage() {
  const { problems, addProblem, deleteProblem, toggleProblemStar, selectProblem } = useStore()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<SortKey>('difficulty')
  const [creating, setCreating] = useState(false)
  const [draftTitle, setDraftTitle] = useState('')
  const [draftDifficulty, setDraftDifficulty] = useState<Difficulty>('中等')
  const [pendingDelete, setPendingDelete] = useState<ProblemEntry | null>(null)

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const filtered = problems.filter((problem) => {
      if (filter === 'starred' && !problem.starred) return false
      if (filter === 'review' && problem.status !== '需复习' && problem.status !== '错题') return false
      if (!needle) return true
      return (
        problem.title.toLowerCase().includes(needle) ||
        problem.id.toLowerCase().includes(needle) ||
        problem.tags.some((tag) => tag.toLowerCase().includes(needle))
      )
    })
    const sorted = [...filtered]
    sorted.sort((a, b) => {
      if (sort === 'id') return Number(a.id) - Number(b.id)
      if (sort === 'name') return a.title.localeCompare(b.title, 'zh-Hans-CN')
      if (sort === 'runs') return b.runHistory.length - a.runHistory.length
      return difficultyOrder[a.difficulty] - difficultyOrder[b.difficulty]
    })
    return sorted
  }, [problems, query, filter, sort])

  const openProblem = (problem: ProblemEntry) => {
    selectProblem(problem.id)
    navigate(`/workspace/${problem.id}`)
  }

  const createProblem = () => {
    const created = addProblem({
      title: draftTitle,
      difficulty: draftDifficulty,
      tags: [],
      statement: '',
      sampleInput: '',
      sampleOutput: '',
    })
    setCreating(false)
    setDraftTitle('')
    selectProblem(created.id)
    navigate(`/workspace/${created.id}`)
  }

  const starred = problems.filter((problem) => problem.starred).length

  return (
    <AppShell>
      <PageHeader
        title="工作空间"
        description={`${problems.length} 个工作空间${starred ? ` · ${starred} 个收藏` : ''}`}
        actions={
          <Button variant="filled" icon={<PlusIcon size={14} />} onClick={() => setCreating(true)}>
            新建工作空间
          </Button>
        }
      />

      <div className="wslist-toolbar">
        <SearchField
          className="wslist-search"
          placeholder="搜索题目、编号或标签"
          aria-label="搜索工作空间"
          value={query}
          onValueChange={setQuery}
        />
        <SegmentedControl
          aria-label="筛选工作空间"
          size="sm"
          value={filter}
          onValueChange={(value) => setFilter(value as Filter)}
          items={[
            { value: 'all', label: '全部' },
            { value: 'starred', label: '收藏' },
            { value: 'review', label: '需复习' },
          ]}
        />
        <Select
          size="sm"
          aria-label="排序方式"
          value={sort}
          onValueChange={(value) => setSort(value as SortKey)}
          items={[
            { value: 'difficulty', label: '按难度' },
            { value: 'id', label: '按题号' },
            { value: 'name', label: '按名称' },
            { value: 'runs', label: '按运行次数' },
          ]}
        />
      </div>

      {rows.length === 0 ? (
        <div className="wslist-empty">
          <p>没有匹配的工作空间</p>
          <Button variant="glass" onClick={() => setCreating(true)}>
            新建一个
          </Button>
        </div>
      ) : (
        <div className="wslist" role="table" aria-label="工作空间列表">
          <div className="wslist-head" role="row">
            <span role="columnheader">工作空间</span>
            <span role="columnheader">状态</span>
            <span role="columnheader">用例</span>
            <span role="columnheader">最近更新</span>
            <span role="columnheader" aria-label="操作" />
          </div>
          {rows.map((problem) => {
            const run = lastRun(problem)
            return (
              <div className="wslist-row" role="row" key={problem.id}>
                <div className="wslist-main" role="cell">
                  <Link to={`/workspace/${problem.id}`} className="wslist-title" onClick={() => selectProblem(problem.id)}>
                    {problem.title}
                  </Link>
                  <div className="wslist-meta">
                    <span className="code-chip">#{problem.id}</span>
                    <span>{problem.difficulty}</span>
                    <span>{problem.files.length} 个文件</span>
                    {problem.tags.slice(0, 2).map((tag) => (
                      <span key={tag} className="wslist-tag">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="wslist-cell wslist-state" role="cell">
                  <span className="wslist-status" data-status={problem.status}>
                    {problem.status}
                  </span>
                </div>
                <div className="wslist-cell wslist-runs" role="cell">
                  {run ? (
                    <>
                      <span data-tone={run.status}>{run.passed}/{run.total}</span>
                      <span className="wslist-runs-ms">{run.ms}ms</span>
                    </>
                  ) : (
                    <span className="wslist-muted">未运行</span>
                  )}
                </div>
                <div className="wslist-cell wslist-when" role="cell">
                  {problem.updatedAt}
                </div>
                <div className="wslist-cell wslist-actions" role="cell">
                  <Menu
                    aria-label={`${problem.title} 的操作`}
                    icon={<MenuGlyph />}
                    items={[
                      { label: '打开工作空间', icon: <CodeIcon size={14} />, onSelect: () => openProblem(problem) },
                      {
                        label: problem.starred ? '取消收藏' : '加入收藏',
                        icon: <StarIcon size={14} />,
                        onSelect: () => toggleProblemStar(problem.id),
                      },
                      'separator',
                      { label: '删除', icon: <TrashIcon size={14} />, destructive: true, onSelect: () => setPendingDelete(problem) },
                    ]}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Modal
        open={creating}
        onOpenChange={setCreating}
        title="新建工作空间"
        closeButton
        footer={
          <>
            <Button variant="glass" onClick={() => setCreating(false)}>
              取消
            </Button>
            <Button variant="filled" onClick={createProblem}>
              创建工作空间
            </Button>
          </>
        }
      >
        <label className="ui-label" htmlFor="new-workspace-title">
          题目名称
        </label>
        <Input
          id="new-workspace-title"
          value={draftTitle}
          onValueChange={setDraftTitle}
          placeholder="例如：三数之和"
          autoFocus
        />
        <label className="ui-label" htmlFor="new-workspace-difficulty">
          难度
        </label>
        <Select
          id="new-workspace-difficulty"
          value={draftDifficulty}
          onValueChange={(value) => setDraftDifficulty(value as Difficulty)}
          items={[
            { value: '简单', label: '简单' },
            { value: '中等', label: '中等' },
            { value: '困难', label: '困难' },
          ]}
        />
      </Modal>

      <Modal
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title="删除工作空间"
        closeButton
        footer={
          <>
            <Button variant="glass" onClick={() => setPendingDelete(null)}>
              取消
            </Button>
            <Button
              variant="filled"
              destructive
              onClick={() => {
                if (pendingDelete) deleteProblem(pendingDelete.id)
                setPendingDelete(null)
              }}
              disabled={problems.length <= 1}
            >
              删除
            </Button>
          </>
        }
      >
        <p>
          将删除「{pendingDelete?.title}」及其文件、版本与用例。此操作不可撤销
          {problems.length <= 1 ? '；至少保留一个工作空间。' : '。'}
        </p>
      </Modal>
    </AppShell>
  )
}

function MenuGlyph() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="5" cy="12" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="19" cy="12" r="1.6" />
    </svg>
  )
}
