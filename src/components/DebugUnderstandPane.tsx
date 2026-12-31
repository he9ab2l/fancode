import { useEffect, useRef, useState } from 'react'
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
import { useShallow } from 'zustand/react/shallow'
import { cn } from '../lib/utils'
import { runAiAssist } from '../services/ai'
import type { AiAssistResponse, AiTaskKind } from '../services/types'
import { useConfigStore } from '../stores/useConfigStore'
import type { DebugBreakpoint, DebugFrame, ProblemEntry } from '../types/domain'
import MarkdownView from './MarkdownView'
import { Badge, Button, EmptyState, Input, SegmentedControl, Switch } from './ui'

const EVENT_KIND_LABEL: Record<DebugFrame['events'][number]['kind'], string> = {
  call: '调用',
  assign: '赋值',
  branch: '分支',
  return: '返回',
}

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
  preferAiTab = false,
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
  preferAiTab?: boolean
  expanded?: boolean
  onToggleExpand?: () => void
  onFrameChange: (index: number) => void
  onToggleBreakpointEnabled: (line: number) => void
  onUpdateBreakpointCondition: (line: number, condition: string) => void
}) {
  const { aiConfig, localApiBaseUrl, localApiToken } = useConfigStore(
    useShallow((s) => ({
      aiConfig: s.config.ai,
      localApiBaseUrl: s.config.backend.apiBaseUrl,
      localApiToken: s.config.backend.apiToken,
    })),
  )
  const [primaryTab, setPrimaryTab] = useState<'debug' | 'ai'>(
    preferAiTab && showAiTab ? 'ai' : showDebugTab ? 'debug' : 'ai',
  )

  useEffect(() => {
    if (preferAiTab && showAiTab) {
      setPrimaryTab('ai')
    }
  }, [preferAiTab, showAiTab])

  useEffect(() => {
    if (primaryTab === 'debug' && !showDebugTab && showAiTab) setPrimaryTab('ai')
    if (primaryTab === 'ai' && !showAiTab && showDebugTab) setPrimaryTab('debug')
  }, [primaryTab, showDebugTab, showAiTab])

  const [playing, setPlaying] = useState(false)
  const [hitBreakpointLine, setHitBreakpointLine] = useState<number | null>(null)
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

  const requestSeqRef = useRef(0)
  const abortRef = useRef<AbortController | null>(null)

  const safeIdx = Math.min(Math.max(0, frameIndex), Math.max(0, frames.length - 1))
  const frame = frames[safeIdx]

  // F8: 播放到下一帧时若命中已启用断点，自动暂停并提示「命中断点 Lxx」
  useEffect(() => {
    if (!playing || frames.length <= 1) return
    const timer = window.setInterval(() => {
      const nextIdx = safeIdx + 1 >= frames.length ? 0 : safeIdx + 1
      const nextFrame = frames[nextIdx]
      const hitBp = nextFrame && breakpoints.find((bp) => bp.enabled && bp.line === nextFrame.line)
      onFrameChange(nextIdx)
      if (hitBp) {
        setPlaying(false)
        setHitBreakpointLine(hitBp.line)
      } else {
        setHitBreakpointLine(null)
      }
    }, 900 / speed)
    return () => window.clearInterval(timer)
  }, [playing, safeIdx, frames, breakpoints, onFrameChange, speed])

  const runAnalysis = async (task: AiTaskKind) => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const seq = ++requestSeqRef.current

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
        {
          signal: controller.signal,
          localApiBaseUrl: aiConfig.useLocalProxy ? localApiBaseUrl : undefined,
          localApiToken: aiConfig.useLocalProxy ? localApiToken : undefined,
        },
      )
      if (seq !== requestSeqRef.current) return
      setAiResult(res)
    } catch (err) {
      if (seq !== requestSeqRef.current) return
      if (err instanceof DOMException && err.name === 'AbortError') return
      setAiError(err instanceof Error ? err.message : '分析请求失败')
    } finally {
      if (seq === requestSeqRef.current) setAiLoading(false)
    }
  }

  useEffect(() => {
    abortRef.current?.abort()
    requestSeqRef.current += 1
    setPlaying(false)
    setHitBreakpointLine(null)
    setAiLoading(false)
    setAiError('')
    setAiResult(null)
    setHintLevel(1)
    setWatches([])
  }, [problem.id])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  const onSelectAiMode = (mode: string) => {
    const next = mode as typeof aiMode
    setAiMode(next)
    if (next !== 'hints') {
      void runAnalysis(next)
    } else {
      abortRef.current?.abort()
      setAiLoading(false)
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
    { label: '切入思路', text: problem.aiSummary.approach },
    { label: '易错边界', text: problem.aiSummary.pitfall },
    { label: '复杂度参考', text: `${problem.aiSummary.complexity} ${problem.aiSummary.refactorTip}` },
  ]

  const aiOnlineReady =
    aiConfig.provider === 'openai-compatible' && (Boolean(aiConfig.apiKey.trim()) || Boolean(aiConfig.useLocalProxy))

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--surface)]">
      {/* Top Bar */}
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-[var(--line)] px-3 text-[length:var(--text-xs)]">
        <div role="tablist" aria-label="调试与分析面板" className="flex items-center gap-1">
          {showDebugTab && (
            <button
              type="button"
              role="tab"
              aria-selected={primaryTab === 'debug'}
              onClick={() => setPrimaryTab('debug')}
              className={cn(
                'relative flex h-10 items-center gap-1.5 px-3 font-medium transition-colors duration-[var(--m-in)] cursor-pointer',
                primaryTab === 'debug'
                  ? 'text-[var(--ink)] after:absolute after:inset-x-1 after:bottom-0 after:h-[2px] after:bg-[var(--accent)]'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]',
              )}
            >
              <Terminal className="h-3.5 w-3.5" />
              <span>调试轨迹</span>
            </button>
          )}
          {showAiTab && (
            <button
              type="button"
              role="tab"
              aria-selected={primaryTab === 'ai'}
              onClick={() => {
                setPrimaryTab('ai')
                if (!aiResult && aiMode !== 'hints') void runAnalysis(aiMode)
              }}
              className={cn(
                'relative flex h-10 items-center gap-1.5 px-3 font-medium transition-colors duration-[var(--m-in)] cursor-pointer',
                primaryTab === 'ai'
                  ? 'text-[var(--ink)] after:absolute after:inset-x-1 after:bottom-0 after:h-[2px] after:bg-[var(--accent)]'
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
            <EmptyState title="暂无调试轨迹" description="当前题目未记录预置执行帧。" />
          ) : (
            <>
              <div className="space-y-3 border-b border-[var(--line)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1" role="group" aria-label="调试播放控制">
                    <Button
                      size="icon-sm"
                      variant="secondary"
                      aria-label={playing ? '暂停' : '播放'}
                      onClick={() => {
                        setHitBreakpointLine(null)
                        setPlaying((v) => !v)
                      }}
                    >
                      {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label="上一步"
                      disabled={safeIdx === 0}
                      onClick={() => {
                        setPlaying(false)
                        setHitBreakpointLine(null)
                        onFrameChange(Math.max(0, safeIdx - 1))
                      }}
                    >
                      <SkipBack className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label="单步前进"
                      disabled={safeIdx >= frames.length - 1}
                      onClick={() => {
                        setPlaying(false)
                        setHitBreakpointLine(null)
                        onFrameChange(Math.min(frames.length - 1, safeIdx + 1))
                      }}
                    >
                      <StepForward className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label="跳至末尾"
                      disabled={safeIdx >= frames.length - 1}
                      onClick={() => {
                        setPlaying(false)
                        setHitBreakpointLine(null)
                        onFrameChange(frames.length - 1)
                      }}
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label="回到首帧"
                      onClick={() => {
                        setPlaying(false)
                        setHitBreakpointLine(null)
                        onFrameChange(0)
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="切换播放倍速"
                      onClick={() => setSpeed((v) => (v === 0.5 ? 1 : v === 1 ? 2 : v === 2 ? 4 : 0.5))}
                      className="rounded-[var(--radius-sm)] border border-[var(--line)] px-1.5 py-0.5 font-mono text-[length:var(--text-micro)] text-[var(--muted)] transition-colors duration-[var(--m-in)] hover:text-[var(--ink)] cursor-pointer num"
                    >
                      {speed}×
                    </button>
                    <span className="font-mono text-[length:var(--text-xs)] text-[var(--muted)] num">
                      L{frame.line} · {safeIdx + 1}/{frames.length}
                    </span>
                  </div>
                </div>

                {hitBreakpointLine !== null && (
                  <div
                    role="status"
                    className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--warn-soft)] px-3 py-1.5 text-[length:var(--text-xs)] text-[var(--warn)]"
                  >
                    <span className="font-mono font-medium num">命中断点 L{hitBreakpointLine}（已自动暂停）</span>
                    <button
                      type="button"
                      onClick={() => {
                        setHitBreakpointLine(null)
                        setPlaying(true)
                      }}
                      className="font-medium underline cursor-pointer"
                    >
                      继续播放
                    </button>
                  </div>
                )}

                {frames.length > 1 && (
                  <input
                    type="range"
                    min={0}
                    max={frames.length - 1}
                    value={safeIdx}
                    aria-label="执行时间轴"
                    onChange={(e) => {
                      setPlaying(false)
                      setHitBreakpointLine(null)
                      onFrameChange(Number(e.target.value))
                    }}
                    className="h-1 w-full cursor-pointer accent-[var(--accent)]"
                  />
                )}

                <div className="space-y-1 text-[length:var(--text-xs)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[var(--ink)]">{frame.label}</span>
                    <span className="font-mono text-[length:var(--text-micro)] text-[var(--faint)] num">{frame.elapsed}</span>
                  </div>
                  <p className="text-[length:var(--text-xs)] leading-5 text-[var(--muted)]">{frame.detail}</p>
                </div>

                <SegmentedControl
                  aria-label="调试详情视角"
                  value={debugSubTab}
                  onValueChange={setDebugSubTab}
                  fullWidth
                  items={[
                    { value: 'vars', label: '变量' },
                    { value: 'stack', label: '调用栈' },
                    { value: 'bps', label: `断点 (${breakpoints.length})` },
                  ]}
                />
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto p-3 text-[length:var(--text-xs)]">
                {debugSubTab === 'vars' && (
                  <div className="space-y-4">
                    <div className="divide-y divide-[var(--line)] rounded-[var(--radius-md)] border border-[var(--line)]">
                      {frame.vars.map((v) => {
                        const hasKids = Array.isArray(v.children)
                        const isOpen = openVars.includes(v.name)
                        const rowContent = (
                          <>
                            <span className="flex min-w-0 items-center gap-1.5">
                              {hasKids ? (
                                isOpen ? (
                                  <ChevronDown className="h-3 w-3 shrink-0 text-[var(--muted)]" />
                                ) : (
                                  <ChevronRight className="h-3 w-3 shrink-0 text-[var(--muted)]" />
                                )
                              ) : (
                                <span className="w-3 shrink-0" />
                              )}
                              <span className="font-mono font-medium text-[var(--ink)]">{v.name}</span>
                              <span className="text-[length:var(--text-micro)] text-[var(--faint)]">{v.type}</span>
                            </span>
                            <code className="truncate font-mono text-[length:var(--text-xs)] text-[var(--ink-2)]">{v.value}</code>
                          </>
                        )
                        return (
                          <div key={v.name} className={cn(v.changed && 'bg-[var(--accent-soft)]')}>
                            {hasKids ? (
                              <button
                                type="button"
                                aria-expanded={isOpen}
                                onClick={() =>
                                  setOpenVars((prev) =>
                                    prev.includes(v.name) ? prev.filter((x) => x !== v.name) : [...prev, v.name],
                                  )
                                }
                                className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left cursor-pointer"
                              >
                                {rowContent}
                              </button>
                            ) : (
                              <div className="flex w-full items-center justify-between gap-2 px-3 py-1.5">
                                {rowContent}
                              </div>
                            )}
                            {hasKids && isOpen && (
                              <div className="space-y-1 border-t border-[var(--line)] bg-[var(--bg)] px-7 py-2">
                                {v.children!.length === 0 ? (
                                  <div className="text-[length:var(--text-micro)] text-[var(--faint)]">空</div>
                                ) : (
                                  v.children!.map((c) => (
                                    <div key={c.key} className="flex justify-between font-mono text-[length:var(--text-xs)]">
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
                        <div className="flex items-center justify-between px-3 py-1.5 font-mono text-[length:var(--text-xs)]">
                          <span className="text-[var(--info)]">*{frame.ptr.name}</span>
                          <span className="text-[var(--ink-2)]">
                            {frame.ptr.addr} → {frame.ptr.deref}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <div className="text-[length:var(--text-xs)] font-medium text-[var(--muted)]">监视表达式</div>
                      <div className="flex gap-1.5">
                        <Input
                          value={watchInput}
                          onChange={(e) => setWatchInput(e.target.value)}
                          placeholder="输入变量名，例如 nums 或 need"
                          aria-label="添加监视表达式"
                          className="h-7 font-mono text-[length:var(--text-xs)]"
                          onKeyDown={(e) => e.key === 'Enter' && addWatch()}
                        />
                        <Button size="xs" variant="secondary" onClick={addWatch} aria-label="添加监视">
                          <Plus className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      {watches.length > 0 && (
                        <div className="divide-y divide-[var(--line)] rounded-[var(--radius-md)] border border-[var(--line)]">
                          {watches.map((expr) => (
                            <div key={expr} className="flex items-center justify-between gap-2 px-3 py-1.5">
                              <code className="font-mono text-[length:var(--text-xs)] text-[var(--ink)]">{expr}</code>
                              <span className="flex items-center gap-2">
                                <code className="font-mono text-[length:var(--text-xs)] text-[var(--muted)]">{evalWatch(expr)}</code>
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
                            'flex items-center justify-between px-3 py-1.5 font-mono text-[length:var(--text-xs)]',
                            s.active && 'bg-[var(--surface-2)] font-medium',
                          )}
                        >
                          <span className="text-[var(--ink)]">{s.fn}</span>
                          <span className="text-[length:var(--text-micro)] text-[var(--muted)]">
                            {s.at} · {s.params}
                          </span>
                        </div>
                      ))}
                    </div>
                    <ul className="space-y-1.5">
                      {frame.events.map((ev, idx) => (
                        <li
                          key={idx}
                          className="flex items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--bg)] px-3 py-1.5 text-[length:var(--text-xs)]"
                        >
                          <Badge tone={ev.kind === 'return' ? 'ok' : ev.kind === 'branch' ? 'warn' : 'neutral'}>
                            {EVENT_KIND_LABEL[ev.kind]}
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
                      <EmptyState title="暂无断点" description="在代码编辑器行号左侧点击即可添加断点。" className="py-6" />
                    ) : (
                      breakpoints.map((bp) => (
                        <div
                          key={bp.line}
                          className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--line)] px-3 py-1.5"
                        >
                          <div className="flex items-center gap-2">
                            <Switch
                              aria-label={`启用第 ${bp.line} 行断点`}
                              checked={bp.enabled}
                              onCheckedChange={() => onToggleBreakpointEnabled(bp.line)}
                            />
                            <span className="font-mono text-[length:var(--text-xs)] font-medium num">L{bp.line}</span>
                          </div>
                          <Input
                            value={bp.condition}
                            onChange={(e) => onUpdateBreakpointCondition(bp.line, e.target.value)}
                            aria-label={`第 ${bp.line} 行断点条件`}
                            className="h-7 max-w-[168px] font-mono text-[length:var(--text-xs)]"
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

      {/* Tab 2: AI Walkthrough & Diagnostics */}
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
            <span className="font-mono text-[length:var(--text-micro)] text-[var(--faint)] num">
              {aiOnlineReady ? aiConfig.model : '离线'} · L{selectedLine}
            </span>
          </div>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
            {aiMode === 'hints' ? (
              <div className="space-y-3">
                {hints.slice(0, hintLevel).map((h, i) => (
                  <div key={h.label} className="space-y-1">
                    <div className="text-[length:var(--text-xs)] font-medium text-[var(--muted)]">
                      提示 {i + 1} · {h.label}
                    </div>
                    <p className="text-[length:var(--text-sm)] leading-6 text-[var(--ink-2)]">{h.text}</p>
                  </div>
                ))}
                {hintLevel < hints.length && (
                  <Button size="xs" variant="outline" onClick={() => setHintLevel((v) => v + 1)}>
                    展开下一级提示
                  </Button>
                )}
              </div>
            ) : (
              <>
                {aiError && (
                  <div
                    role="alert"
                    className="rounded-[var(--radius-md)] border border-[var(--bad)]/40 bg-[var(--bad-soft)] p-3 text-[length:var(--text-xs)] text-[var(--bad)]"
                  >
                    {aiError}
                  </div>
                )}

                {aiLoading ? (
                  <div className="py-8 text-center text-[length:var(--text-xs)] text-[var(--muted)]">正在分析当前代码…</div>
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
