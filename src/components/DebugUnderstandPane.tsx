import { useEffect, useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  StepForward,
  Terminal,
  Trash2,
} from 'lucide-react'
import type { DebugBreakpoint, DebugFrame, ProblemEntry } from '../lib/data'
import { cn } from '../lib/utils'
import { runAiAssist } from '../services/ai'
import type { AiAssistResponse, AiTaskKind } from '../services/types'
import { useConfigStore } from '../stores/useConfigStore'
import MarkdownView from './MarkdownView'
import { Badge, Button, Input, SegmentedControl, Switch } from './ui'

export default function DebugUnderstandPane({
  problem,
  activeCode,
  selectedLine,
  lastStderr,
  frames,
  breakpoints,
  frameIndex,
  showDebugTab,
  showAiTab,
  expanded,
  onToggleExpand,
  onFrameChange,
  onToggleBreakpointEnabled,
  onUpdateBreakpointCondition,
}: {
  problem: ProblemEntry
  activeCode: string
  selectedLine: number
  lastStderr?: string
  frames: DebugFrame[]
  breakpoints: DebugBreakpoint[]
  frameIndex: number
  showDebugTab: boolean
  showAiTab: boolean
  expanded?: boolean
  onToggleExpand?: () => void
  onFrameChange: (index: number) => void
  onToggleBreakpointEnabled: (line: number) => void
  onUpdateBreakpointCondition: (line: number, condition: string) => void
}) {
  const aiConfig = useConfigStore((s) => s.config.ai)
  const [primaryTab, setPrimaryTab] = useState<'debug' | 'ai'>(showDebugTab ? 'debug' : 'ai')

  useEffect(() => {
    if (primaryTab === 'debug' && !showDebugTab && showAiTab) setPrimaryTab('ai')
    if (primaryTab === 'ai' && !showAiTab && showDebugTab) setPrimaryTab('debug')
  }, [primaryTab, showDebugTab, showAiTab])

  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [debugSubTab, setDebugSubTab] = useState('vars')
  const [watchInput, setWatchInput] = useState('')
  const [watches, setWatches] = useState<string[]>([])
  const [openVars, setOpenVars] = useState<string[]>(['seen', 'nums'])

  const [aiMode, setAiMode] = useState<'walkthrough' | 'diagnose' | 'complexity' | 'hints'>('walkthrough')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')
  const [aiResult, setAiResult] = useState<AiAssistResponse | null>(null)
  const [hintLevel, setHintLevel] = useState(1)

  const safeIdx = Math.min(Math.max(0, frameIndex), Math.max(0, frames.length - 1))
  const frame = frames[safeIdx]

  useEffect(() => {
    if (!playing || frames.length <= 1) return
    const timer = window.setInterval(() => {
      onFrameChange(safeIdx + 1 >= frames.length ? 0 : safeIdx + 1)
    }, 900 / speed)
    return () => window.clearInterval(timer)
  }, [playing, safeIdx, frames.length, onFrameChange, speed])

  const runAnalysis = async (task: AiTaskKind) => {
    setAiLoading(true)
    setAiError('')
    try {
      const failedCase = problem.cases.find((c) => c.status === 'fail')
      const res = await runAiAssist(
        {
          task,
          problem,
          code: activeCode,
          selectedLine,
          lastStderr,
          failedCase,
        },
        aiConfig,
      )
      setAiResult(res)
    } catch (err) {
      setAiError(err instanceof Error ? err.message : '分析请求失败')
    } finally {
      setAiLoading(false)
    }
  }

  useEffect(() => {
    setAiResult(null)
    setHintLevel(1)
  }, [problem.id])

  const onSelectAiMode = (mode: string) => {
    const next = mode as typeof aiMode
    setAiMode(next)
    if (next !== 'hints') {
      void runAnalysis(next)
    }
  }

  const evalWatch = (expr: string) => {
    if (!frame) return '—'
    const clean = expr.trim()
    if (clean === 'target - nums[i]') {
      const needVar = frame.vars.find((v) => v.name === 'need')
      return needVar ? needVar.value : '—'
    }
    const direct = frame.vars.find((v) => v.name === clean)
    if (direct) return `${direct.value} (${direct.type})`
    if (frame.ptr && clean === frame.ptr.name) return `${frame.ptr.addr} → ${frame.ptr.deref}`
    return '—'
  }

  const addWatch = () => {
    const clean = watchInput.trim()
    if (!clean || watches.includes(clean)) return
    setWatches((prev) => [...prev, clean])
    setWatchInput('')
  }

  const hints = [
    `复杂度：${problem.aiSummary.complexity}`,
    `边界点：${problem.aiSummary.pitfall}`,
    `思路：${problem.aiSummary.approach}`,
  ]

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--surface)]">
      {/* Top Bar: fixed h-9 (36px) to align across all workspace columns */}
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--line)] px-2.5 text-[12px]">
        <div className="flex items-center gap-1">
          {showDebugTab && (
            <button
              type="button"
              onClick={() => setPrimaryTab('debug')}
              className={cn(
                'relative flex h-9 items-center gap-1.5 px-2.5 font-medium transition-colors cursor-pointer',
                primaryTab === 'debug'
                  ? 'text-[var(--ink)] after:absolute after:inset-x-1 after:bottom-0 after:h-[1.5px] after:bg-[var(--ink)]'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]',
              )}
            >
              <Terminal className="h-3.5 w-3.5" />
              <span>调试与变量</span>
            </button>
          )}
          {showAiTab && (
            <button
              type="button"
              onClick={() => {
                setPrimaryTab('ai')
                if (!aiResult && aiMode !== 'hints') void runAnalysis(aiMode)
              }}
              className={cn(
                'relative flex h-9 items-center gap-1.5 px-2.5 font-medium transition-colors cursor-pointer',
                primaryTab === 'ai'
                  ? 'text-[var(--ink)] after:absolute after:inset-x-1 after:bottom-0 after:h-[1.5px] after:bg-[var(--ink)]'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]',
              )}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI 走查</span>
            </button>
          )}
        </div>

        {onToggleExpand && (
          <Button
            size="icon-sm"
            variant={expanded ? 'secondary' : 'ghost'}
            aria-label={expanded ? '还原面板' : '放大面板'}
            onClick={onToggleExpand}
          >
            {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </Button>
        )}
      </div>

      {/* Tab 1: Debug Playback & Variable Inspection */}
      {primaryTab === 'debug' && showDebugTab && (
        <div className="flex min-h-0 flex-1 flex-col">
          {!frame ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-[12.5px] text-[var(--muted)]">
              暂无执行帧
            </div>
          ) : (
            <>
              <div className="space-y-2.5 border-b border-[var(--line)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1" role="group" aria-label="调试控制">
                    <Button
                      size="icon-sm"
                      variant="secondary"
                      aria-label={playing ? '暂停' : '播放'}
                      onClick={() => setPlaying((v) => !v)}
                    >
                      {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label="上一步"
                      disabled={safeIdx === 0}
                      onClick={() => { setPlaying(false); onFrameChange(Math.max(0, safeIdx - 1)) }}
                    >
                      <SkipBack className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label="单步前进"
                      disabled={safeIdx >= frames.length - 1}
                      onClick={() => { setPlaying(false); onFrameChange(Math.min(frames.length - 1, safeIdx + 1)) }}
                    >
                      <StepForward className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label="跳至末尾"
                      disabled={safeIdx >= frames.length - 1}
                      onClick={() => { setPlaying(false); onFrameChange(frames.length - 1) }}
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label="重置帧"
                      onClick={() => { setPlaying(false); onFrameChange(0) }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSpeed((v) => (v === 0.5 ? 1 : v === 1 ? 2 : v === 2 ? 4 : 0.5))}
                      className="rounded-[var(--radius-sm)] border border-[var(--line)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      {speed}×
                    </button>
                    <Badge tone="neutral" className="font-mono num">
                      L{frame.line} · {safeIdx + 1}/{frames.length}
                    </Badge>
                  </div>
                </div>

                {frames.length > 1 && (
                  <input
                    type="range"
                    min={0}
                    max={frames.length - 1}
                    value={safeIdx}
                    aria-label="执行时间轴"
                    onChange={(e) => { setPlaying(false); onFrameChange(Number(e.target.value)) }}
                    className="h-1 w-full cursor-pointer accent-[var(--accent)]"
                  />
                )}

                <div className="text-[12px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[var(--ink)]">{frame.label}</span>
                    <span className="font-mono text-[11px] text-[var(--faint)] num">{frame.elapsed}</span>
                  </div>
                  <p className="mt-0.5 text-[12px] text-[var(--muted)]">{frame.detail}</p>
                </div>

                <SegmentedControl
                  aria-label="调试详情视角"
                  value={debugSubTab}
                  onValueChange={setDebugSubTab}
                  items={[
                    { value: 'vars', label: '变量' },
                    { value: 'stack', label: '调用栈' },
                    { value: 'bps', label: `断点 (${breakpoints.length})` },
                  ]}
                  className="w-full justify-between"
                />
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto p-3 text-[12.5px]">
                {debugSubTab === 'vars' && (
                  <div className="space-y-4">
                    <div className="divide-y divide-[var(--line)] rounded-[var(--radius-md)] border border-[var(--line)]">
                      {frame.vars.map((v) => {
                        const hasKids = Array.isArray(v.children)
                        const isOpen = openVars.includes(v.name)
                        return (
                          <div key={v.name} className={cn(v.changed && 'bg-[var(--accent-soft)]')}>
                            <button
                              type="button"
                              onClick={() =>
                                hasKids &&
                                setOpenVars((prev) =>
                                  prev.includes(v.name) ? prev.filter((x) => x !== v.name) : [...prev, v.name],
                                )
                              }
                              className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left"
                            >
                              <span className="flex min-w-0 items-center gap-1.5">
                                {hasKids ? (
                                  isOpen ? <ChevronDown className="h-3 w-3 text-[var(--muted)]" /> : <ChevronRight className="h-3 w-3 text-[var(--muted)]" />
                                ) : (
                                  <span className="w-3" />
                                )}
                                <span className="font-mono font-medium text-[var(--ink)]">{v.name}</span>
                                <span className="text-[11px] text-[var(--faint)]">{v.type}</span>
                              </span>
                              <code className="truncate font-mono text-[12px] text-[var(--ink-2)]">{v.value}</code>
                            </button>
                            {hasKids && isOpen && (
                              <div className="border-t border-[var(--line)] bg-[var(--bg)] px-7 py-1.5 space-y-0.5">
                                {v.children!.length === 0 ? (
                                  <div className="text-[11px] text-[var(--faint)]">空</div>
                                ) : (
                                  v.children!.map((c) => (
                                    <div key={c.key} className="flex justify-between font-mono text-[11.5px]">
                                      <span className="text-[var(--muted)]">{c.key}</span>
                                      <span className="text-[var(--ink)]">{c.val}</span>
                                    </div>
                                  ))
                                )}
                              </div>
                            )}
                          </div>
                        )
                      })}
                      {frame.ptr && (
                        <div className="flex items-center justify-between px-2.5 py-1.5 font-mono text-[12px]">
                          <span className="text-[var(--info)]">*{frame.ptr.name}</span>
                          <span className="text-[var(--ink-2)]">{frame.ptr.addr} → {frame.ptr.deref}</span>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[11px] font-medium text-[var(--faint)]">监视</div>
                      <div className="flex gap-1.5">
                        <Input
                          value={watchInput}
                          onChange={(e) => setWatchInput(e.target.value)}
                          placeholder="表达式…"
                          className="h-7 font-mono text-xs"
                          onKeyDown={(e) => e.key === 'Enter' && addWatch()}
                        />
                        <Button size="xs" variant="secondary" onClick={addWatch} aria-label="添加监视">
                          <Plus className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      {watches.length > 0 && (
                        <div className="divide-y divide-[var(--line)] rounded-[var(--radius-md)] border border-[var(--line)]">
                          {watches.map((expr) => (
                            <div key={expr} className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                              <code className="font-mono text-[12px] text-[var(--ink)]">{expr}</code>
                              <span className="flex items-center gap-2">
                                <code className="font-mono text-[11.5px] text-[var(--muted)]">{evalWatch(expr)}</code>
                                <button
                                  type="button"
                                  aria-label={`移除监视 ${expr}`}
                                  onClick={() => setWatches((prev) => prev.filter((x) => x !== expr))}
                                  className="text-[var(--faint)] hover:text-[var(--bad)] cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {debugSubTab === 'stack' && (
                  <div className="space-y-3">
                    <div className="divide-y divide-[var(--line)] rounded-[var(--radius-md)] border border-[var(--line)]">
                      {frame.stack.map((s, idx) => (
                        <div
                          key={`${s.fn}-${idx}`}
                          className={cn(
                            'flex items-center justify-between px-2.5 py-1.5 font-mono text-[12px]',
                            s.active && 'bg-[var(--surface-2)] font-medium',
                          )}
                        >
                          <span className="text-[var(--ink)]">{s.fn}</span>
                          <span className="text-[11px] text-[var(--muted)]">{s.at} · {s.params}</span>
                        </div>
                      ))}
                    </div>
                    <ul className="space-y-1">
                      {frame.events.map((ev, idx) => (
                        <li
                          key={idx}
                          className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--line)] px-2.5 py-1.5 text-[12px]"
                        >
                          <Badge tone={ev.kind === 'return' ? 'ok' : ev.kind === 'branch' ? 'warn' : 'neutral'}>
                            {ev.kind}
                          </Badge>
                          <span className="text-[var(--ink-2)]">{ev.label}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {debugSubTab === 'bps' && (
                  <div className="space-y-2">
                    {breakpoints.length === 0 ? (
                      <p className="py-4 text-center text-[12px] text-[var(--muted)]">暂无断点</p>
                    ) : (
                      breakpoints.map((bp) => (
                        <div
                          key={bp.line}
                          className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--line)] px-2.5 py-1.5"
                        >
                          <div className="flex items-center gap-2">
                            <Switch
                              aria-label={`启用第 ${bp.line} 行断点`}
                              checked={bp.enabled}
                              onCheckedChange={() => onToggleBreakpointEnabled(bp.line)}
                            />
                            <span className="font-mono text-[12px] font-medium">L{bp.line}</span>
                          </div>
                          <Input
                            value={bp.condition}
                            onChange={(e) => onUpdateBreakpointCondition(bp.line, e.target.value)}
                            aria-label={`第 ${bp.line} 行断点条件`}
                            className="h-7 max-w-[170px] font-mono text-xs"
                          />
                        </div>
                      ))
                    )}
                  </div>
                )}
                </div>
            </>
          )}
        </div>
      )}

      {/* Tab 2: AI Walkthrough & Diagnostics (Neutral Segmented Tabs, NO competing primary CTA) */}
      {primaryTab === 'ai' && showAiTab && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] px-3 py-2">
            <SegmentedControl
              aria-label="诊断分析模式"
              value={aiMode}
              onValueChange={onSelectAiMode}
              items={[
                { value: 'walkthrough', label: '走查' },
                { value: 'diagnose', label: '诊断' },
                { value: 'complexity', label: '优化' },
                { value: 'hints', label: '提示' },
              ]}
            />
            <span className="font-mono text-[11px] text-[var(--faint)]">
              {aiConfig.provider === 'openai-compatible' && aiConfig.apiKey ? aiConfig.model : '离线'} · L{selectedLine}
            </span>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3.5 space-y-3">
            {aiMode === 'hints' ? (
              <div className="space-y-2.5">
                {hints.slice(0, hintLevel).map((h, i) => (
                  <div
                    key={i}
                    className="border-b border-[var(--line)] pb-2.5 text-[12.5px] text-[var(--ink-2)] last:border-b-0"
                  >
                    <span className="mr-1.5 font-mono text-[11.5px] text-[var(--muted)]">#{i + 1}</span>
                    {h}
                  </div>
                ))}
                {hintLevel < hints.length && (
                  <Button size="xs" variant="outline" onClick={() => setHintLevel((v) => v + 1)}>
                    下一级提示
                  </Button>
                )}
              </div>
            ) : (
              <>
                {aiError && (
                  <div className="rounded-[var(--radius-md)] border border-[var(--bad)] bg-[var(--bad-soft)] p-2.5 text-[12px] text-[var(--bad)]">
                    {aiError}
                  </div>
                )}

                {aiLoading ? (
                  <div className="py-8 text-center text-[12px] text-[var(--muted)]">分析中…</div>
                ) : aiResult ? (
                  <MarkdownView content={aiResult.markdown} />
                ) : (
                  <div className="py-8 text-center">
                    <Button size="sm" variant="outline" onClick={() => void runAnalysis(aiMode)}>
                      生成分析
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
