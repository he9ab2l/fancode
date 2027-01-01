import { Suspense, lazy, memo, useEffect, useId, useRef, useState } from 'react'
import { Send, Sparkles, Square, X } from 'lucide-react'
import { runAiAssist } from '../../services/ai'
import type { AiAssistResponse, AiTaskKind } from '../../services/types'
import { useConfigStore } from '../../stores/useConfigStore'
import { useIdeStore } from '../../stores/useIdeStore'
import { useDrawerFocus } from './WincModalShell'

const LazyMarkdownView = lazy(() => import('../MarkdownView'))

interface TabAiState {
  loading: boolean
  question: string
  result: AiAssistResponse | null
  error: string | null
}

const EMPTY_TAB_STATE: TabAiState = {
  loading: false,
  question: '',
  result: null,
  error: null,
}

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

  const [stateByTab, setStateByTab] = useState<Record<string, TabAiState>>({})
  const controllersRef = useRef<Map<string, { controller: AbortController; reqId: number }>>(new Map())
  const nextReqIdRef = useRef(0)
  const drawerRef = useRef<HTMLElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const questionId = useId()

  useDrawerFocus({
    open,
    onClose: () => setOpen(false),
    containerRef: drawerRef,
    initialFocusRef: inputRef,
  })

  // Abort all active requests on unmount
  useEffect(() => {
    const controllers = controllersRef.current
    return () => {
      for (const entry of controllers.values()) {
        entry.controller.abort()
      }
      controllers.clear()
    }
  }, [])

  // Abort and prune state for tabs that have been closed
  useEffect(() => {
    const openIds = new Set(openTabs.map((t) => t.id))
    const controllers = controllersRef.current
    for (const [tabId, entry] of controllers.entries()) {
      if (tabId !== '__none__' && !openIds.has(tabId)) {
        controllers.delete(tabId)
        entry.controller.abort()
      }
    }
    setStateByTab((prev) => {
      let changed = false
      const next: Record<string, TabAiState> = {}
      for (const [tabId, st] of Object.entries(prev)) {
        if (tabId === '__none__' || openIds.has(tabId)) {
          next[tabId] = st
        } else {
          changed = true
        }
      }
      return changed ? next : prev
    })
  }, [openTabs])

  if (!open) return null

  const activeTab = openTabs.find((t) => t.id === activeTabId) ?? null
  const tabKey = activeTab?.id ?? '__none__'
  const tabState = stateByTab[tabKey] ?? EMPTY_TAB_STATE

  const activeFile = activeTab?.kind === 'file' ? files.find((f) => f.id === activeTab.refId) ?? null : null
  const activeProblem =
    activeTab?.kind === 'problem' ? problems.find((p) => p.id === activeTab.refId) ?? null : null
  const isCodeTarget = Boolean(activeProblem || activeFile)
  const targetLabel = activeProblem
    ? `#${activeProblem.code} ${activeProblem.title}`
    : activeFile
      ? activeFile.name
      : null
  const lastRun = activeTab && isCodeTarget ? (lastRunByRefId[activeTab.refId] ?? null) : null

  const updateTabState = (key: string, updater: (cur: TabAiState) => TabAiState) => {
    setStateByTab((prev) => ({
      ...prev,
      [key]: updater(prev[key] ?? EMPTY_TAB_STATE),
    }))
  }

  const cancelRequest = (key: string) => {
    const active = controllersRef.current.get(key)
    if (active) {
      controllersRef.current.delete(key)
      active.controller.abort()
    }
    updateTabState(key, (cur) => ({
      ...cur,
      loading: false,
      error: '已取消本次 AI 请求。可修改问题后重试。',
    }))
  }

  const invoke = async (task: AiTaskKind, customQ?: string) => {
    if (task !== 'ask' && !isCodeTarget) return

    const key = tabKey
    const prevActive = controllersRef.current.get(key)
    if (prevActive) {
      controllersRef.current.delete(key)
      prevActive.controller.abort()
    }

    const controller = new AbortController()
    const reqId = ++nextReqIdRef.current
    controllersRef.current.set(key, { controller, reqId })

    updateTabState(key, (cur) => ({
      ...cur,
      loading: true,
      error: null,
    }))

    try {
      const res = await runAiAssist(
        {
          task,
          title: targetLabel ?? undefined,
          language: isCodeTarget ? (activeProblem?.language ?? activeFile?.language) : undefined,
          statement: activeProblem?.statement,
          code: isCodeTarget ? (activeProblem?.solutionCode ?? activeFile?.content ?? '') : undefined,
          selectedLine: isCodeTarget ? cursorLine : undefined,
          lastStderr: lastRun?.stderr || undefined,
          failedCase: activeProblem?.cases.find((c) => c.status === 'fail'),
          question: customQ,
        },
        config.ai,
        {
          signal: controller.signal,
          backendMode: config.backend.mode,
          localApiBaseUrl: config.backend.mode === 'api-server' ? config.backend.apiBaseUrl : undefined,
          localApiToken: config.backend.mode === 'api-server' ? config.backend.apiToken : undefined,
        },
      )

      const currentEntry = controllersRef.current.get(key)
      if (!currentEntry || currentEntry.reqId !== reqId || controller.signal.aborted) {
        return
      }
      controllersRef.current.delete(key)

      updateTabState(key, (cur) => ({
        ...cur,
        loading: false,
        error: null,
        result: res,
        question: task === 'ask' ? '' : cur.question,
      }))
    } catch (err) {
      const currentEntry = controllersRef.current.get(key)
      if (!currentEntry || currentEntry.reqId !== reqId || controller.signal.aborted) {
        return
      }
      controllersRef.current.delete(key)

      updateTabState(key, (cur) => ({
        ...cur,
        loading: false,
        error:
          err instanceof Error
            ? err.message
            : 'AI 请求失败。请前往右下角「设置 → AI 助手接口」检查配置后重试。',
      }))
    }
  }

  return (
    <aside
      ref={drawerRef}
      tabIndex={-1}
      aria-label="AI 助手"
      className="flex max-h-[48vh] w-full shrink-0 flex-col border-t border-[var(--border)] bg-[var(--card)] focus:outline-none md:max-h-none md:w-[320px] md:border-l md:border-t-0"
    >
      <div className="flex h-[34px] shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] px-3">
        <div className="flex min-w-0 items-center gap-1.5 text-[12px]">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
          <span className="shrink-0 font-medium text-[var(--ink)]">AI 助手</span>
          {targetLabel && (
            <span
              className="truncate text-[11.5px] text-[var(--muted)]"
              title={targetLabel}
            >
              · {targetLabel}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="关闭 AI 助手"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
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
            disabled={tabState.loading || !isCodeTarget}
            title={!isCodeTarget ? '请先切换到代码文件或题目标签' : undefined}
            onClick={() => void invoke(task)}
            className="h-[26px] rounded-[6px] border border-[var(--control-border)] bg-[var(--group)] text-[11.5px] text-[var(--ink-2)] hover:border-[var(--accent)] hover:text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            {label}
          </button>
        ))}
      </div>

      {/* Output area */}
      <div className="flex-1 overflow-y-auto px-3 py-2.5 text-[12.5px]">
        {tabState.loading && (
          <p className="text-[var(--muted)]" role="status" aria-live="polite">
            {isCodeTarget ? '正在分析当前代码…' : '正在等待 AI 回复…'}
          </p>
        )}
        {!tabState.loading && tabState.error && (
          <p className="text-[var(--bad)] leading-relaxed" role="alert">
            {tabState.error}
          </p>
        )}
        {!tabState.loading && !tabState.error && tabState.result && (
          <div className="space-y-2">
            <div className="text-[11px] font-medium text-[var(--muted)]">{tabState.result.title}</div>
            <Suspense fallback={<div className="fc-prose whitespace-pre-wrap">{tabState.result.markdown}</div>}>
              <LazyMarkdownView content={tabState.result.markdown} />
            </Suspense>
          </div>
        )}
        {!tabState.loading && !tabState.error && !tabState.result && (
          <p className="text-[12px] text-[var(--dim)] leading-relaxed">
            {isCodeTarget
              ? '点上方快捷按钮对当前代码进行逻辑走查、定位报错或分析复杂度，也可以在下方直接提问。'
              : '当前标签不是代码文件或题目，代码快捷分析已禁用。请先切换到代码文件或题目标签，或在下方直接提问。'}
          </p>
        )}
      </div>

      {/* Ask input */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!tabState.question.trim() || tabState.loading) return
          const q = tabState.question.trim()
          void invoke('ask', q)
        }}
        className="flex items-center gap-1.5 border-t border-[var(--border)] p-2"
      >
        <label htmlFor={questionId} className="sr-only">
          向 AI 助手提问
        </label>
        <input
          ref={inputRef}
          id={questionId}
          aria-label="向 AI 助手提问"
          value={tabState.question}
          onChange={(e) =>
            updateTabState(tabKey, (cur) => ({
              ...cur,
              question: e.target.value,
            }))
          }
          placeholder={isCodeTarget ? '针对当前代码提问…' : '向 AI 直接提问…'}
          className="h-[28px] flex-1 rounded-[6px] border border-[var(--control-border)] bg-[var(--group)] px-2.5 text-[12px] text-[var(--ink)] placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
        />
        {tabState.loading ? (
          <button
            type="button"
            onClick={() => cancelRequest(tabKey)}
            aria-label="停止请求"
            title="停止当前 AI 请求"
            className="flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-[6px] bg-[var(--bad)] text-[var(--on-accent)] hover:opacity-90 cursor-pointer"
          >
            <Square className="h-3 w-3 fill-current" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!tabState.question.trim()}
            aria-label="发送问题"
            className="flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-[6px] bg-[var(--accent-fill)] text-[var(--on-accent)] disabled:opacity-40 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </form>
    </aside>
  )
})
