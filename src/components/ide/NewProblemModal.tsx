import { useEffect, useId, useRef, useState } from 'react'
import { Sparkles, X } from 'lucide-react'
import { parseProblemWithAi } from '../../services/ai'
import { useConfigStore } from '../../stores/useConfigStore'
import { useIdeStore } from '../../stores/useIdeStore'
import type { Difficulty, LanguageId } from '../../types/ide'
import { WincModalShell } from './WincModalShell'

export function NewProblemModal({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const createProblem = useIdeStore((s) => s.createProblem)
  const config = useConfigStore((s) => s.config)

  const [rawPaste, setRawPaste] = useState('')
  const [parsing, setParsing] = useState(false)
  const [parseError, setParseError] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [difficulty, setDifficulty] = useState<Difficulty>('中等')
  const [language, setLanguage] = useState<LanguageId>('cpp')
  const [source, setSource] = useState('LeetCode')
  const [tagsText, setTagsText] = useState('算法')
  const [statement, setStatement] = useState('')
  const [sampleInput, setSampleInput] = useState('')
  const [sampleOutput, setSampleOutput] = useState('')
  const pasteRef = useRef<HTMLTextAreaElement>(null)
  const pasteId = useId()

  useEffect(() => {
    if (!open) {
      setParseError(null)
    }
  }, [open])

  const handleParse = async () => {
    if (!rawPaste.trim()) return
    setParsing(true)
    setParseError(null)
    try {
      const draft = await parseProblemWithAi(rawPaste, config.ai, {
        backendMode: config.backend.mode,
        localApiBaseUrl: config.backend.mode === 'api-server' ? config.backend.apiBaseUrl : undefined,
        localApiToken: config.backend.mode === 'api-server' ? config.backend.apiToken : undefined,
      })
      setTitle(draft.title)
      setDifficulty(draft.difficulty)
      setSource(draft.source)
      setTagsText(draft.tags.join(', '))
      setStatement(draft.statement)
      setSampleInput(draft.sampleInput)
      setSampleOutput(draft.sampleOutput)
      if (draft.aiError) {
        setParseError(draft.aiError)
      }
    } catch (err) {
      setParseError(err instanceof Error ? err.message : '拆解题面失败，请检查内容或 AI 配置后重试')
    } finally {
      setParsing(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    createProblem({
      title,
      difficulty,
      language,
      source,
      tags: tagsText
        .split(/[,，/\s]+/)
        .map((t) => t.trim())
        .filter(Boolean),
      statement,
      sampleInput,
      sampleOutput,
    })
    setRawPaste('')
    setTitle('')
    setStatement('')
    setSampleInput('')
    setSampleOutput('')
    onClose()
  }

  return (
    <WincModalShell
      open={open}
      onClose={onClose}
      ariaLabel="新建题目"
      initialFocusRef={pasteRef}
      panelClassName="flex max-h-[86vh] w-[560px] max-w-full flex-col"
    >
        <div className="flex h-[40px] shrink-0 items-center justify-between border-b border-[var(--border)] px-4">
          <h2 className="text-[13.5px] font-semibold text-[var(--ink)]">新建题目 / AI 粘贴建题</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="flex h-6 w-6 items-center justify-center rounded-[6px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-3 overflow-y-auto p-4 text-[12px]">
          {/* Smart paste box */}
          <div className="rounded-[8px] border border-[var(--border)] bg-[var(--group)] p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={pasteId} className="text-[11.5px] font-medium text-[var(--ink)]">
                粘贴题面文本（自动拆出标题、题干、标签与样例）
              </label>
              <button
                type="button"
                disabled={parsing || !rawPaste.trim()}
                onClick={() => void handleParse()}
                className="flex min-h-[24px] shrink-0 items-center gap-1 rounded-[5px] bg-[var(--accent-soft)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--accent)] disabled:opacity-40 cursor-pointer"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>{parsing ? '拆解中…' : '一键拆解'}</span>
              </button>
            </div>
            <textarea
              id={pasteId}
              ref={pasteRef}
              rows={3}
              value={rawPaste}
              onChange={(e) => setRawPaste(e.target.value)}
              placeholder="直接粘贴来自 LeetCode / Codeforces / 洛谷的题目描述与示例…"
              className="w-full resize-none rounded-[6px] border border-[var(--control-border)] bg-[var(--card)] p-2 text-[12px] text-[var(--ink)] placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus:outline-none"
            />
            {parseError && (
              <p role="alert" className="text-[11.5px] text-[var(--bad)]">
                {parseError}
              </p>
            )}
          </div>

          <div className="grid grid-cols-[1fr_92px_96px] gap-2">
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--muted)]">标题 *</span>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：合并区间"
                className="h-[28px] w-full rounded-[6px] border border-[var(--control-border)] bg-[var(--card)] px-2.5 text-[12.5px] text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--muted)]">难度</span>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                className="h-[28px] w-full rounded-[6px] border border-[var(--control-border)] bg-[var(--card)] px-2 text-[12px] text-[var(--ink)]"
              >
                <option value="简单">简单</option>
                <option value="中等">中等</option>
                <option value="困难">困难</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--muted)]">默认语言</span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageId)}
                className="h-[28px] w-full rounded-[6px] border border-[var(--control-border)] bg-[var(--card)] px-2 text-[12px] text-[var(--ink)]"
              >
                <option value="cpp">C++</option>
                <option value="python">Python</option>
                <option value="typescript">TypeScript</option>
                <option value="go">Go</option>
                <option value="rust">Rust</option>
                <option value="java">Java</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--muted)]">标签（逗号分隔）</span>
              <input
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                className="h-[28px] w-full rounded-[6px] border border-[var(--control-border)] bg-[var(--card)] px-2.5 text-[12px] text-[var(--ink)] focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--muted)]">来源</span>
              <input
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="h-[28px] w-full rounded-[6px] border border-[var(--control-border)] bg-[var(--card)] px-2.5 text-[12px] text-[var(--ink)] focus:outline-none"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] text-[var(--muted)]">题面 Markdown</span>
            <textarea
              rows={4}
              value={statement}
              onChange={(e) => setStatement(e.target.value)}
              placeholder="支持 Markdown 与 KaTeX 数学公式…"
              className="w-full resize-none rounded-[6px] border border-[var(--control-border)] bg-[var(--card)] p-2 font-mono text-[12px] text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--muted)]">初始样例输入</span>
              <input
                value={sampleInput}
                onChange={(e) => setSampleInput(e.target.value)}
                className="h-[28px] w-full rounded-[6px] border border-[var(--control-border)] bg-[var(--card)] px-2 font-mono text-[12px] text-[var(--ink)]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--muted)]">期望输出</span>
              <input
                value={sampleOutput}
                onChange={(e) => setSampleOutput(e.target.value)}
                className="h-[28px] w-full rounded-[6px] border border-[var(--control-border)] bg-[var(--card)] px-2 font-mono text-[12px] text-[var(--ink)]"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-[28px] rounded-[6px] px-3 text-[12px] text-[var(--muted)] hover:bg-[var(--hover)] cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="h-[28px] rounded-[6px] bg-[var(--accent-fill)] px-3.5 text-[12px] font-medium text-[var(--on-accent)] hover:opacity-90 cursor-pointer"
            >
              创建并打开编码台
            </button>
          </div>
        </form>
    </WincModalShell>
  )
}
