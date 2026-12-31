import { Suspense, lazy, memo, useState } from 'react'
import { Send, Sparkles, X } from 'lucide-react'
import { runAiAssist } from '../../services/ai'
import type { AiAssistResponse, AiTaskKind } from '../../services/types'
import { useConfigStore } from '../../stores/useConfigStore'
import { useIdeStore } from '../../stores/useIdeStore'

const LazyMarkdownView = lazy(() => import('../MarkdownView'))

export const AiDrawer = memo(function AiDrawer() {
  const open = useIdeStore((s) => s.aiOpen)
  const setOpen = useIdeStore((s) => s.setAiOpen)
  const openTabs = useIdeStore((s) => s.openTabs)
  const activeTabId = useIdeStore((s) => s.activeTabId)
  const files = useIdeStore((s) => s.files)
  const problems = useIdeStore((s) => s.problems)
  const cursorLine = useIdeStore((s) => s.cursorLine)
  const lastRunByRefId = useIdeStore((s) => s.lastRunByRefId)

  const config = useConfigStore((s) => s.config)

  const [loading, setLoading] = useState(false)
  const [question, setQuestion] = useState('')
  const [result, setResult] = useState<AiAssistResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (!open) return null

  const activeTab = openTabs.find((t) => t.id === activeTabId)
  const activeFile = activeTab?.kind === 'file' ? files.find((f) => f.id === activeTab.refId) : null
  const activeProblem =
    activeTab?.kind === 'problem' ? problems.find((p) => p.id === activeTab.refId) : null
  const lastRun = activeTab ? (lastRunByRefId[activeTab.refId] ?? null) : null

  const invoke = async (task: AiTaskKind, customQ?: string) => {
    setLoading(true)
    setError(null)
    try {
      const res = await runAiAssist(
        {
          task,
          title: activeProblem ? `#${activeProblem.code} ${activeProblem.title}` : activeFile?.name,
          language: activeProblem?.language ?? activeFile?.language ?? 'cpp',
          statement: activeProblem?.statement,
          code: activeProblem?.solutionCode ?? activeFile?.content ?? '',
          selectedLine: cursorLine,
          lastStderr: lastRun?.stderr || undefined,
          failedCase: activeProblem?.cases.find((c) => c.status === 'fail'),
          question: customQ,
        },
        config.ai,
        {
          localApiBaseUrl: config.backend.apiBaseUrl,
          localApiToken: config.backend.apiToken,
        },
      )
      setResult(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI 请求失败')
    } finally {
      setLoading(false)
    }
  }

  return (
    <aside
      aria-label="AI 助手"
      className="flex w-[320px] shrink-0 flex-col border-l border-[var(--border)] bg-[var(--card)]"
    >
      <div className="flex h-[34px] shrink-0 items-center justify-between border-b border-[var(--border)] px-3">
        <span className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--ink)]">
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
          <span>AI 助手</span>
        </span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="关闭 AI 助手"
          className="flex h-6 w-6 items-center justify-center rounded text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* 3 crisp quick triggers */}
      <div className="grid grid-cols-3 gap-1 border-b border-[var(--border)] p-2">
        {(
          [
            ['walkthrough', '逻辑走查'],
            ['diagnose', '报错诊断'],
            ['complexity', '复杂度优化'],
          ] as const
        ).map(([task, label]) => (
          <button
            key={task}
            type="button"
            disabled={loading}
            onClick={() => void invoke(task)}
            className="h-[26px] rounded-[6px] border border-[var(--border)] bg-[var(--group)] text-[11.5px] text-[var(--ink-2)] hover:border-[var(--accent)] hover:text-[var(--ink)] disabled:opacity-50 cursor-pointer"
          >
            {label}
          </button>
        ))}
      </div>

      {/* Output area */}
      <div className="flex-1 overflow-y-auto px-3 py-2.5 text-[12.5px]">
        {loading && <p className="text-[var(--muted)]">正在分析当前代码…</p>}
        {error && <p className="text-[var(--bad)]">{error}</p>}
        {!loading && !error && result && (
          <div className="space-y-2">
            <div className="text-[11px] font-medium text-[var(--muted)]">{result.title}</div>
            <Suspense fallback={<div className="fc-prose whitespace-pre-wrap">{result.markdown}</div>}>
              <LazyMarkdownView content={result.markdown} />
            </Suspense>
          </div>
        )}
        {!loading && !error && !result && (
          <p className="text-[12px] text-[var(--dim)] leading-relaxed">
            点上方快捷按钮对当前代码进行逻辑走查、定位报错或分析复杂度，也可以在下方直接提问。
          </p>
        )}
      </div>

      {/* Ask input */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!question.trim() || loading) return
          const q = question.trim()
          setQuestion('')
          void invoke('ask', q)
        }}
        className="flex items-center gap-1.5 border-t border-[var(--border)] p-2"
      >
        <input
          aria-label="向 AI 助手提问"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="针对当前代码提问…"
          className="h-[28px] flex-1 rounded-[6px] border border-[var(--control-border)] bg-[var(--group)] px-2.5 text-[12px] text-[var(--ink)] placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          aria-label="发送问题"
          className="flex h-[28px] w-[28px] items-center justify-center rounded-[6px] bg-[var(--accent-fill)] text-[var(--on-accent)] disabled:opacity-40 cursor-pointer"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </aside>
  )
})
