import { memo, useState } from 'react'
import { AlertCircle, CheckCircle2, Play, Plus, Trash2, X } from 'lucide-react'
import { cn } from '../../lib/utils'
import { useIdeStore } from '../../stores/useIdeStore'

export const RunnerDrawer = memo(function RunnerDrawer() {
  const open = useIdeStore((s) => s.runnerOpen)
  const setOpen = useIdeStore((s) => s.setRunnerOpen)
  const openTabs = useIdeStore((s) => s.openTabs)
  const activeTabId = useIdeStore((s) => s.activeTabId)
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

  if (!open) return null

  const activeTab = openTabs.find((t) => t.id === activeTabId)
  const activeProblem =
    activeTab?.kind === 'problem' ? problems.find((p) => p.id === activeTab.refId) : null
  const lastRun = activeTab ? (lastRunByRefId[activeTab.refId] ?? null) : null
  const diags = lastRun?.diagnostics ?? []
  const hasStdout = Boolean(lastRun?.stdout)
  const hasStderr = Boolean(lastRun?.stderr)

  return (
    <section
      aria-label="运行与测试输出"
      className="flex h-[216px] shrink-0 flex-col border-t border-[var(--border)] bg-[var(--card)]"
    >
      {/* Compact 30px drawer header */}
      <div className="flex h-[30px] shrink-0 items-center justify-between border-b border-[var(--border)] px-3 text-[11.5px]">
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
              测试用例 ({activeProblem.cases.length})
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
            诊断 ({diags.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          {lastRun && (
            <span
              className={cn(
                'font-mono text-[11px] num',
                lastRun.verified && !lastRun.compileOk ? 'text-[var(--bad)]' : 'text-[var(--muted)]',
              )}
            >
              {lastRun.verified
                ? lastRun.compileOk
                  ? `${lastRun.passed}/${lastRun.total} · ${lastRun.ms}ms`
                  : '运行 / 编译失败'
                : '静态预检'}
            </span>
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="收起输出面板"
            className="flex h-6 w-6 items-center justify-center rounded text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-3 py-2 text-[12px]">
        {lastRun?.notice && (
          <div
            role={lastRun.verified && !lastRun.compileOk ? 'alert' : 'status'}
            className={cn(
              'mb-2 rounded-[6px] px-2.5 py-1.5 text-[11.5px]',
              lastRun.verified && !lastRun.compileOk
                ? 'bg-[var(--bad-soft)] text-[var(--bad)]'
                : 'bg-[var(--group)] text-[var(--muted)]',
            )}
          >
            {lastRun.notice}
          </div>
        )}

        {activeProblem && tab === 'cases' && (
          <div className="space-y-1.5">
            {activeProblem.cases.map((c) => (
              <div
                key={c.id}
                className="flex items-start justify-between gap-3 rounded-[6px] border border-[var(--border)] bg-[var(--group)] px-2.5 py-1.5"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-2">
                    {c.status === 'pass' ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-[4px] border border-[var(--border)] bg-[var(--card)] px-1.5 py-0.5 text-[11px] font-medium leading-none text-[var(--ok)]">
                        <CheckCircle2 aria-hidden="true" className="h-3 w-3 shrink-0" />
                        <span>通过</span>
                      </span>
                    ) : c.status === 'fail' ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-[4px] border border-[var(--border)] bg-[var(--card)] px-1.5 py-0.5 text-[11px] font-medium leading-none text-[var(--bad)]">
                        <AlertCircle aria-hidden="true" className="h-3 w-3 shrink-0" />
                        <span>失败</span>
                      </span>
                    ) : null}
                    <span className="font-medium text-[var(--ink)]">{c.name}</span>
                    {typeof c.ms === 'number' && c.ms > 0 && (
                      <span className="font-mono text-[11px] text-[var(--dim)] num">{c.ms}ms</span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-1 font-mono text-[11.5px] text-[var(--muted)] sm:grid-cols-3">
                    <div className="truncate">输入: {c.input || '—'}</div>
                    <div className="truncate">期望: {c.expect || '—'}</div>
                    <div className="truncate">实际: {c.actual ?? '—'}</div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={running}
                    onClick={() => void runActiveCode({ singleCaseId: c.id })}
                    aria-label={`单独运行 ${c.name}`}
                    title="单独运行此用例"
                    className="flex h-6 w-6 items-center justify-center rounded-[5px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    <Play className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteTestCase(activeProblem.id, c.id)}
                    aria-label={`删除 ${c.name}`}
                    title="删除用例"
                    className="flex h-6 w-6 items-center justify-center rounded-[5px] text-[var(--muted)] hover:text-[var(--bad)] cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}

            {adding ? (
              <div className="grid grid-cols-1 gap-1.5 rounded-[6px] border border-[var(--accent)] bg-[var(--popup)] p-2 sm:grid-cols-[1fr_1fr_auto]">
                <input
                  aria-label="测试用例输入"
                  value={newIn}
                  onChange={(e) => setNewIn(e.target.value)}
                  placeholder="输入 (stdin)"
                  className="h-[26px] rounded-[5px] border border-[var(--border)] bg-[var(--card)] px-2 font-mono text-[11.5px] text-[var(--ink)] focus:outline-none"
                />
                <input
                  aria-label="测试用例期望输出"
                  value={newExp}
                  onChange={(e) => setNewExp(e.target.value)}
                  placeholder="期望输出"
                  className="h-[26px] rounded-[5px] border border-[var(--border)] bg-[var(--card)] px-2 font-mono text-[11.5px] text-[var(--ink)] focus:outline-none"
                />
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      addTestCase(activeProblem.id, newIn, newExp)
                      setNewIn('')
                      setNewExp('')
                      setAdding(false)
                    }}
                    className="h-[26px] rounded-[5px] bg-[var(--accent-fill)] px-2.5 text-[11.5px] text-[var(--on-accent)] cursor-pointer"
                  >
                    添加
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdding(false)}
                    className="h-[26px] rounded-[5px] px-2 text-[11.5px] text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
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
                <Plus className="h-3 w-3" />
                <span>添加测试用例</span>
              </button>
            )}
          </div>
        )}

        {(tab === 'io' || (!activeProblem && tab === 'cases')) && (
          <div className="grid h-full grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="flex flex-col">
              <label htmlFor="runner-stdin-draft" className="mb-1 text-[11px] text-[var(--muted)]">
                自定义输入 (stdin)
              </label>
              <textarea
                id="runner-stdin-draft"
                value={stdinDraft}
                onChange={(e) => setStdinDraft(e.target.value)}
                placeholder="运行单个文件或自定义调试时的标准输入…"
                className="flex-1 resize-none rounded-[6px] border border-[var(--border)] bg-[var(--group)] p-2 font-mono text-[11.5px] text-[var(--ink)] focus:border-[var(--accent)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
              />
            </div>
            <div className="flex flex-col">
              <span className="mb-1 text-[11px] text-[var(--muted)]">
                标准输出 / 错误 {lastRun?.compileCommand ? `· ${lastRun.compileCommand}` : ''}
              </span>
              <div className="flex-1 space-y-2 overflow-auto rounded-[6px] border border-[var(--border)] bg-[var(--group)] p-2 font-mono text-[11.5px]">
                {hasStdout && hasStderr ? (
                  <>
                    <div>
                      <div className="mb-0.5 text-[10px] font-medium uppercase tracking-wide text-[var(--dim)]">
                        stdout
                      </div>
                      <pre className="whitespace-pre-wrap text-[var(--ink-2)]">{lastRun?.stdout}</pre>
                    </div>
                    <div className="border-t border-[var(--border)] pt-1.5">
                      <div className="mb-0.5 text-[10px] font-medium uppercase tracking-wide text-[var(--bad)]">
                        stderr
                      </div>
                      <pre className="whitespace-pre-wrap text-[var(--bad)]">{lastRun?.stderr}</pre>
                    </div>
                  </>
                ) : hasStderr ? (
                  <pre className="whitespace-pre-wrap text-[var(--bad)]">{lastRun?.stderr}</pre>
                ) : hasStdout ? (
                  <pre className="whitespace-pre-wrap text-[var(--ink-2)]">{lastRun?.stdout}</pre>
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
                <span className={d.level === 'error' ? 'text-[var(--bad)]' : 'text-[var(--warn)]'}>
                  L{d.line}
                </span>
                <span className="text-[var(--ink-2)]">{d.text}</span>
              </div>
            ))}
            {diags.length === 0 && (
              <p className="py-3 text-[12px] text-[var(--dim)]">当前无编译或静态检查诊断。</p>
            )}
          </div>
        )}
      </div>
    </section>
  )
})
