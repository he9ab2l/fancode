import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'
import { isModuleEnabled } from '../core/config'
import { selectActiveBoard, selectActiveProblem, useStoreShallow } from '../lib/store'
import { useConfigStore } from '../stores/useConfigStore'
import type { NoteCategory, StudyTask } from '../types/domain'
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  SegmentedControl,
  Select,
  Switch,
  Textarea,
} from './ui'

type CaptureMode = 'note' | 'task' | 'file' | 'board'

const NOTE_CATEGORIES: NoteCategory[] = [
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
  const navigate = useNavigate()
  const { canvasEnabled, notesEnabled } = useConfigStore(
    useShallow((s) => ({
      canvasEnabled: isModuleEnabled(s.config, 'tool-canvas'),
      notesEnabled: isModuleEnabled(s.config, 'notes'),
    })),
  )

  const { activeProblem, activeBoard, addNote, addTask, createFile, createBoard, setShowCanvas } = useStoreShallow(
    (s) => ({
      activeProblem: selectActiveProblem(s),
      activeBoard: selectActiveBoard(s),
      addNote: s.addNote,
      addTask: s.addTask,
      createFile: s.createFile,
      createBoard: s.createBoard,
      setShowCanvas: s.setShowCanvas,
    }),
  )

  const availableModes = useMemo(() => {
    const items: { value: CaptureMode; label: string }[] = []
    if (notesEnabled) items.push({ value: 'note', label: '笔记' })
    items.push({ value: 'task', label: '任务' })
    items.push({ value: 'file', label: '代码文件' })
    if (canvasEnabled) items.push({ value: 'board', label: '画板' })
    return items
  }, [notesEnabled, canvasEnabled])

  const resolveSafeMode = (wanted: CaptureMode): CaptureMode => {
    if (wanted === 'note' && !notesEnabled) return 'task'
    if (wanted === 'board' && !canvasEnabled) return 'file'
    return wanted
  }

  const [mode, setMode] = useState<CaptureMode>(() => resolveSafeMode(initialMode))
  const [noteCategory, setNoteCategory] = useState<NoteCategory>('算法笔记')
  const [taskKind, setTaskKind] = useState<StudyTask['kind']>('计划')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [folder, setFolder] = useState('src')
  const [linkProblem, setLinkProblem] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setMode(resolveSafeMode(initialMode))
      setTitle('')
      setBody('')
      setError('')
      setNoteCategory('算法笔记')
      setTaskKind('计划')
      setFolder('src')
      setLinkProblem(true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMode, canvasEnabled, notesEnabled])

  const submit = () => {
    if (mode === 'note') {
      if (!body.trim()) {
        setError('请输入笔记内容')
        return
      }
      addNote({
        title: title.trim() || `${activeProblem.title} · 笔记`,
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
        setError('请输入任务内容')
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
          <DialogTitle>快速新建</DialogTitle>
          <DialogDescription>创建笔记、学习任务、题目源码文件或推演画板。</DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-3.5">
          <SegmentedControl
            aria-label="选择新建类型"
            value={mode}
            onValueChange={(v) => {
              setMode(v as CaptureMode)
              setError('')
            }}
            fullWidth
            items={availableModes}
          />

          {mode === 'note' && (
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1.5">
                <label htmlFor="qc-note-cat" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                  分类
                </label>
                <Select
                  id="qc-note-cat"
                  aria-label="笔记分类"
                  value={noteCategory}
                  onValueChange={(v) => setNoteCategory(v as NoteCategory)}
                  items={NOTE_CATEGORIES.map((c) => ({ value: c, label: c }))}
                  className="w-full"
                />
              </div>
              <div className="flex items-end justify-between rounded-[var(--radius-md)] border border-[var(--line)] px-2.5 py-1.5">
                <label htmlFor="qc-link-prob" className="text-[length:var(--text-xs)] text-[var(--ink-2)] cursor-pointer">
                  关联当前题目
                </label>
                <Switch
                  id="qc-link-prob"
                  aria-label="关联当前题目"
                  checked={linkProblem}
                  onCheckedChange={setLinkProblem}
                />
              </div>
            </div>
          )}

          {mode === 'task' && (
            <div className="space-y-1.5">
              <label htmlFor="qc-task-kind" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                任务类型
              </label>
              <Select
                id="qc-task-kind"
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
            <div className="space-y-1.5">
              <label htmlFor="qc-file-folder" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                目标目录
              </label>
              <Input
                id="qc-file-folder"
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                placeholder="src / tests"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="qc-title" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
              {mode === 'note' ? '标题（可选）' : mode === 'task' ? '任务内容' : mode === 'file' ? '文件名' : '画板名称'}
            </label>
            <Input
              id="qc-title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                setError('')
              }}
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
            <div className="space-y-1.5">
              <label htmlFor="qc-body" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                {mode === 'note' ? '正文内容' : '截止时间（可选）'}
              </label>
              {mode === 'note' ? (
                <Textarea
                  id="qc-body"
                  rows={4}
                  value={body}
                  onChange={(e) => {
                    setBody(e.target.value)
                    setError('')
                  }}
                  placeholder="支持 Markdown 与 LaTeX 公式（如 $O(n \\log n)$）"
                />
              ) : (
                <Input id="qc-body" value={body} onChange={(e) => setBody(e.target.value)} placeholder="今天 / 明晚" />
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="text-[length:var(--text-xs)] text-[var(--bad)]">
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
