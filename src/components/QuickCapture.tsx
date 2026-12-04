import { useEffect, useState } from 'react'
import { Button, Input, Modal, SegmentedControl, Switch } from 'glisse'
import { useStore } from '../lib/store'
import type { NoteEntry } from '../lib/data'

const kindItems = [
  { value: '笔记', label: '笔记' },
  { value: '错题', label: '错题' },
  { value: '片段', label: '片段' },
]

export default function QuickCapture({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { activeProblem, addNote } = useStore()
  const [kind, setKind] = useState<NoteEntry['kind']>('笔记')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [linkProblem, setLinkProblem] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) {
      setTitle('')
      setBody('')
      setError('')
      setKind('笔记')
      setLinkProblem(true)
    }
  }, [open])

  const submit = () => {
    if (!body.trim()) {
      setError('请输入需要记录的内容')
      return
    }
    addNote({
      title: title.trim() || `${activeProblem.title} · 随手记`,
      kind,
      body: body.trim(),
      tags: activeProblem.tags.slice(0, 2),
      problemId: linkProblem ? activeProblem.id : undefined,
    })
    onOpenChange(false)
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="快速记录"
      size="sm"
      footer={
        <>
          <Button onClick={() => onOpenChange(false)}>取消</Button>
          <Button variant="filled" onClick={submit}>
            保存
          </Button>
        </>
      }
    >
      <div className="qc">
        <SegmentedControl
          aria-label="类型"
          items={kindItems}
          value={kind}
          onValueChange={(v) => setKind(v as NoteEntry['kind'])}
        />
        <Input
          aria-label="标题"
          placeholder={`${activeProblem.title} · 思路要点`}
          value={title}
          onValueChange={setTitle}
        />
        <textarea
          className="qc-area"
          value={body}
          onChange={(e) => {
            setBody(e.target.value)
            if (error) setError('')
          }}
          placeholder="记录边界条件、状态转移或错因"
          aria-label="内容"
          aria-invalid={error ? 'true' : undefined}
          rows={5}
          autoFocus
        />
        {error && (
          <p className="qc-error" role="alert">
            {error}
          </p>
        )}
        <label className="qc-switch">
          <Switch aria-label="关联当前题目" checked={linkProblem} onCheckedChange={setLinkProblem} />
          <span>关联当前题目（#{activeProblem.id} {activeProblem.title}）</span>
        </label>
      </div>
    </Modal>
  )
}
