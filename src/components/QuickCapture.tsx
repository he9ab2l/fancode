import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Input, Modal, Select, SegmentedControl, Switch } from 'glisse'
import { useStore } from '../lib/store'
import type { NoteEntry, StudyTask } from '../lib/data'

type CaptureMode = 'note' | 'task' | 'file' | 'board'

const modeItems = [
  { value: 'note', label: '笔记' },
  { value: 'task', label: '任务' },
  { value: 'file', label: '代码文件' },
  { value: 'board', label: '画板' },
]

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
  const navigate = useNavigate()
  const { activeProblem, activeBoard, addNote, addTask, createFile, createBoard, setShowCanvas } = useStore()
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
      setMode(initialMode)
      setTitle('')
      setBody('')
      setError('')
      setNoteCategory('算法笔记')
      setTaskKind('计划')
      setFolder('src')
      setLinkProblem(true)
    }
  }, [open, initialMode])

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
      navigate('/workspace')
      return
    }

    if (mode === 'board') {
      createBoard(activeProblem.id, title.trim() || '新推演画板')
      setShowCanvas(true)
      onOpenChange(false)
      navigate('/workspace')
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="快速新建与记录"
      size="sm"
      footer={
        <>
          <Button onClick={() => onOpenChange(false)}>取消</Button>
          <Button variant="filled" onClick={submit}>
            确定
          </Button>
        </>
      }
    >
      <div className="qc">
        <SegmentedControl
          aria-label="创建类型"
          items={modeItems}
          value={mode}
          onValueChange={(v) => {
            setMode(v as CaptureMode)
            setError('')
          }}
        />

        {mode === 'note' && (
          <>
            <div className="qc-row">
              <Select
                aria-label="知识分类"
                size="sm"
                value={noteCategory}
                onValueChange={(v) => setNoteCategory(v as NoteEntry['category'])}
                items={noteCategories.map((c) => ({ value: c, label: c }))}
              />
              <Input
                aria-label="笔记标题"
                placeholder={`${activeProblem.title} · 思路要点`}
                value={title}
                onValueChange={setTitle}
              />
            </div>
            <textarea
              className="qc-area"
              value={body}
              onChange={(e) => {
                setBody(e.target.value)
                if (error) setError('')
              }}
              placeholder="支持记录关键结论、模板或错因"
              aria-label="笔记内容"
              rows={5}
              autoFocus
            />
            <label className="qc-switch">
              <Switch aria-label="关联当前题目与画板" checked={linkProblem} onCheckedChange={setLinkProblem} />
              <span>关联 #{activeProblem.id} {activeProblem.title}</span>
            </label>
          </>
        )}

        {mode === 'task' && (
          <>
            <div className="qc-row">
              <Select
                aria-label="任务类型"
                size="sm"
                value={taskKind}
                onValueChange={(v) => setTaskKind(v as StudyTask['kind'])}
                items={[
                  { value: '计划', label: '学习计划' },
                  { value: '待办', label: '待办事项' },
                  { value: '复习', label: '错题复习' },
                ]}
              />
              <Input
                aria-label="截止或计划时间"
                placeholder="今天 / 本周"
                value={body}
                onValueChange={setBody}
              />
            </div>
            <Input
              aria-label="任务标题"
              placeholder="例如：复习并查集路径压缩"
              value={title}
              onValueChange={(v) => {
                setTitle(v)
                if (error) setError('')
              }}
              autoFocus
            />
          </>
        )}

        {mode === 'file' && (
          <>
            <Input
              aria-label="文件名"
              placeholder="例如：dfs_opt.cpp"
              value={title}
              onValueChange={setTitle}
              autoFocus
            />
            <Input
              aria-label="所属目录"
              placeholder="src"
              value={folder}
              onValueChange={setFolder}
            />
            <p className="qc-tip">将在工作区 #{activeProblem.id} 下新建文件并自动切换打开。</p>
          </>
        )}

        {mode === 'board' && (
          <>
            <Input
              aria-label="画板名称"
              placeholder="例如：边界推演 / 递归树"
              value={title}
              onValueChange={setTitle}
              autoFocus
            />
            <p className="qc-tip">将在当前题目下创建画板并直接进入工作区画布。</p>
          </>
        )}

        {error && (
          <p className="qc-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  )
}
