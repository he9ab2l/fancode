import { Suspense, lazy, memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Check, Edit3, Eye, Columns2, PanelLeft, RotateCcw } from 'lucide-react'
import { cn, getDisplayTitle, UNTITLED_NOTE_TITLE, UNTITLED_WHITEBOARD_TITLE } from '../../lib/utils'
import { useConfigStore } from '../../stores/useConfigStore'
import { useIdeStore } from '../../stores/useIdeStore'
import type { IdeTab, ProblemStatus, SyntaxDiagnostic } from '../../types/ide'
import { CodeEditor } from '../CodeEditor'

const LazyMarkdownView = lazy(() => import('../MarkdownView'))

function MarkdownFallback({ content }: { content: string }) {
  return <div className="fc-prose whitespace-pre-wrap text-[var(--muted)]">{content}</div>
}

const EMPTY_DIAGNOSTICS: SyntaxDiagnostic[] = []
const isTestEnv = import.meta.env.MODE === 'test'
type ExcalidrawModule = typeof import('@excalidraw/excalidraw')
type ExcalidrawApi = {
  updateScene: (sceneData: {
    appState?: {
      theme?: 'light' | 'dark'
      viewBackgroundColor?: string
    }
  }) => void
}

let wbModPromise: Promise<ExcalidrawModule> | null = null
let resolvedExcalidrawMod: ExcalidrawModule | null = null

function loadExcalidraw(): Promise<ExcalidrawModule> {
  if (resolvedExcalidrawMod) {
    return Promise.resolve(resolvedExcalidrawMod)
  }
  if (!wbModPromise) {
    wbModPromise = Promise.all([
      import('@excalidraw/excalidraw'),
      import('@excalidraw/excalidraw/index.css'),
    ])
      .then(([mod]) => {
        resolvedExcalidrawMod = mod
        return mod
      })
      .catch((err) => {
        wbModPromise = null
        throw err
      })
  }
  return wbModPromise
}

function getCardBackgroundColor(resolvedTheme: 'light' | 'dark'): string {
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const val = window.getComputedStyle(document.documentElement).getPropertyValue('--card').trim()
    if (val) return val
  }
  return resolvedTheme === 'dark' ? 'rgb(27, 30, 36)' : 'rgb(251, 251, 252)'
}

