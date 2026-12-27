import { useEffect, useState } from 'react'
import { parseRawProblemText } from '../../services/ai'
import type { Difficulty, ProblemEntry } from '../../types/domain'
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
  Textarea,
} from '../ui'

type ImportMode = 'manual' | 'smart' | 'markdown'

export function ImportProblemDialog({
  open,
  onOpenChange,
  onCreate,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreate: (entry: {
    title: string
    difficulty: Difficulty
    tags: string[]
    source?: string
    statement: string
    sampleInput: string
    sampleOutput: string
  }) => void
}) {
  const [mode, setMode] = useState<ImportMode>('manual')
  const [title, setTitle] = useState('')
  const [source, setSource] = useState('自定义')
  const [difficulty, setDifficulty] = useState<Difficulty>('中等')
  const [tagsText, setTagsText] = useState('数组, 哈希表')
  const [statement, setStatement] = useState('')
  const [sampleIn, setSampleIn] = useState('')
  const [sampleOut, setSampleOut] = useState('')
  const [mdText, setMdText] = useState('# 合并区间\n给定若干区间，请合并所有重叠区间。\n输入：[[1,3],[2,6]]\n输出：[[1,6]]')
  const [rawText, setRawText] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) setError('')
  }, [open])

  const submit = () => {
    const manualTags = tagsText
      .split(/[,，\s]+/)
      .map((t) => t.trim())
      .filter(Boolean)

    if (mode === 'smart' || mode === 'markdown') {
      const content = (mode === 'smart' ? rawText : mdText).trim()
      if (!content) {
        setError(mode === 'smart' ? '请先粘贴题目文本' : '请输入 Markdown 内容')
        return
      }
      const parsed = parseRawProblemText(content)
      onCreate({
        title: parsed.title,
        difficulty: mode === 'smart' ? parsed.difficulty : difficulty,
        tags: parsed.tags.length > 0 ? parsed.tags : manualTags,
        source: mode === 'markdown' ? 'Markdown 导入' : parsed.source,
        statement: parsed.statement,
        sampleInput: parsed.sampleInput,
        sampleOutput: parsed.sampleOutput,
      })
      onOpenChange(false)
      setRawText('')
      setError('')
      return
    }

    if (!title.trim()) {
      setError('请输入题目标题')
      return
    }

    onCreate({
      title: title.trim(),
      difficulty,
      tags: manualTags,
      source: source.trim() || '自定义',
      statement: statement.trim(),
      sampleInput: sampleIn.trim(),
      sampleOutput: sampleOut.trim(),
    })
    onOpenChange(false)
    setTitle('')
    setStatement('')
    setSampleIn('')
    setSampleOut('')
    setError('')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>新建或导入题目</DialogTitle>
          <DialogDescription>支持手动填写、Markdown 模板或粘贴网页题面自动拆解。</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3.5">
          <SegmentedControl
            aria-label="选择导入方式"
            value={mode}
            onValueChange={(v) => {
              setMode(v as ImportMode)
              setError('')
            }}
            fullWidth
            items={[
              { value: 'manual', label: '手动录入' },
              { value: 'markdown', label: 'Markdown 导入' },
              { value: 'smart', label: '文本拆解' },
            ]}
          />

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label htmlFor="imp-diff" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                难度
              </label>
              <Select
                id="imp-diff"
                aria-label="导入难度"
                value={difficulty}
                onValueChange={(v) => setDifficulty(v as Difficulty)}
                items={[
                  { value: '简单', label: '简单' },
                  { value: '中等', label: '中等' },
                  { value: '困难', label: '困难' },
                ]}
                className="w-full"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="imp-tags" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                标签（逗号分隔）
              </label>
              <Input id="imp-tags" value={tagsText} onChange={(e) => setTagsText(e.target.value)} />
            </div>
          </div>

          {mode === 'manual' && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label htmlFor="imp-title" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                    题目标题
                  </label>
                  <Input
                    id="imp-title"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value)
                      setError('')
                    }}
                    placeholder="例如：合并区间"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="imp-source" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                    来源
                  </label>
                  <Input
                    id="imp-source"
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    placeholder="LeetCode / Codeforces"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label htmlFor="imp-stmt" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                  题面描述
                </label>
                <Textarea
                  id="imp-stmt"
                  rows={3}
                  value={statement}
                  onChange={(e) => setStatement(e.target.value)}
                  placeholder="支持 Markdown 与 LaTeX 公式"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label htmlFor="imp-in" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                    样例输入
                  </label>
                  <Input id="imp-in" value={sampleIn} onChange={(e) => setSampleIn(e.target.value)} placeholder="nums = [1, 2]" />
                </div>
                <div className="space-y-1">
                  <label htmlFor="imp-out" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                    样例输出
                  </label>
                  <Input id="imp-out" value={sampleOut} onChange={(e) => setSampleOut(e.target.value)} placeholder="3" />
                </div>
              </div>
            </div>
          )}

          {mode === 'markdown' && (
            <div className="space-y-1">
              <label htmlFor="imp-md" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                Markdown 题面
              </label>
              <Textarea
                id="imp-md"
                rows={6}
                value={mdText}
                onChange={(e) => setMdText(e.target.value)}
                className="font-mono text-[length:var(--text-xs)]"
              />
            </div>
          )}

          {mode === 'smart' && (
            <div className="space-y-1">
              <label htmlFor="imp-raw" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                粘贴题目文本
              </label>
              <Textarea
                id="imp-raw"
                rows={6}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="粘贴完整题面，将自动提取标题、样例输入输出与关键词标签…"
              />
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
            导入题库
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function EditProblemDialog({
  open,
  onOpenChange,
  problem,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  problem: ProblemEntry
  onSave: (patch: Partial<ProblemEntry>) => void
}) {
  const [title, setTitle] = useState(problem.title)
  const [source, setSource] = useState(problem.source)
  const [statement, setStatement] = useState(problem.statement)
  const [ioSpec, setIoSpec] = useState(problem.ioSpec)
  const [ideaNote, setIdeaNote] = useState(problem.ideaNote)

  useEffect(() => {
    if (open) {
      setTitle(problem.title)
      setSource(problem.source)
      setStatement(problem.statement)
      setIoSpec(problem.ioSpec)
      setIdeaNote(problem.ideaNote)
    }
  }, [open, problem])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>编辑题目 #{problem.id}</DialogTitle>
          <DialogDescription>修改题面、来源或个人解题备忘，立即同步到本地题库。</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label htmlFor="edit-p-title" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                标题
              </label>
              <Input id="edit-p-title" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label htmlFor="edit-p-source" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                来源
              </label>
              <Input id="edit-p-source" value={source} onChange={(e) => setSource(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="edit-p-stmt" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
              题面描述
            </label>
            <Textarea id="edit-p-stmt" rows={4} value={statement} onChange={(e) => setStatement(e.target.value)} />
          </div>
          <div className="space-y-1">
            <label htmlFor="edit-p-io" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
              输入输出说明
            </label>
            <Input id="edit-p-io" value={ioSpec} onChange={(e) => setIoSpec(e.target.value)} />
          </div>
          <div className="space-y-1">
            <label htmlFor="edit-p-idea" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
              解题思路
            </label>
            <Input id="edit-p-idea" value={ideaNote} onChange={(e) => setIdeaNote(e.target.value)} />
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              onSave({
                title: title.trim() || problem.title,
                source: source.trim() || problem.source,
                statement: statement.trim() || problem.statement,
                ioSpec: ioSpec.trim(),
                ideaNote: ideaNote.trim(),
              })
              onOpenChange(false)
            }}
          >
            保存修改
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function AddSolutionDialog({
  open,
  onOpenChange,
  initialSolution,
  onAdd,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialSolution?: { id: string; title: string; time: string; space: string; code: string } | null
  onAdd: (title: string, time: string, space: string, code: string) => void
}) {
  const [title, setTitle] = useState('')
  const [time, setTime] = useState('O(n)')
  const [space, setSpace] = useState('O(n)')
  const [code, setCode] = useState('')

  useEffect(() => {
    if (open) {
      setTitle(initialSolution?.title ?? '')
      setTime(initialSolution?.time ?? 'O(n)')
      setSpace(initialSolution?.space ?? 'O(n)')
      setCode(initialSolution?.code ?? '')
    }
  }, [open, initialSolution])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{initialSolution ? '编辑解法' : '记录新解法'}</DialogTitle>
          <DialogDescription>保存不同思路的实现与复杂度，便于横向比较复习。</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <label htmlFor="sol-title" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                解法名称
              </label>
              <Input id="sol-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="哈希表一遍扫描" />
            </div>
            <div className="space-y-1">
              <label htmlFor="sol-time" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                时间复杂度
              </label>
              <Input id="sol-time" value={time} onChange={(e) => setTime(e.target.value)} placeholder="O(n)" />
            </div>
            <div className="space-y-1">
              <label htmlFor="sol-space" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                空间复杂度
              </label>
              <Input id="sol-space" value={space} onChange={(e) => setSpace(e.target.value)} placeholder="O(1)" />
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="sol-code" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
              源码
            </label>
            <Textarea
              id="sol-code"
              rows={6}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="粘贴解法源码…"
              className="font-mono text-[length:var(--text-xs)]"
            />
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            variant="primary"
            disabled={!code.trim()}
            onClick={() => {
              if (!code.trim()) return
              onAdd(title.trim() || '自定义解法', time.trim() || '—', space.trim() || '—', code)
              onOpenChange(false)
            }}
          >
            {initialSolution ? '保存修改' : '保存解法'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
