import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Modal, SearchField } from 'glisse'
import { Code, Bug, Library, Canvas, Note, Plus, ArrowRight, Clock } from './Icons'

type Item = {
  id: string
  label: string
  hint: string
  group: string
  icon: JSX.Element
  run: () => void
}

export default function CommandPalette({
  open,
  onOpenChange,
  onCapture,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCapture: () => void
}) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (open) setQuery('')
  }, [open])

  const items = useMemo<Item[]>(() => {
    const go = (to: string) => () => {
      navigate(to)
      onOpenChange(false)
    }
    return [
      { id: 'ide', label: '打开代码实验室', hint: 'two_sum.cpp', group: '前往', icon: <Code />, run: go('/ide') },
      { id: 'debug', label: '打开调试观察', hint: '会话 #127', group: '前往', icon: <Bug />, run: go('/debug') },
      { id: 'problems', label: '打开题目库', hint: '24 道题', group: '前往', icon: <Library />, run: go('/problems') },
      { id: 'canvas', label: '打开思维画板', hint: '3 块画板', group: '前往', icon: <Canvas />, run: go('/canvas') },
      { id: 'knowledge', label: '打开知识与统计', hint: '笔记与趋势', group: '前往', icon: <Note />, run: go('/knowledge') },
      {
        id: 'capture',
        label: '快速记录一条想法',
        hint: '⌘J',
        group: '操作',
        icon: <Plus />,
        run: () => {
          onOpenChange(false)
          onCapture()
        },
      },
      { id: 'run', label: '重新运行 main.cpp', hint: 'C++20', group: '操作', icon: <ArrowRight />, run: go('/ide') },
      { id: 'recent-1', label: '两数之和 · 哈希表解法', hint: '2 小时前', group: '最近', icon: <Clock />, run: go('/problems') },
      { id: 'recent-2', label: 'two-sum 工作区', hint: '昨天', group: '最近', icon: <Code />, run: go('/ide') },
      { id: 'recent-3', label: '滑动窗口的边界', hint: '1 周前', group: '最近', icon: <Note />, run: go('/knowledge') },
    ]
  }, [navigate, onOpenChange, onCapture])

  const filtered = items.filter((i) => {
    if (!query.trim()) return true
    const q = query.trim().toLowerCase()
    return i.label.toLowerCase().includes(q) || i.hint.toLowerCase().includes(q)
  })

  const groups = ['前往', '操作', '最近']

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="搜索与命令"
      size="sm"
      closeButton={false}
      className="palette-modal"
    >
      <div className="palette">
        <SearchField
          aria-label="搜索题目、代码、笔记或命令"
          placeholder="搜索题目、代码、笔记，或输入命令"
          autoFocus
          value={query}
          onValueChange={setQuery}
          trailing={<kbd className="palette-kbd">esc</kbd>}
        />
        <div className="palette-list">
          {groups.map((group) => {
            const rows = filtered.filter((i) => i.group === group)
            if (!rows.length) return null
            return (
              <section key={group}>
                <h4>{group}</h4>
                {rows.map((item) => (
                  <button key={item.id} className="palette-row" onClick={item.run} type="button">
                    <span className="palette-ico">{item.icon}</span>
                    <span className="palette-label">{item.label}</span>
                    <span className="palette-hint">{item.hint}</span>
                  </button>
                ))}
              </section>
            )
          })}
          {filtered.length === 0 && (
            <div className="palette-empty">
              <b>没有匹配的命令</b>
              <p>试试“题目”“画板”或“运行”。</p>
            </div>
          )}
        </div>
        <div className="palette-foot">
          <span>↑↓ 选择</span>
          <span>↵ 打开</span>
          <span>esc 关闭</span>
        </div>
      </div>
    </Modal>
  )
}
