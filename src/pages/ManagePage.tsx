import { useState } from 'react'
import { Link } from 'react-router-dom'
import AppShell from '../components/AppShell'
import PageHeader from '../components/PageHeader'
import { Button, Input } from '../components/ui'
import { ArrowRightIcon, SettingsIcon } from '../components/Icons'
import { useStore } from '../lib/store'
import './manage.css'

export default function ManagePage() {
  const { problems, notes, collections, addCollection } = useStore()
  const [name, setName] = useState('')

  const closed = problems.filter((p) => p.status === '已完成').length
  const review = problems.filter((p) => p.status === '需复习' || p.status === '错题').length
  const files = problems.reduce((sum, p) => sum + p.files.length, 0)
  const versions = problems.reduce((sum, p) => sum + p.versions.length, 0)
  const tags = new Map<string, number>()
  problems.forEach((p) => p.tags.forEach((tag) => tags.set(tag, (tags.get(tag) ?? 0) + 1)))
  const topTags = [...tags.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)

  return (
    <AppShell>
      <PageHeader title="管理" description="题单、标签与工作空间状态的总览" />

      <div className="mg-stats">
        {[
          { label: '工作空间', value: problems.length },
          { label: '已完成', value: closed },
          { label: '需复习 / 错题', value: review },
          { label: '代码文件', value: files },
          { label: '历史版本', value: versions },
          { label: '笔记', value: notes.length },
        ].map((item) => (
          <div key={item.label} className="mg-stat">
            <span>{item.label}</span>
            <strong className="num">{item.value}</strong>
          </div>
        ))}
      </div>

      <section className="mg-group">
        <header className="mg-group-head">
          <h2>题单</h2>
          <p>题为按主题分组的集合，收藏夹由收藏自动维护。</p>
        </header>
        <div className="mg-rows">
          {collections.map((collection) => {
            const count =
              collection === '收藏夹'
                ? problems.filter((p) => p.starred).length
                : problems.filter((p) => p.collections.includes(collection)).length
            return (
              <div className="mg-row" key={collection}>
                <Link to={`/lists/${encodeURIComponent(collection)}`}>{collection}</Link>
                <span className="num">{count} 题</span>
              </div>
            )
          })}
          <form
            className="mg-add"
            onSubmit={(event) => {
              event.preventDefault()
              const trimmed = name.trim()
              if (!trimmed) return
              addCollection(trimmed)
              setName('')
            }}
          >
            <Input
              aria-label="新题单名称"
              placeholder="新建题单"
              value={name}
              onValueChange={setName}
              size="sm"
            />
            <Button size="sm" type="submit" variant="filled" disabled={!name.trim()}>
              添加
            </Button>
          </form>
        </div>
      </section>

      <section className="mg-group">
        <header className="mg-group-head">
          <h2>标签</h2>
          <p>按出现次数排序的算法与数据结构标签。</p>
        </header>
        <div className="mg-tags">
          {topTags.map(([tag, count]) => (
            <span key={tag} className="mg-tag">
              {tag}
              <i className="num">{count}</i>
            </span>
          ))}
        </div>
      </section>

      <section className="mg-group">
        <header className="mg-group-head">
          <h2>数据</h2>
          <p>备份、恢复与偏好设置在设置页集中管理。</p>
        </header>
        <Link to="/settings" className="mg-link">
          <SettingsIcon size={15} />
          <span>打开设置与数据管理</span>
          <ArrowRightIcon size={14} />
        </Link>
      </section>
    </AppShell>
  )
}
