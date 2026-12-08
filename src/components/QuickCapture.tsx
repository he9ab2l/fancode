import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { isModuleEnabled } from '../core/config'
import type { NoteEntry, StudyTask } from '../lib/data'
import { useStore } from '../lib/store'
import { useConfigStore } from '../stores/useConfigStore'
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  Switch,
  Tabs,
  TabsList,
  TabsTrigger,
} from './ui'

type CaptureMode = 'note' | 'task' | 'file' | 'board'

const noteCategories: NoteEntry['category'][] = [
  '算法笔记',
  '数据结构',
  '数学笔记',
  '代码笔记',
  '代码片段',
  '算法模板',
  '错题',
]

export default function QuickCapture({
  open,
  onOpenChange,
  initialMode = 'note',
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialMode?: CaptureMode
}) {
  if (!open) return null
  return <QuickCaptureInner open={open} onOpenChange={onOpenChange} initialMode={initialMode} />
}

function QuickCaptureInner({
  open,
  onOpenChange,
  initialMode = 'note',
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialMode?: CaptureMode
}) {
  const navigate = useNavigate()
  const config = useConfigStore((s) => s.config)
  const { activeProblem, activeBoard, addNote, addTask, createFile, createBoard, setShowCanvas } = useStore()

  const canvasEnabled = isModuleEnabled(config, 'tool-canvas')
  const notesEnabled = isModuleEnabled(config, 'notes')

  const [mode, setMode] = useState<CaptureMode>(initialMode)
  const [noteCategory, setNoteCategory] = useState<NoteEntry['category']>('算法笔记')
  const [taskKind, setTaskKind] = useState<StudyTask['kind']>('计划')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [folder, setFolder] = useState('src')
  const [linkProblem, setLinkProblem] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setMode(initialMode === 'board' && !canvasEnabled ? 'file' : initialMode)
      setTitle('')
      setBody('')
      setError('')
      setNoteCategory('算法笔记')
      setTaskKind('计划')
      setFolder('src')
      setLinkProblem(true)
    }
  }, [open, initialMode, canvasEnabled])

  const submit = () => {
    if (mode === 'note') {
      if (!body.trim()) {
        setError('请输入笔记或片段内容')
        return
      }
      addNote({
        title: title.trim() || `${activeProblem.title} · 随手记`,
        category: noteCategory,
        body: body.trim(),
        tags: activeProblem.tags.slice(0, 2),
        starred: false,
        problemId: linkProblem ? activeProblem.id : undefined,
        boardName: linkProblem ? activeBoard.name : undefined,
        codeFile: linkProblem ? activeProblem.files[0]?.name : undefined,
      })
      onOpenChange(false)
      return
    }

    if (mode === 'task') {
      if (!title.trim()) {
        setError('请输入学习任务或复习内容')
        return
      }
      addTask(title.trim(), taskKind, body.trim() || '今天')
      onOpenChange(false)
      return
    }

    if (mode === 'file') {
      const cleanName = title.trim() || 'solution_alt.cpp'
      createFile(activeProblem.id, cleanName, folder.trim() || 'src')
      onOpenChange(false)
      navigate(`/workspace/${activeProblem.id}`)
      return
    }

    if (mode === 'board') {
      createBoard(activeProblem.id, title.trim() || '新推演画板')
      setShowCanvas(true)
      onOpenChange(false)
      navigate(`/workspace/${activeProblem.id}`)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>新建与记录</DialogTitle>
        </DialogHeader>

        <DialogBody className="space-y-3">
          <Tabs value={mode} onValueChange={(v) => { setMode(v as CaptureMode); setError('') }}>
            <TabsList className="w-full">
              {notesEnabled && <TabsTrigger value="note">笔记</TabsTrigger>}
              <TabsTrigger value="task">任务</TabsTrigger>
              <TabsTrigger value="file">代码文件</TabsTrigger>
              {canvasEnabled && <TabsTrigger value="board">画板</TabsTrigger>}
            </TabsList>
          </Tabs>

          {mode === 'note' && (
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[12px] text-[var(--muted)]">分类</label>
                <Select
                  aria-label="笔记分类"
                  value={noteCategory}
                  onValueChange={(v) => setNoteCategory(v as NoteEntry['category'])}
                  items={noteCategories.map((c) => ({ value: c, label: c }))}
                  className="w-full"
                />
              </div>
              <div className="flex items-end justify-between rounded-[var(--radius-md)] border border-[var(--line)] px-2.5 py-1.5">
                <span className="text-[12px] text-[var(--ink-2)]">关联当前题目</span>
                <Switch aria-label="关联当前题目" checked={linkProblem} onCheckedChange={setLinkProblem} />
              </div>
            </div>
          )}

          {mode === 'task' && (
            <div className="space-y-1">
              <label className="text-[12px] text-[var(--muted)]">任务类型</label>
              <Select
                aria-label="任务类型"
                value={taskKind}
                onValueChange={(v) => setTaskKind(v as StudyTask['kind'])}
                items={[
                  { value: '计划', label: '计划' },
                  { value: '待办', label: '待办' },
                  { value: '复习', label: '复习' },
                ]}
                className="w-full"
              />
            </div>
          )}

          {mode === 'file' && (
            <div className="space-y-1">
              <label className="text-[12px] text-[var(--muted)]">目标目录</label>
              <Input value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="src / tests" />
            </div>
          )}

          <div className="space-y-1">
            <label className="text-[12px] text-[var(--muted)]">
              {mode === 'note' ? '标题（可选）' : mode === 'task' ? '任务内容' : mode === 'file' ? '文件名' : '画板名称'}
            </label>
            <Input
              value={title}
              onChange={(e) => { setTitle(e.target.value); setError('') }}
              placeholder={
                mode === 'note'
                  ? '例如：边界处理技巧'
                  : mode === 'task'
                    ? '例如：重做 #206 反转链表'
                    : mode === 'file'
                      ? '例如：solution_v2.cpp'
                      : '例如：双指针状态图'
              }
            />
          </div>

          {(mode === 'note' || mode === 'task') && (
            <div className="space-y-1">
              <label className="text-[12px] text-[var(--muted)]">{mode === 'note' ? '正文内容' : '截止时间（可选）'}</label>
              {mode === 'note' ? (
                <textarea
                  rows={4}
                  value={body}
                  onChange={(e) => { setBody(e.target.value); setError('') }}
                  placeholder="支持 Markdown 与 LaTeX 公式（如 $O(n \\log n)$）"
                  className="w-full rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] p-2.5 text-[13px] text-[var(--ink)] placeholder:text-[var(--faint)] focus:border-[var(--muted)] focus:outline-none"
                />
              ) : (
                <Input value={body} onChange={(e) => setBody(e.target.value)} placeholder="今天 / 明晚" />
              )}
            </div>
          )}

          {error && (
            <p role="alert" aria-live="polite" className="text-[12px] text-[var(--bad)]">
              {error}
            </p>
          )}
        </DialogBody>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button variant="primary" onClick={submit}>
            保存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
