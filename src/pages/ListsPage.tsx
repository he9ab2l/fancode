import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import AppShell from '../components/AppShell'
import PageHeader from '../components/PageHeader'
import { Button, Input, Modal } from '../components/ui'
import { ArrowRightIcon, PlusIcon } from '../components/Icons'
import { useStore } from '../lib/store'
import type { ProblemEntry } from '../lib/data'
import './lists.css'

export default function ListsPage() {
  const { name } = useParams()
  if (name) return <ListDetailPage />
  return <CollectionIndex />
}

function CollectionIndex() {
  const { collections, problems } = useStore()

  const rows = collections.map((name) => {
    const members = collectionMembers(name, problems)
    return {
      name,
      total: members.length,
      done: members.filter((p) => p.status === '已完成').length,
    }
  })

  return (
    <AppShell>
      <PageHeader title="题单" description="按主题组织的工作空间集合" />
      <div className="lists-toolbar">
        <AddCollection />
      </div>
      <div className="lists-grid">
        {rows.map((row) => {
          const pct = row.total ? Math.round((row.done / row.total) * 100) : 0
          return (
            <Link key={row.name} to={`/lists/${encodeURIComponent(row.name)}`} className="list-card">
              <div className="list-card-top">
                <h2>{row.name}</h2>
                <ArrowRightIcon size={14} />
              </div>
              <p>
                {row.total} 题 · 已完成 {row.done}
              </p>
              <span className="list-track" aria-hidden="true">
                <i style={{ width: `${pct}%` }} />
              </span>
              <span className="list-pct num">{pct}%</span>
            </Link>
          )
        })}
      </div>
    </AppShell>
  )
}

function collectionMembers(name: string, problems: ProblemEntry[]) {
  if (name === '收藏夹') return problems.filter((p) => p.starred)
  return problems.filter((p) => p.collections.includes(name))
}

function AddCollection() {
  const { addCollection } = useStore()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')

  return (
    <>
      <Button variant="filled" icon={<PlusIcon size={14} />} onClick={() => setOpen(true)}>
        新建题单
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="新建题单"
        closeButton
        footer={
          <>
            <Button variant="glass" onClick={() => setOpen(false)}>
              取消
            </Button>
            <Button
              variant="filled"
              disabled={!name.trim()}
              onClick={() => {
                addCollection(name.trim())
                setName('')
                setOpen(false)
              }}
            >
              创建
            </Button>
          </>
        }
      >
        <label className="ui-label" htmlFor="new-list-name">
          题单名称
        </label>
        <Input
          id="new-list-name"
          value={name}
          onValueChange={setName}
          placeholder="例如：动态规划专题"
          autoFocus
        />
      </Modal>
    </>
  )
}

export function ListDetailPage() {
  const { name = '' } = useParams()
  const navigate = useNavigate()
  const { problems } = useStore()
  const decoded = decodeURIComponent(name)
  const members = useMemo(() => collectionMembers(decoded, problems), [decoded, problems])

  return (
    <AppShell>
      <PageHeader
        title={decoded}
        description={`${members.length} 个工作空间 · 已完成 ${members.filter((p) => p.status === '已完成').length}`}
        actions={
          <Button variant="glass" onClick={() => navigate('/lists')}>
            全部题单
          </Button>
        }
      />
      <div className="lists-table" role="table" aria-label={`${decoded} 题目`}>
        <div className="lists-thead" role="row">
          <span role="columnheader">题目</span>
          <span role="columnheader">状态</span>
          <span role="columnheader">难度</span>
          <span role="columnheader">最近更新</span>
        </div>
        {members.map((problem) => (
          <Link key={problem.id} to={`/workspace/${problem.id}`} className="lists-trow" role="row">
            <span className="lists-tmain" role="cell">
              <b>{problem.title}</b>
              <span className="muted">
                #{problem.id} · {problem.tags.join(' · ')}
              </span>
            </span>
            <span role="cell">{problem.status}</span>
            <span role="cell">{problem.difficulty}</span>
            <span role="cell" className="muted">
              {problem.updatedAt}
            </span>
          </Link>
        ))}
        {members.length === 0 && <p className="lists-empty">这个题单还没有题目，去工作空间添加吧。</p>}
      </div>
    </AppShell>
  )
}
