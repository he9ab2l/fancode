import { memo, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Loader2,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { useIdeStore } from '../../stores/useIdeStore'
import { isTabRunnable } from '../../types/ide'
import { useDrawerFocus } from './WincModalShell'

export const RunnerDrawer = memo(function RunnerDrawer() {
  const open = useIdeStore((s) => s.runnerOpen)
  const setOpen = useIdeStore((s) => s.setRunnerOpen)
  const runnerTabId = useIdeStore((s) => s.runnerTabId)
  const openTabs = useIdeStore((s) => s.openTabs)
  const activeTabId = useIdeStore((s) => s.activeTabId)
  const files = useIdeStore((s) => s.files)
  const problems = useIdeStore((s) => s.problems)
  const lastRunByRefId = useIdeStore((s) => s.lastRunByRefId)
  const running = useIdeStore((s) => s.running)
  const stdinDraft = useIdeStore((s) => s.stdinDraft)
  const setStdinDraft = useIdeStore((s) => s.setStdinDraft)
  const runActiveCode = useIdeStore((s) => s.runActiveCode)
  const addTestCase = useIdeStore((s) => s.addTestCase)
  const deleteTestCase = useIdeStore((s) => s.deleteTestCase)

  const [tab, setTab] = useState<'cases' | 'io' | 'diag'>('cases')
  const [adding, setAdding] = useState(false)
  const [newIn, setNewIn] = useState('')
  const [newExp, setNewExp] = useState('')
  const [expandedCaseIds, setExpandedCaseIds] = useState<Record<string, boolean>>({})
  const drawerRef = useRef<HTMLElement>(null)

  useDrawerFocus({
    open,
    onClose: () => setOpen(false),
    containerRef: drawerRef,
  })

  if (!open) return null

  const targetTab =
    (runnerTabId ? openTabs.find((t) => t.id === runnerTabId) : null) ??
    openTabs.find((t) => t.id === activeTabId) ??
    null
  const activeProblem =
    targetTab?.kind === 'problem' ? problems.find((p) => p.id === targetTab.refId) : null
  const activeFile =
    targetTab?.kind === 'file' ? files.find((f) => f.id === targetTab.refId) : null
  const canRun = isTabRunnable(targetTab, files, problems)
  const lastRun = targetTab && canRun ? (lastRunByRefId[targetTab.refId] ?? null) : null
  const isShowingSplitTarget = Boolean(targetTab && targetTab.id !== activeTabId)
  const targetLabel = activeProblem
    ? `#${activeProblem.code} ${activeProblem.title}`
    : activeFile?.name ?? null
  const diags = lastRun?.diagnostics ?? []
  const hasStdout = Boolean(lastRun?.stdout)
  const hasStderr = Boolean(lastRun?.stderr)
  const canSubmitCase = Boolean(newIn.trim() || newExp.trim())

  const isRunFailure = Boolean(
    lastRun &&
      lastRun.verified &&
      (!lastRun.compileOk || lastRun.timedOut || lastRun.runOk === false),
  )

  const statusBadge = (() => {
    if (!lastRun) return null
    if (!lastRun.verified) {
      return { text: '静态预检', tone: 'text-[var(--muted)]' }
    }
    if (!lastRun.compileOk) {
      return { text: '运行 / 编译失败', tone: 'text-[var(--bad)]' }
    }
    if (lastRun.total > 0) {
      return {
        text: `${lastRun.passed}/${lastRun.total} · ${lastRun.ms}ms`,
        tone: lastRun.passed === lastRun.total ? 'text-[var(--ok)]' : 'text-[var(--bad)]',
      }
    }
    if (lastRun.timedOut) {
      return { text: `运行超时 · ${lastRun.ms}ms`, tone: 'text-[var(--bad)]' }
    }
    if (lastRun.runOk === false) {
      return { text: `运行错误 · ${lastRun.ms}ms`, tone: 'text-[var(--bad)]' }
    }
    return { text: `运行通过 · ${lastRun.ms}ms`, tone: 'text-[var(--ok)]' }
  })()

  const toggleCaseExpanded = (caseId: string) => {
    setExpandedCaseIds((prev) => ({ ...prev, [caseId]: !prev[caseId] }))
  }

  return (
    <section
      ref={drawerRef}
      tabIndex={-1}
      aria-label="运行与测试输出"
      className="flex h-[216px] shrink-0 flex-col border-t border-[var(--border)] bg-[var(--card)] focus:outline-none"
    >
      {/* Compact 30px drawer header */}
      <div className="flex h-[30px] shrink-0 items-center justify-between border-b border-[var(--border)] px-3 text-[11.5px]">
        {canRun ? (
          <div role="tablist" aria-label="输出抽屉标签" className="flex items-center gap-1">
            {activeProblem && (
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'cases'}
                onClick={() => setTab('cases')}
                className={cn(
                  'min-h-[24px] rounded-[5px] px-2 cursor-pointer',
                  tab === 'cases'
                    ? 'bg-[var(--active)] font-medium text-[var(--accent)]'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]',
                )}
              >
                测试用例 (<span className="num">{activeProblem.cases.length}</span>)
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'io' || (!activeProblem && tab === 'cases')}
              onClick={() => setTab('io')}
              className={cn(
                'min-h-[24px] rounded-[5px] px-2 cursor-pointer',
                tab === 'io' || (!activeProblem && tab === 'cases')
                  ? 'bg-[var(--active)] font-medium text-[var(--accent)]'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]',
              )}
            >
              输入与输出
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'diag'}
              onClick={() => setTab('diag')}
              className={cn(
                'min-h-[24px] rounded-[5px] px-2 cursor-pointer',
                tab === 'diag'
                  ? 'bg-[var(--active)] font-medium text-[var(--accent)]'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]',
              )}
            >
              诊断 (<span className="num">{diags.length}</span>)
            </button>
            {isShowingSplitTarget && targetLabel && (
              <span className="ml-1 truncate rounded-[4px] bg-[var(--group)] px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--muted)]">
                分栏 · {targetLabel}
              </span>
            )}
          </div>
        ) : (
          <span className="font-medium text-[var(--muted)]">运行输出</span>
        )}

        <div className="flex items-center gap-2">
          {canRun && running ? (
            <span
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--accent)]"
            >
              <Loader2
                aria-hidden="true"
                className="h-3 w-3 shrink-0 animate-spin motion-reduce:animate-none"
              />
              <span>运行中…</span>
            </span>
          ) : (
            canRun &&
            statusBadge && (
              <span className={cn('font-mono text-[11px] num', statusBadge.tone)}>
                {statusBadge.text}
              </span>
            )
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="收起输出面板"
            className="flex h-6 w-6 min-h-[24px] min-w-[24px] items-center justify-center rounded text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="h-3.5 w-3.5 shrink-0" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-3 py-2 text-[12px]">
        {!canRun ? (
          <div className="flex h-full items-center justify-center px-4 text-center text-[12px] text-[var(--muted)]">
            当前标签页不支持运行，请切换到可运行的代码文件或算法题。
          </div>
        ) : (
          <>
            {running ? (
              <div
                role="status"
                aria-live="polite"
                className="mb-2 flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-soft)] px-2.5 py-1.5 text-[11.5px] text-[var(--accent)]"
              >
                <Loader2
                  aria-hidden="true"
                  className="h-3 w-3 shrink-0 animate-spin motion-reduce:animate-none"
                />
                <span>运行中… 正在编译并执行当前代码</span>
              </div>
            ) : (
              lastRun?.notice && (
                <div
                  role={isRunFailure ? 'alert' : 'status'}
                  className={cn(
                    'mb-2 rounded-[6px] px-2.5 py-1.5 text-[11.5px]',
                    isRunFailure
                      ? 'bg-[var(--bad-soft)] text-[var(--bad)]'
                      : 'bg-[var(--group)] text-[var(--muted)]',
                  )}
                >
                  {lastRun.notice}
                </div>
              )
            )}

            {activeProblem && tab === 'cases' && (
              <div className="space-y-1.5">
                {activeProblem.cases.map((c) => {
                  const isExpanded = Boolean(expandedCaseIds[c.id])
                  return (
                    <div
                      key={c.id}
                      className="flex items-start justify-between gap-2 rounded-[6px] border border-[var(--border)] bg-[var(--group)] px-2.5 py-1.5"
                    >
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() => toggleCaseExpanded(c.id)}
                          className="w-full space-y-0.5 text-left cursor-pointer rounded-[4px] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                        >
                          <div className="flex items-center gap-1.5">
                            {isExpanded ? (
                              <ChevronDown
                                aria-hidden="true"
                                className="h-3 w-3 shrink-0 text-[var(--dim)]"
                              />
                            ) : (
                              <ChevronRight
                                aria-hidden="true"
                                className="h-3 w-3 shrink-0 text-[var(--dim)]"
                              />
                            )}
                            {c.status === 'pass' ? (
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-[4px] bg-[var(--ok-soft)] px-1.5 py-0.5 text-[11px] font-medium leading-none text-[var(--ok)]">
                                <CheckCircle2 aria-hidden="true" className="h-3 w-3 shrink-0" />
                                <span>通过</span>
                              </span>
                            ) : c.status === 'fail' ? (
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-[4px] bg-[var(--bad-soft)] px-1.5 py-0.5 text-[11px] font-medium leading-none text-[var(--bad)]">
                                <AlertCircle aria-hidden="true" className="h-3 w-3 shrink-0" />
                                <span>失败</span>
                              </span>
                            ) : null}
                            <span className="font-medium text-[var(--ink)]">{c.name}</span>
                            {typeof c.ms === 'number' && c.ms > 0 && (
                              <span className="font-mono text-[11px] text-[var(--dim)] num">
                                {c.ms}ms
                              </span>
                            )}
                          </div>
                          {!isExpanded && (
                            <div className="grid grid-cols-1 gap-1 pl-4 font-mono text-[11.5px] text-[var(--muted)] sm:grid-cols-3">
                              <div className="truncate">输入: {c.input || '—'}</div>
                              <div className="truncate">期望: {c.expect || '—'}</div>
                              <div className="truncate">实际: {c.actual ?? '—'}</div>
                            </div>
                          )}
                        </button>

                        {isExpanded && (
                          <div className="mt-2 grid grid-cols-1 gap-2 pl-4 sm:grid-cols-3">
                            <div className="min-w-0">
                              <div className="mb-0.5 text-[10.5px] font-medium text-[var(--dim)]">
                                输入
                              </div>
                              <pre className="max-h-32 overflow-auto rounded-[5px] bg-[var(--card)] px-2 py-1.5 font-mono text-[11.5px] whitespace-pre-wrap break-all text-[var(--ink-2)]">
                                {c.input || '—'}
                              </pre>
                            </div>
                            <div className="min-w-0">
                              <div className="mb-0.5 text-[10.5px] font-medium text-[var(--dim)]">
                                期望
                              </div>
                              <pre className="max-h-32 overflow-auto rounded-[5px] bg-[var(--card)] px-2 py-1.5 font-mono text-[11.5px] whitespace-pre-wrap break-all text-[var(--ink-2)]">
                                {c.expect || '—'}
                              </pre>
                            </div>
                            <div className="min-w-0">
                              <div className="mb-0.5 text-[10.5px] font-medium text-[var(--dim)]">
                                实际
                              </div>
                              <pre
                                className={cn(
                                  'max-h-32 overflow-auto rounded-[5px] bg-[var(--card)] px-2 py-1.5 font-mono text-[11.5px] whitespace-pre-wrap break-all',
                                  c.status === 'fail' ? 'text-[var(--bad)]' : 'text-[var(--ink-2)]',
                                )}
                              >
                                {c.actual ?? '—'}
                              </pre>
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          disabled={running}
                          onClick={() => void runActiveCode({ tabId: targetTab?.id, singleCaseId: c.id })}
                          aria-label={`单独运行 ${c.name}`}
                          title="单独运行此用例"
                          className="flex h-6 w-6 min-h-[24px] min-w-[24px] items-center justify-center rounded-[5px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] disabled:opacity-50 cursor-pointer"
                        >
                          <Play className="h-3 w-3 shrink-0" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTestCase(activeProblem.id, c.id)}
                          aria-label={`删除 ${c.name}`}
                          title="删除用例"
                          className="flex h-6 w-6 min-h-[24px] min-w-[24px] items-center justify-center rounded-[5px] text-[var(--muted)] hover:text-[var(--bad)] cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3 shrink-0" />
                        </button>
                      </div>
                    </div>
                  )
                })}

                {adding ? (
                  <div className="grid grid-cols-1 gap-1.5 rounded-[6px] border border-[var(--accent)] bg-[var(--popup)] p-2 sm:grid-cols-[1fr_1fr_auto]">
                    <textarea
                      rows={2}
                      aria-label="测试用例输入"
                      value={newIn}
                      onChange={(e) => setNewIn(e.target.value)}
                      placeholder="输入 (stdin，支持多行)"
                      className="min-h-[48px] resize-y rounded-[5px] border border-[var(--control-border)] bg-[var(--card)] p-1.5 font-mono text-[11.5px] text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
                    />
                    <textarea
                      rows={2}
                      aria-label="测试用例期望输出"
                      value={newExp}
                      onChange={(e) => setNewExp(e.target.value)}
                      placeholder="期望输出（支持多行）"
                      className="min-h-[48px] resize-y rounded-[5px] border border-[var(--control-border)] bg-[var(--card)] p-1.5 font-mono text-[11.5px] text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
                    />
                    <div className="flex items-start gap-1">
                      <button
                        type="button"
                        disabled={!canSubmitCase}
                        onClick={() => {
                          if (!canSubmitCase) return
                          addTestCase(activeProblem.id, newIn, newExp)
                          setNewIn('')
                          setNewExp('')
                          setAdding(false)
                        }}
                        className="min-h-[24px] h-[26px] rounded-[5px] bg-[var(--accent-fill)] px-2.5 text-[11.5px] text-[var(--on-accent)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        添加
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNewIn('')
                          setNewExp('')
                          setAdding(false)
                        }}
                        className="min-h-[24px] h-[26px] rounded-[5px] px-2 text-[11.5px] text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        取消
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAdding(true)}
                    className="flex min-h-[24px] items-center gap-1 rounded-[5px] px-2 text-[11.5px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    <Plus className="h-3 w-3 shrink-0" />
                    <span>添加测试用例</span>
                  </button>
                )}
              </div>
            )}

            {(tab === 'io' || (!activeProblem && tab === 'cases')) && (
              <div className="grid h-full grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="flex flex-col">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label htmlFor="runner-stdin-draft" className="text-[11px] text-[var(--muted)]">
                      自定义输入 (stdin)
                    </label>
                    <button
                      type="button"
                      disabled={running}
                      onClick={() => void runActiveCode({ tabId: targetTab?.id, mode: 'stdin', stdin: stdinDraft })}
                      className="inline-flex min-h-[24px] items-center gap-1 rounded-[5px] border border-[var(--control-border)] bg-[var(--card)] px-2 text-[11px] font-medium text-[var(--ink-2)] transition-colors hover:bg-[var(--hover)] hover:text-[var(--ink)] disabled:opacity-50 cursor-pointer"
                    >
                      <Play aria-hidden="true" className="h-3 w-3 shrink-0" />
                      <span>自定义输入运行</span>
                    </button>
                  </div>
                  <textarea
                    id="runner-stdin-draft"
                    value={stdinDraft}
                    onChange={(e) => setStdinDraft(e.target.value)}
                    placeholder="运行单个文件或自定义调试时的标准输入…"
                    className="flex-1 resize-none rounded-[6px] border border-[var(--control-border)] bg-[var(--group)] p-2 font-mono text-[11.5px] text-[var(--ink)] focus:border-[var(--accent)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                  />
                </div>
                <div className="flex flex-col">
                  <span className="mb-1 flex min-h-[24px] items-center text-[11px] text-[var(--muted)]">
                    标准输出 / 错误 {lastRun?.compileCommand ? `· ${lastRun.compileCommand}` : ''}
                  </span>
                  <div className="flex-1 space-y-2 overflow-auto rounded-[6px] border border-[var(--border)] bg-[var(--group)] p-2 font-mono text-[11.5px]">
                    {running ? (
                      <div className="flex items-center gap-1.5 text-[var(--accent)]">
                        <Loader2
                          aria-hidden="true"
                          className="h-3.5 w-3.5 shrink-0 animate-spin motion-reduce:animate-none"
                        />
                        <span>运行中…</span>
                      </div>
                    ) : hasStdout && hasStderr ? (
                      <>
                        <div>
                          <div className="mb-0.5 text-[10px] font-medium uppercase tracking-wide text-[var(--dim)]">
                            stdout
                          </div>
                          <pre className="whitespace-pre-wrap text-[var(--ink-2)]">
                            {lastRun?.stdout}
                          </pre>
                        </div>
                        <div className="border-t border-[var(--border)] pt-1.5">
                          <div className="mb-0.5 text-[10px] font-medium uppercase tracking-wide text-[var(--bad)]">
                            stderr
                          </div>
                          <pre className="whitespace-pre-wrap text-[var(--bad)]">
                            {lastRun?.stderr}
                          </pre>
                        </div>
                      </>
                    ) : hasStderr ? (
                      <pre className="whitespace-pre-wrap text-[var(--bad)]">{lastRun?.stderr}</pre>
                    ) : hasStdout ? (
                      <pre className="whitespace-pre-wrap text-[var(--ink-2)]">
                        {lastRun?.stdout}
                      </pre>
                    ) : (
                      <pre className="whitespace-pre-wrap text-[var(--muted)]">
                        暂无输出，按 ⌘↵ 运行当前代码。
                      </pre>
                    )}
                  </div>
                </div>
              </div>
            )}

            {tab === 'diag' && (
              <div className="space-y-1">
                {diags.map((d, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 rounded-[6px] bg-[var(--group)] px-2.5 py-1.5 font-mono text-[11.5px]"
                  >
                    <span
                      className={cn(
                        'num',
                        d.level === 'error' ? 'text-[var(--bad)]' : 'text-[var(--warn)]',
                      )}
                    >
                      L{d.line}
                    </span>
                    <span className="text-[var(--ink-2)]">{d.text}</span>
                  </div>
                ))}
                {diags.length === 0 && (
                  <p className="py-3 text-[12px] text-[var(--dim)]">
                    当前无编译或静态检查诊断。
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
})