const WhiteboardTabView = memo(function WhiteboardTabView({
  boardId,
  inSplit = false,
}: {
  boardId: string
  inSplit?: boolean
}) {
  const board = useIdeStore((s) => s.whiteboards.find((w) => w.id === boardId))
  const renameWhiteboard = useIdeStore((s) => s.renameWhiteboard)
  const updateWhiteboardScene = useIdeStore((s) => s.updateWhiteboardScene)
  const resolvedTheme = useConfigStore((s) => s.resolvedTheme)

  const [mod, setMod] = useState<ExcalidrawModule | null>(() => resolvedExcalidrawMod)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [retrySeed, setRetrySeed] = useState(0)

  const apiRef = useRef<ExcalidrawApi | null>(null)
  const saveTimerRef = useRef<number | null>(null)
  const pendingSceneRef = useRef<{ boardId: string; json: string } | null>(null)
  const lastJsonRef = useRef<string>(board?.sceneData ?? '')

  const flushPendingSave = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
    const pending = pendingSceneRef.current
    if (pending) {
      pendingSceneRef.current = null
      updateWhiteboardScene(pending.boardId, pending.json)
    }
  }, [updateWhiteboardScene])

  // Flush pending strokes on boardId switch, unmount, or pagehide
  useEffect(() => {
    lastJsonRef.current = useIdeStore.getState().whiteboards.find((w) => w.id === boardId)?.sceneData ?? ''
    const onPageHide = () => flushPendingSave()
    window.addEventListener('pagehide', onPageHide)
    return () => {
      window.removeEventListener('pagehide', onPageHide)
      flushPendingSave()
    }
  }, [boardId, flushPendingSave])

  // Load Excalidraw with retryable error handling
  useEffect(() => {
    if (isTestEnv) return
    if (resolvedExcalidrawMod) {
      setMod(resolvedExcalidrawMod)
      return
    }
    let active = true
    setLoadError(null)
    void loadExcalidraw()
      .then((m) => {
        if (active) setMod(m)
      })
      .catch((err) => {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'Excalidraw 白板加载失败')
        }
      })
    return () => {
      active = false
    }
  }, [retrySeed])

  // Sync canvas background & theme dynamically on Winc Day / Night toggle
  useEffect(() => {
    if (!apiRef.current) return
    const bg = getCardBackgroundColor(resolvedTheme)
    apiRef.current.updateScene({
      appState: {
        theme: resolvedTheme,
        viewBackgroundColor: bg,
      },
    })
  }, [resolvedTheme, mod, boardId])

  const initialElements = useMemo(() => {
    if (!board?.sceneData) return []
    try {
      const parsed = JSON.parse(board.sceneData) as { elements?: unknown[] }
      return Array.isArray(parsed.elements) ? parsed.elements : []
    } catch {
      return []
    }
    // Intentionally keyed on board?.id so local edits don't reset initialData
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board?.id])

  if (!board) {
    return <div className="flex h-full items-center justify-center text-[12.5px] text-[var(--dim)]">白板不存在</div>
  }

  const ExcalidrawComp = mod?.Excalidraw

  return (
    <div className="flex h-full min-h-[260px] flex-col overflow-hidden">
      {!inSplit && <h1 className="sr-only">{getDisplayTitle(board.title, UNTITLED_WHITEBOARD_TITLE)}</h1>}
      <div className="flex h-[34px] shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] px-3">
        <input
          value={board.title}
          onChange={(e) => renameWhiteboard(board.id, e.target.value)}
          placeholder={UNTITLED_WHITEBOARD_TITLE}
          aria-label="白板标题"
          className="min-w-0 flex-1 rounded-[4px] bg-transparent px-1 text-[13px] font-medium text-[var(--ink)] placeholder:text-[var(--dim)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
        />
        <span className="shrink-0 font-mono text-[11px] text-[var(--dim)]">Excalidraw</span>
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {isTestEnv ? (
          <div className="flex h-full w-full items-center justify-center text-[12.5px] text-[var(--muted)]">
            Excalidraw 白板：{getDisplayTitle(board.title, UNTITLED_WHITEBOARD_TITLE)}
          </div>
        ) : loadError ? (
          <div role="alert" className="flex h-full w-full flex-col items-center justify-center gap-2.5 p-6 text-center">
            <p className="text-[12.5px] text-[var(--muted)]">{loadError}</p>
            <button
              type="button"
              onClick={() => setRetrySeed((n) => n + 1)}
              className="flex min-h-[24px] items-center gap-1.5 rounded-[6px] border border-[var(--control-border)] bg-[var(--group)] px-2.5 py-1 text-[12px] text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>重试加载白板</span>
            </button>
          </div>
        ) : !ExcalidrawComp ? (
          <div
            role="status"
            aria-live="polite"
            className="flex h-full w-full items-center justify-center text-[12.5px] text-[var(--muted)]"
          >
            正在加载 Excalidraw 白板…
          </div>
        ) : (
          <div className="fc-excalidraw h-full min-h-0 w-full flex-1">
            <ExcalidrawComp
              key={board.id}
              excalidrawAPI={(api: unknown) => {
                apiRef.current = api as ExcalidrawApi
              }}
              theme={resolvedTheme}
              initialData={{
                elements: initialElements as never,
                appState: {
                  viewBackgroundColor: getCardBackgroundColor(resolvedTheme),
                },
              }}
              onChange={(elements) => {
                const next = JSON.stringify({ elements })
                if (next === lastJsonRef.current) return
                lastJsonRef.current = next
                pendingSceneRef.current = { boardId: board.id, json: next }
                if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current)
                saveTimerRef.current = window.setTimeout(() => {
                  saveTimerRef.current = null
                  const pending = pendingSceneRef.current
                  if (pending) {
                    pendingSceneRef.current = null
                    updateWhiteboardScene(pending.boardId, pending.json)
                  }
                }, 500)
              }}
            />
          </div>
        )}
      </div>
    </div>
  )
})

