import { useEffect, useState } from 'react'
import { Modal, Button, SegmentedControl, Switch } from 'glisse'
import { Note, Tree, Sparkle } from './Icons'

const kinds = [
  { value: 'note', label: '笔记' },
  { value: 'idea', label: '想法' },
  { value: 'todo', label: '待办' },
]

export default function QuickCapture({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [kind, setKind] = useState('note')
  const [text, setText] = useState('')
  const [attach, setAttach] = useState(true)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!open) {
      setText('')
      setSaved(false)
      setKind('note')
    }
  }, [open])

  const save = () => {
    if (!text.trim()) return
    setSaved(true)
    setText('')
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="快速记录"
      size="sm"
      action={<span className="qc-mode">暂存区</span>}
      footer={
        <>
          <span className="qc-note">先记下来，稍后再整理进知识库。</span>
          <Button onClick={() => onOpenChange(false)}>关闭</Button>
          <Button variant="filled" onClick={save}>
            存为{kind === 'note' ? '笔记' : kind === 'idea' ? '想法' : '待办'}
          </Button>
        </>
      }
    >
      <div className="qc">
        <SegmentedControl aria-label="记录类型" items={kinds} value={kind} onValueChange={setKind} />
        <textarea
          className="qc-area"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="写下此刻想清楚的一件事…"
          aria-label="记录内容"
          rows={6}
          autoFocus
        />
        <div className="qc-foot">
          <label className="qc-switch">
            <Switch aria-label="关联当前页面" checked={attach} onCheckedChange={setAttach} />
            <span>关联当前页面</span>
          </label>
          <div className="qc-tags">
            <span className="chip-quiet">
              <Note size={12} /> 双指针
            </span>
            <span className="chip-quiet">
              <Tree size={12} /> 树
            </span>
            <span className="chip-quiet">
              <Sparkle size={12} /> 待验证
            </span>
          </div>
        </div>
        {saved && (
          <p className="qc-saved" role="status">
            已存入暂存区，可在知识库中整理。
          </p>
        )}
      </div>
    </Modal>
  )
}
