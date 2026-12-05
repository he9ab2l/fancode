import { Link } from 'react-router-dom'
import AppShell from '../components/AppShell'
import PageHeader from '../components/PageHeader'
import { ArrowRightIcon } from '../components/Icons'
import { useStore } from '../lib/store'
import type { NoteEntry } from '../lib/data'
import './knowledge.css'

const categories: { name: NoteEntry['category']; desc: string }[] = [
  { name: '算法笔记', desc: '思路、证明与复杂度分析' },
  { name: '数据结构', desc: '结构实现与适用场景' },
  { name: '数学笔记', desc: '数论、组合与概率' },
  { name: '代码笔记', desc: '语言细节与工程习惯' },
  { name: '代码片段', desc: '可复用的短小实现' },
  { name: '算法模板', desc: '成型的竞赛模板' },
  { name: '错题', desc: '失败原因与修正' },
]

export default function KnowledgePage() {
  const { notes } = useStore()
  const recent = [...notes].slice(0, 5)

  return (
    <AppShell>
      <PageHeader
        title="知识库"
        description={`${notes.length} 篇笔记 · 按分类整理思路与模板`}
        actions={
          <Link to="/notes" className="ui-btn" data-variant="glass">
            <span className="ui-btn-label">全部笔记</span>
            <ArrowRightIcon size={13} />
          </Link>
        }
      />

      <div className="kn-grid">
        {categories.map((category) => {
          const items = notes.filter((note) => note.category === category.name)
          return (
            <Link
              key={category.name}
              to={`/notes?category=${encodeURIComponent(category.name)}`}
              className="kn-card"
            >
              <div className="kn-card-head">
                <h2>{category.name}</h2>
                <span className="num">{items.length}</span>
              </div>
              <p>{category.desc}</p>
              <ul>
                {items.slice(0, 3).map((note) => (
                  <li key={note.id}>{note.title}</li>
                ))}
                {items.length === 0 && <li className="kn-empty">暂无笔记</li>}
              </ul>
            </Link>
          )
        })}
        <Link to="/templates" className="kn-card kn-card-tpl">
          <div className="kn-card-head">
            <h2>代码模板</h2>
            <span className="num">4</span>
          </div>
          <p>快速输入输出、并查集、二分与 BFS 队列</p>
          <ul>
            <li>复制到工作空间</li>
            <li>在演草室试跑</li>
          </ul>
        </Link>
      </div>

      <section className="kn-recent">
        <div className="kn-recent-head">
          <h2>最近更新</h2>
          <Link to="/notes">查看全部</Link>
        </div>
        <ul>
          {recent.map((note) => (
            <li key={note.id}>
              <Link to={`/notes/${note.id}`}>{note.title}</Link>
              <span>
                {note.category} · {note.updatedAt}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </AppShell>
  )
}