const NoteTabView = memo(function NoteTabView({
  noteId,
  inSplit = false,
}: {
  noteId: string
  inSplit?: boolean
}) {
  const note = useIdeStore((s) => s.notes.find((n) => n.id === noteId))
  const updateNote = useIdeStore((s) => s.updateNote)
  const flushPersistNow = useIdeStore((s) => s.flushPersistNow)
  const [mode, setMode] = useState<'edit' | 'split' | 'preview'>(inSplit ? 'edit' : 'split')
  const deferredContent = useDeferredValue(note?.content ?? '')

  if (!note) {
    return <div className="flex h-full items-center justify-center text-[12.5px] text-[var(--dim)]">笔记不存在</div>
  }

  return (
    <div className="flex h-full min-h-[260px] flex-col overflow-hidden">
      {!inSplit && <h1 className="sr-only">{getDisplayTitle(note.title, UNTITLED_NOTE_TITLE)}</h1>}
      <div className="flex h-[34px] shrink-0 items-center justify-between border-b border-[var(--border)] px-3">
        <input
          value={note.title}
          onChange={(e) => updateNote(note.id, { title: e.target.value })}
          placeholder={UNTITLED_NOTE_TITLE}
          aria-label="笔记标题"
          className="min-w-0 flex-1 rounded-[4px] bg-transparent px-1 text-[13px] font-medium text-[var(--ink)] placeholder:text-[var(--dim)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
        />
        <div className="flex items-center rounded-[6px] bg-[var(--group)] p-0.5 text-[11px]">
          {(
            [
              ['edit', '源码', Edit3],
              ['split', '分栏', Columns2],
              ['preview', '预览', Eye],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              aria-pressed={mode === id}
              onClick={() => setMode(id)}
              className={cn(
                'flex min-h-[24px] items-center gap-1 rounded-[4px] px-2 cursor-pointer',
                mode === id
                  ? 'bg-[var(--card)] font-medium text-[var(--ink)]'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]',
              )}
            >
              <Icon className="h-3 w-3" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
        {mode !== 'preview' && (
          <div
            className={cn(
              'min-h-[220px] min-w-0 md:h-full',
              mode === 'split'
                ? 'h-1/2 border-b border-[var(--border)] md:w-1/2 md:border-b-0 md:border-r'
                : 'h-full w-full',
            )}
          >
            <CodeEditor
              modelPath={`note://${note.id}/note.md`}
              value={note.content}
              language="markdown"
              onChange={(val) => updateNote(note.id, { content: val })}
              onSaveShortcut={() => void flushPersistNow()}
            />
          </div>
        )}
        {mode !== 'edit' && (
          <div
            className={cn(
              'min-h-0 flex-1 overflow-y-auto px-6 py-4 md:h-full',
              mode === 'split' ? 'md:w-1/2' : 'mx-auto w-full max-w-[72ch]',
            )}
          >
            <Suspense fallback={<MarkdownFallback content={deferredContent} />}>
              <LazyMarkdownView content={deferredContent} />
            </Suspense>
          </div>
        )}
      </div>
    </div>
  )
})

const ProblemTabView = memo(function ProblemTabView({
  problemId,
  tabId,
  inSplit = false,
}: {
  problemId: string
  tabId: string
  inSplit?: boolean
}) {
  const problem = useIdeStore((s) => s.problems.find((p) => p.id === problemId))
  const updateProblem = useIdeStore((s) => s.updateProblem)
  const diagnostics = useIdeStore((s) => s.diagnosticsByTarget[problemId] ?? EMPTY_DIAGNOSTICS)
  const setCursorLine = useIdeStore((s) => s.setCursorLine)
  const runActiveCode = useIdeStore((s) => s.runActiveCode)
  const flushPersistNow = useIdeStore((s) => s.flushPersistNow)

  const [showStatement, setShowStatement] = useState(!inSplit)
  const [editingStatement, setEditingStatement] = useState(false)

  if (!problem) {
    return <div className="flex h-full items-center justify-center text-[12.5px] text-[var(--dim)]">题目不存在</div>
  }

  return (
    <div className="flex h-full min-h-[260px] flex-col overflow-hidden md:flex-row">
      {showStatement ? (
        <div
          className={cn(
            'flex max-h-[42vh] shrink-0 flex-col border-b border-[var(--border)] overflow-hidden md:max-h-none md:border-b-0 md:border-r',
            inSplit ? 'md:w-[36%] md:min-w-[180px] md:max-w-[320px]' : 'md:w-[40%] md:min-w-[260px] md:max-w-[460px]',
          )}
        >
          {/* Quiet problem header */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] px-3.5 py-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[11.5px] text-[var(--dim)]">#{problem.code}</span>
                {inSplit ? (
                  <h2 className="truncate text-[13.5px] font-semibold text-[var(--ink)]">{problem.title}</h2>
                ) : (
                  <h1 className="truncate text-[13.5px] font-semibold text-[var(--ink)]">{problem.title}</h1>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                <span
                  className={cn(
                    'rounded-[4px] px-1.5 py-0.5 font-medium',
                    problem.difficulty === '简单'
                      ? 'bg-[var(--ok-soft)] text-[var(--ok)]'
                      : problem.difficulty === '困难'
                        ? 'bg-[var(--bad-soft)] text-[var(--bad)]'
                        : 'bg-[var(--warn-soft)] text-[var(--warn)]',
                  )}
                >
                  {problem.difficulty}
                </span>
                <select
                  aria-label="题目状态"
                  value={problem.status}
                  onChange={(e) =>
                    updateProblem(problem.id, { status: e.target.value as ProblemStatus })
                  }
                  className="min-h-[24px] rounded-[4px] border border-[var(--control-border)] bg-[var(--group)] px-1.5 text-[11px] text-[var(--ink-2)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] cursor-pointer"
                >
                  <option value="未开始">未开始</option>
                  <option value="练习中">练习中</option>
                  <option value="已完成">已完成</option>
                  <option value="需复习">需复习</option>
                </select>
                {problem.tags.map((tag) => (
                  <span key={tag} className="rounded-[4px] bg-[var(--group)] px-1.5 py-0.5 text-[var(--muted)]">
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => setEditingStatement((v) => !v)}
                aria-label={editingStatement ? '完成编辑题面' : '编辑题面'}
                title={editingStatement ? '完成编辑题面' : '编辑题面'}
                className="flex h-[24px] w-[24px] items-center justify-center rounded-[5px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
              >
                {editingStatement ? (
                  <Check className="h-3.5 w-3.5 text-[var(--ok)]" aria-hidden="true" />
                ) : (
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowStatement(false)}
                aria-label="收起题面"
                title="收起题面，专注代码"
                className="flex h-[24px] w-[24px] items-center justify-center rounded-[5px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
              >
                <PanelLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Problem body */}
          <div className="flex-1 overflow-y-auto px-4 py-3">
            {editingStatement ? (
              <textarea
                aria-label="题面内容"
                value={problem.statement}
                onChange={(e) => updateProblem(problem.id, { statement: e.target.value })}
                className="h-full min-h-[200px] w-full resize-none rounded-[4px] border border-[var(--control-border)] bg-transparent p-1.5 font-mono text-[12.5px] leading-relaxed text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
              />
            ) : (
              <Suspense fallback={<MarkdownFallback content={problem.statement} />}>
                <LazyMarkdownView content={problem.statement} />
              </Suspense>
            )}
          </div>
        </div>
      ) : (
        <div className="flex h-[28px] shrink-0 items-center justify-between border-b border-[var(--border)] bg-[var(--card)] px-2.5 md:h-auto md:w-[28px] md:flex-col md:justify-start md:border-b-0 md:border-r md:px-0 md:py-2">
          {!inSplit && <h1 className="sr-only">{problem.title}</h1>}
          <button
            type="button"
            onClick={() => setShowStatement(true)}
            aria-label="显示题面"
            title={`显示题面：#${problem.code} ${problem.title}`}
            className="flex min-h-[24px] min-w-[24px] items-center justify-center gap-1 rounded-[5px] px-1.5 text-[11.5px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer md:px-0"
          >
            <PanelLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="md:sr-only">显示题面</span>
          </button>
        </div>
      )}

      {/* Solution code editor */}
      <div className="min-h-[240px] min-w-0 flex-1">
        <CodeEditor
          modelPath={`problem://${problem.id}/solution.${problem.language}`}
          value={problem.solutionCode}
          language={problem.language}
          diagnostics={diagnostics}
          onChange={(val) => updateProblem(problem.id, { solutionCode: val })}
          onCursorLineChange={setCursorLine}
          onSaveShortcut={() => void flushPersistNow()}
          onRunShortcut={() => void runActiveCode({ tabId })}
        />
      </div>
    </div>
  )
})

const StatsTabView = memo(function StatsTabView() {
  const problems = useIdeStore((s) => s.problems)
  const files = useIdeStore((s) => s.files)
  const notes = useIdeStore((s) => s.notes)
  const runHistory = useIdeStore((s) => s.runHistory)
  const openTab = useIdeStore((s) => s.openTab)

  const doneCount = problems.filter((p) => p.status === '已完成').length
  const reviewList = problems.filter((p) => p.status === '需复习' || p.status === '练习中')
  const verifiedRuns = runHistory.filter((r) => r.verified)
  const passRate =
    verifiedRuns.length > 0
      ? `${Math.round((verifiedRuns.filter((r) => r.status === 'pass').length / verifiedRuns.length) * 100)}%`
      : '—'

  // Build real 84-day (12-week) activity heatmap from runHistory & entity updates
  const heatmapDays = useMemo(() => {
    const counts = new Map<string, number>()
    for (const r of runHistory) {
      const d = r.createdAt.slice(0, 10)
      counts.set(d, (counts.get(d) ?? 0) + 1)
    }
    for (const p of problems) {
      counts.set(p.updatedAt, (counts.get(p.updatedAt) ?? 0) + 1)
    }
    const today = new Date()
    const days: { date: string; count: number }[] = []
    for (let i = 83; i >= 0; i--) {
      const dt = new Date(today)
      dt.setDate(today.getDate() - i)
      const key = dt.toISOString().slice(0, 10)
      days.push({ date: key, count: counts.get(key) ?? 0 })
    }
    return days
  }, [runHistory, problems])

  const activeDays = useMemo(
    () => heatmapDays.filter((d) => d.count > 0).length,
    [heatmapDays],
  )
  const totalActivity = useMemo(
    () => heatmapDays.reduce((sum, d) => sum + d.count, 0),
    [heatmapDays],
  )

  const [focusedIndex, setFocusedIndex] = useState(0)
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
  const cellRefs = useRef<(HTMLButtonElement | null)[]>([])

  const readoutIndex = hoveredIndex ?? focusedIndex
  const readoutDay = heatmapDays[readoutIndex] ?? heatmapDays[0]

  const moveHeatmapFocus = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(heatmapDays.length - 1, nextIndex))
      setFocusedIndex(clamped)
      setHoveredIndex(null)
      const target = cellRefs.current[clamped]
      if (target) {
        target.focus()
        target.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
      }
    },
    [heatmapDays.length],
  )

  const handleHeatmapKeyDown = useCallback(
    (index: number, e: React.KeyboardEvent<HTMLButtonElement>) => {
      switch (e.key) {
        case 'ArrowRight':
          e.preventDefault()
          moveHeatmapFocus(index + 7)
          break
        case 'ArrowLeft':
          e.preventDefault()
          moveHeatmapFocus(index - 7)
          break
        case 'ArrowDown':
          e.preventDefault()
          moveHeatmapFocus(index + 1)
          break
        case 'ArrowUp':
          e.preventDefault()
          moveHeatmapFocus(index - 1)
          break
        case 'Home':
          e.preventDefault()
          moveHeatmapFocus(0)
          break
        case 'End':
          e.preventDefault()
          moveHeatmapFocus(heatmapDays.length - 1)
          break
      }
    },
    [heatmapDays.length, moveHeatmapFocus],
  )

  const heatLevelClass = (level: number) =>
    level === 0
      ? 'fc-heat-l0'
      : level === 1
        ? 'fc-heat-l1'
        : level === 2
          ? 'fc-heat-l2'
          : 'fc-heat-l3'

  return (
    <div className="h-full overflow-y-auto px-6 py-5">
      <div className="mx-auto max-w-[820px] space-y-5">
        <div>
          <h1 className="text-[16px] font-semibold text-[var(--ink)]">学习与编码统计</h1>
          <p className="mt-0.5 text-[12px] text-[var(--muted)]">
            全部数据来自真实题目状态与运行记录，无伪造样本曲线。
          </p>
        </div>

        {/* 4 quiet KPI tiles */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[
            { label: '已完成题目', value: `${doneCount} / ${problems.length}` },
            { label: '待复习 / 练习中', value: String(reviewList.length) },
            { label: '真实运行通过率', value: passRate },
            { label: '代码文件 / 笔记', value: `${files.length} / ${notes.length}` },
          ].map((kpi) => (
            <div key={kpi.label} className="rounded-[8px] border border-[var(--border)] bg-[var(--group)] p-3">
              <div className="text-[11.5px] text-[var(--muted)]">{kpi.label}</div>
              <div className="mt-1 font-mono text-[18px] font-semibold text-[var(--ink)] num">
                {kpi.value}
              </div>
            </div>
          ))}
        </div>

        {/* 12-week heatmap */}
        <section
          aria-labelledby="stats-heatmap-heading"
          className="rounded-[8px] border border-[var(--border)] bg-[var(--group)] p-3.5"
        >
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <h2 id="stats-heatmap-heading" className="font-medium text-[var(--ink)]">
              近 12 周活跃热力图
            </h2>
            <span className="text-[11.5px] text-[var(--muted)] num">
              活跃 {activeDays} 天 · 共 {totalActivity} 次记录
            </span>
          </div>
          <div className="overflow-x-auto pb-1">
            <div
              role="grid"
              aria-label="近 12 周活跃热力图"
              onMouseLeave={() => setHoveredIndex(null)}
              className="inline-flex flex-col gap-1"
            >
              {Array.from({ length: 7 }, (_, row) => (
                <div key={row} role="row" className="flex gap-1">
                  {Array.from({ length: 12 }, (_, col) => {
                    const idx = col * 7 + row
                    const d = heatmapDays[idx]
                    if (!d) return null
                    const level = d.count === 0 ? 0 : d.count === 1 ? 1 : d.count <= 3 ? 2 : 3
                    const label = `${d.date}：${d.count} 次记录`
                    return (
                      <button
                        key={d.date}
                        ref={(el) => {
                          cellRefs.current[idx] = el
                        }}
                        type="button"
                        role="gridcell"
                        tabIndex={focusedIndex === idx ? 0 : -1}
                        aria-label={label}
                        data-level={level}
                        onFocus={() => setFocusedIndex(idx)}
                        onMouseEnter={() => setHoveredIndex(idx)}
                        onKeyDown={(e) => handleHeatmapKeyDown(idx, e)}
                        className={cn(
                          'fc-heat-cell h-3.5 w-3.5 cursor-pointer',
                          heatLevelClass(level),
                        )}
                      />
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2 text-[11px] text-[var(--muted)]">
            <span
              data-testid="heatmap-readout"
              aria-live="polite"
              className="min-h-[16px] font-mono text-[var(--ink-2)] num"
            >
              {readoutDay ? `${readoutDay.date}：${readoutDay.count} 次记录` : ''}
            </span>
            <div aria-label="活跃度图例" className="flex items-center gap-2.5">
              {[
                { level: 0, label: '0 次' },
                { level: 1, label: '1 次' },
                { level: 2, label: '2–3 次' },
                { level: 3, label: '4+ 次' },
              ].map((item) => (
                <span key={item.level} className="inline-flex items-center gap-1">
                  <span
                    aria-hidden="true"
                    className={cn('fc-heat-cell inline-block h-3 w-3', heatLevelClass(item.level))}
                  />
                  <span className="num">{item.label}</span>
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Review Queue & Run History */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <section className="rounded-[8px] border border-[var(--border)] bg-[var(--group)] p-3.5">
            <h2 className="mb-2 text-[12.5px] font-medium text-[var(--ink)]">
              今日待复习队列 ({reviewList.length})
            </h2>
            <div className="space-y-1">
              {reviewList.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => openTab('problem', p.id)}
                  className="flex h-[28px] w-full items-center justify-between rounded-[6px] bg-[var(--card)] px-2.5 text-[12px] text-[var(--ink)] hover:bg-[var(--active)] cursor-pointer"
                >
                  <span className="truncate">
                    <span className="mr-1.5 font-mono text-[11px] text-[var(--dim)]">#{p.code}</span>
                    {p.title}
                  </span>
                  <span className="shrink-0 text-[11px] text-[var(--warn)]">{p.status}</span>
                </button>
              ))}
              {reviewList.length === 0 && (
                <p className="py-3 text-[12px] text-[var(--dim)]">当前没有待复习题目</p>
              )}
            </div>
          </section>

          <section className="rounded-[8px] border border-[var(--border)] bg-[var(--group)] p-3.5">
            <h2 className="mb-2 text-[12.5px] font-medium text-[var(--ink)]">
              最近运行记录 ({runHistory.length})
            </h2>
            <div className="space-y-1">
              {runHistory.slice(0, 8).map((r) => (
                <div
                  key={r.id}
                  className="flex h-[28px] items-center justify-between rounded-[6px] bg-[var(--card)] px-2.5 text-[12px]"
                >
                  <span className="truncate text-[var(--ink-2)]">{r.targetTitle}</span>
                  <span className="flex shrink-0 items-center gap-2 font-mono text-[11px]">
                    <span
                      className={cn(
                        r.status === 'pass'
                          ? 'text-[var(--ok)]'
                          : r.status === 'fail' || r.status === 'compile-error'
                            ? 'text-[var(--bad)]'
                            : 'text-[var(--muted)]',
                      )}
                    >
                      {r.status === 'pass'
                        ? 'PASS'
                        : r.status === 'fail'
                          ? `${r.passed}/${r.total}`
                          : r.status === 'compile-error'
                            ? 'CE'
                            : 'PREVIEW'}
                    </span>
                    {r.ms > 0 && <span className="text-[var(--dim)] num">{r.ms}ms</span>}
                  </span>
                </div>
              ))}
              {runHistory.length === 0 && (
                <p className="py-3 text-[12px] text-[var(--dim)]">尚未运行过代码，按 ⌘↵ 即可运行</p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
})

export const TabPane = memo(function TabPane({
  tab,
  inSplit = false,
}: {
  tab: IdeTab
  inSplit?: boolean
}) {
  const file = useIdeStore((s) => (tab.kind === 'file' ? s.files.find((f) => f.id === tab.refId) : null))
  const updateFileContent = useIdeStore((s) => s.updateFileContent)
  const diagnostics = useIdeStore((s) => s.diagnosticsByTarget[tab.refId] ?? EMPTY_DIAGNOSTICS)
  const setCursorLine = useIdeStore((s) => s.setCursorLine)
  const runActiveCode = useIdeStore((s) => s.runActiveCode)
  const flushPersistNow = useIdeStore((s) => s.flushPersistNow)

  if (tab.kind === 'file') {
    if (!file) {
      return <div className="flex h-full items-center justify-center text-[12.5px] text-[var(--dim)]">文件不存在</div>
    }
    return (
      <div className="flex h-full min-h-[240px] flex-col overflow-hidden">
        {!inSplit && <h1 className="sr-only">{file.name}</h1>}
        <CodeEditor
          modelPath={`file://${file.id}/${file.name}`}
          value={file.content}
          language={file.language}
          diagnostics={diagnostics}
          onChange={(val) => updateFileContent(file.id, val)}
          onCursorLineChange={setCursorLine}
          onSaveShortcut={() => void flushPersistNow()}
          onRunShortcut={() => void runActiveCode({ tabId: tab.id })}
        />
      </div>
    )
  }

  if (tab.kind === 'problem') return <ProblemTabView problemId={tab.refId} tabId={tab.id} inSplit={inSplit} />
  if (tab.kind === 'note') return <NoteTabView noteId={tab.refId} inSplit={inSplit} />
  if (tab.kind === 'whiteboard') return <WhiteboardTabView boardId={tab.refId} inSplit={inSplit} />
  return <StatsTabView />
})
