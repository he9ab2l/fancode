import { memo, useRef, useState } from 'react'
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import type { RunResult } from '../../lib/store'
import { cn } from '../../lib/utils'
import type { ProblemEntry, SyntaxDiagnostic } from '../../types/domain'
import { Badge, Button, EmptyState, Input, Select, Textarea } from '../ui'

export type WorkspaceDockTab = 'cases' | 'output' | 'problems' | 'stdin' | 'config'

interface WorkspaceBottomDockProps {
  problem: ProblemEntry
  passedCount: number
  dockTab: WorkspaceDockTab
  lastRun: RunResult | null
  diagnostics: SyntaxDiagnostic[]
  onDockTabChange: (tab: WorkspaceDockTab) => void
  onClose: () => void
  onRunSingleCase: (caseId: string) => void
  onAddCase: (label: string, input: string, expect: string) => void
  onUpdateCase: (caseId: string, patch: { label?: string; input?: string; expect?: string }) => void
  onDeleteCase: (caseId: string) => void
  onUpdateStdin: (stdin: string) => void
  onUpdateCompilerConfig: (
    patch: Partial<Pick<ProblemEntry, 'standard' | 'compiler' | 'flags'>>,
  ) => void
}

const WorkspaceBottomDock = memo(function WorkspaceBottomDock({
  problem,
  passedCount,
  dockTab,
  lastRun,
  diagnostics,
  onDockTabChange,
  onClose,
  onRunSingleCase,
  onAddCase,
  onUpdateCase,
  onDeleteCase,
  onUpdateStdin,
  onUpdateCompilerConfig,
}: WorkspaceBottomDockProps) {
  const [dockHeight, setDockHeight] = useState(208)
  const dockRef = useRef<HTMLDivElement>(null)
  const dockDrag = useRef<{ y: number; height: number; current: number } | null>(null)
  const [addingCase, setAddingCase] = useState(false)
  const [caseInput, setCaseInput] = useState('')
  const [caseExpect, setCaseExpect] = useState('')

  // F6: Inline test case editing
  const [editingCaseId, setEditingCaseId] = useState<string | null>(null)
  const [editLabel, setEditLabel] = useState('')
  const [editInput, setEditInput] = useState('')
  const [editExpect, setEditExpect] = useState('')

  const handleSaveCase = () => {
    if (!caseInput.trim() && !caseExpect.trim()) return
    onAddCase(`用例 ${problem.cases.length + 1}`, caseInput, caseExpect)
    setCaseInput('')
    setCaseExpect('')
    setAddingCase(false)
  }

  const commitEditCase = () => {
    if (!editingCaseId) return
    onUpdateCase(editingCaseId, {
      label: editLabel,
      input: editInput,
      expect: editExpect,
    })
    setEditingCaseId(null)
  }

  return (
    <div
      ref={dockRef}
      className="flex shrink-0 flex-col border-t border-[var(--line)] bg-[var(--surface)]"
      style={{ height: dockHeight }}
    >
      {/* Accessible resize separator (mouse + keyboard ArrowUp/ArrowDown) */}
      <div
        role="separator"
        tabIndex={0}
        aria-orientation="horizontal"
        aria-label="调整底部面板高度"
        aria-valuemin={120}
        aria-valuemax={440}
        aria-valuenow={dockHeight}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') {
            e.preventDefault()
            setDockHeight((h) => Math.min(440, h + 24))
          }
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setDockHeight((h) => Math.max(120, h - 24))
          }
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId)
          dockDrag.current = { y: e.clientY, height: dockHeight, current: dockHeight }
        }}
        onPointerMove={(e) => {
          if (!dockDrag.current) return
          const next = Math.max(120, Math.min(440, dockDrag.current.height + (dockDrag.current.y - e.clientY)))
          dockDrag.current.current = next
          if (dockRef.current) dockRef.current.style.height = `${next}px`
          e.currentTarget.setAttribute('aria-valuenow', String(next))
        }}
        onPointerUp={() => {
          if (!dockDrag.current) return
          const finalHeight = dockDrag.current.current
          dockDrag.current = null
          setDockHeight(finalHeight)
        }}
        onPointerCancel={() => {
          if (!dockDrag.current) return
          const finalHeight = dockDrag.current.current
          dockDrag.current = null
          setDockHeight(finalHeight)
        }}
        className="h-1.5 w-full cursor-row-resize transition-colors duration-[var(--m-in)] hover:bg-[var(--accent)]/35 focus-visible:bg-[var(--accent)]/50"
      />

      <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] px-3 text-[length:var(--text-xs)]">
        <div
          role="tablist"
          aria-label="底部运行面板"
          className="flex min-w-0 items-center gap-1 overflow-x-auto whitespace-nowrap"
        >
          {(
            [
              ['cases', `用例 (${passedCount}/${problem.cases.length})`],
              ['output', '输出'],
              ['problems', `诊断 (${diagnostics.length})`],
              ['stdin', '标准输入'],
              ['config', '编译配置'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={dockTab === key}
              onClick={() => onDockTabChange(key)}
              className={cn(
                'rounded-[var(--radius-sm)] px-2 py-1 font-medium transition-colors duration-[var(--m-in)] cursor-pointer',
                dockTab === key
                  ? 'bg-[var(--surface-2)] text-[var(--ink)]'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label="收起底部面板"
          onClick={onClose}
          className="flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] text-[var(--muted)] transition-colors duration-[var(--m-in)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3 text-[length:var(--text-xs)]">
        {dockTab === 'cases' && (
          <div className="space-y-3">
            <div className="flex items-center justify-end">
              <Button size="xs" variant="outline" onClick={() => setAddingCase((v) => !v)}>
                <Plus className="h-3 w-3" />
                <span>新增用例</span>
              </Button>
            </div>

            {addingCase && (
              <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius-md)] bg-[var(--bg)] p-2">
                <Input
                  value={caseInput}
                  onChange={(e) => setCaseInput(e.target.value)}
                  placeholder="输入样例…"
                  aria-label="用例输入"
                  className="h-7 flex-1 font-mono text-[length:var(--text-xs)]"
                />
                <Input
                  value={caseExpect}
                  onChange={(e) => setCaseExpect(e.target.value)}
                  placeholder="期望输出…"
                  aria-label="期望输出"
                  className="h-7 flex-1 font-mono text-[length:var(--text-xs)]"
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveCase()}
                />
                <Button size="xs" variant="primary" onClick={handleSaveCase}>
                  保存
                </Button>
              </div>
            )}

            <div className="divide-y divide-[var(--line)]">
              {problem.cases.map((c) => {
                const isEditing = editingCaseId === c.id
                if (isEditing) {
                  return (
                    <div key={c.id} className="space-y-2 py-2">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <Input
                          value={editLabel}
                          onChange={(e) => setEditLabel(e.target.value)}
                          aria-label="编辑用例名称"
                          placeholder="用例名称"
                          className="h-7 text-[length:var(--text-xs)]"
                        />
                        <Input
                          value={editInput}
                          onChange={(e) => setEditInput(e.target.value)}
                          aria-label="编辑用例输入"
                          placeholder="输入"
                          className="h-7 font-mono text-[length:var(--text-xs)]"
                        />
                        <Input
                          value={editExpect}
                          onChange={(e) => setEditExpect(e.target.value)}
                          aria-label="编辑期望输出"
                          placeholder="期望输出"
                          className="h-7 font-mono text-[length:var(--text-xs)]"
                          onKeyDown={(e) => e.key === 'Enter' && commitEditCase()}
                        />
                      </div>
                      <div className="flex justify-end gap-1.5">
                        <Button size="xs" variant="ghost" onClick={() => setEditingCaseId(null)}>
                          取消
                        </Button>
                        <Button size="xs" variant="primary" onClick={commitEditCase}>
                          保存用例
                        </Button>
                      </div>
                    </div>
                  )
                }

                return (
                  <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={cn(
                          'flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[length:var(--text-micro)]',
                          c.status === 'pass'
                            ? 'bg-[var(--ok-soft)] text-[var(--ok)]'
                            : c.status === 'fail'
                              ? 'bg-[var(--bad-soft)] text-[var(--bad)]'
                              : 'bg-[var(--surface-2)] text-[var(--muted)]',
                        )}
                      >
                        {c.status === 'pass' ? <Check className="h-2.5 w-2.5" /> : c.status === 'fail' ? '!' : '·'}
                      </span>
                      <div className="min-w-0">
                        <div className="font-medium text-[var(--ink)]">{c.label}</div>
                        <div className="truncate font-mono text-[length:var(--text-xs)] text-[var(--muted)]">
                          输入：{c.input} · 期望：{c.expect}
                          {c.actual !== '—' && ` · 实际：${c.actual}`}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {c.ms > 0 && <span className="font-mono text-[length:var(--text-micro)] text-[var(--faint)] num">{c.ms} ms</span>}
                      <Button size="xs" variant="ghost" onClick={() => onRunSingleCase(c.id)}>
                        运行
                      </Button>
                      <button
                        type="button"
                        aria-label={`编辑 ${c.label}`}
                        onClick={() => {
                          setEditingCaseId(c.id)
                          setEditLabel(c.label)
                          setEditInput(c.input)
                          setEditExpect(c.expect)
                        }}
                        className="flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] text-[var(--faint)] transition-colors duration-[var(--m-in)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      {problem.cases.length > 1 && (
                        <button
                          type="button"
                          aria-label={`删除 ${c.label}`}
                          onClick={() => onDeleteCase(c.id)}
                          className="flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] text-[var(--faint)] transition-colors duration-[var(--m-in)] hover:bg-[var(--bad-soft)] hover:text-[var(--bad)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {dockTab === 'output' && (
          <div className="space-y-3">
            {!lastRun || lastRun.problemId !== problem.id ? (
              <EmptyState title="暂无运行输出" description="按 ⌘Enter 或点击右上角「运行」查看编译与执行结果。" className="py-5" />
            ) : (
              <>
                {lastRun.notice && (
                  <div className="rounded-[var(--radius-sm)] bg-[var(--surface-2)] px-3 py-2 text-[length:var(--text-xs)] text-[var(--muted)]">
                    {lastRun.notice}
                  </div>
                )}
                <div className="space-y-1 font-mono text-[length:var(--text-xs)]">
                  {lastRun.logs.map((log, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <span className="w-14 shrink-0 text-[var(--faint)]">[{log.tag}]</span>
                      <span
                        className={cn(
                          'whitespace-pre-wrap break-all',
                          log.tone === 'err' && 'text-[var(--bad)]',
                          log.tone === 'ok' && 'text-[var(--ok)]',
                          log.tone === 'out' && 'font-medium text-[var(--ink)]',
                          (log.tone === 'cmd' || log.tone === 'meta') && 'text-[var(--muted)]',
                        )}
                      >
                        {log.text}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {dockTab === 'problems' && (
          <div className="space-y-1.5">
            {diagnostics.length === 0 ? (
              <EmptyState title="没有静态检查告警" className="py-5" />
            ) : (
              diagnostics.map((d, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2.5 rounded-[var(--radius-sm)] bg-[var(--bg)] px-3 py-1.5"
                >
                  <Badge tone={d.level === 'error' ? 'bad' : 'warn'} className="font-mono num">
                    L{d.line}
                  </Badge>
                  <span className="text-[var(--ink-2)]">{d.text}</span>
                </div>
              ))
            )}
          </div>
        )}

        {dockTab === 'stdin' && (
          <Textarea
            rows={4}
            aria-label="标准输入"
            value={problem.stdin}
            onChange={(e) => onUpdateStdin(e.target.value)}
            placeholder="在此填写自定义标准输入…"
            className="bg-[var(--bg)] font-mono text-[length:var(--text-xs)]"
          />
        )}

        {dockTab === 'config' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label htmlFor="ws-cfg-std" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                语言标准
              </label>
              <Select
                id="ws-cfg-std"
                aria-label="语言标准"
                value={problem.standard}
                onValueChange={(v) => onUpdateCompilerConfig({ standard: v })}
                items={[
                  { value: 'C++20', label: 'C++20' },
                  { value: 'C++17', label: 'C++17' },
                  { value: 'C17', label: 'C17' },
                  { value: 'C11', label: 'C11' },
                ]}
                className="w-full"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="ws-cfg-compiler" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                编译器
              </label>
              <Select
                id="ws-cfg-compiler"
                aria-label="编译器"
                value={problem.compiler}
                onValueChange={(v) => onUpdateCompilerConfig({ compiler: v })}
                items={[
                  { value: 'Clang 19', label: 'Clang 19' },
                  { value: 'Clang 18', label: 'Clang 18' },
                  { value: 'GCC 14', label: 'GCC 14' },
                ]}
                className="w-full"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="ws-cfg-flags" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                编译参数
              </label>
              <Input
                id="ws-cfg-flags"
                value={problem.flags}
                onChange={(e) => onUpdateCompilerConfig({ flags: e.target.value })}
                className="font-mono text-[length:var(--text-xs)]"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
})

export default WorkspaceBottomDock
