import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Bug,
  Check,
  Clock,
  FileCode,
  MoreHorizontal,
  PanelLeftOpen,
  Pause,
  PenTool,
  Play,
  Save,
  Sparkles,
  X,
} from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import AppShell from '../components/AppShell'
import { CodeDiffViewer, CodeEditor } from '../components/CodeEditor'
import DebugUnderstandPane from '../components/DebugUnderstandPane'
import ErrorBoundary from '../components/ErrorBoundary'
import ExcalidrawBoard from '../components/ExcalidrawBoard'
import WorkspaceBottomDock, { type WorkspaceDockTab } from '../components/workspace/WorkspaceBottomDock'
import WorkspaceLeftRail from '../components/workspace/WorkspaceLeftRail'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Select,
} from '../components/ui'
import { isModuleEnabled } from '../core/config'
import { selectActiveBoard, selectActiveProblem, useStoreShallow } from '../lib/store'
import { cn } from '../lib/utils'
import { checkCppSyntax } from '../services/syntax'
import { useConfigStore } from '../stores/useConfigStore'

function formatTimerClock(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export default function WorkspaceApp() {
  const { id: routeProblemId } = useParams()
  const navigate = useNavigate()

  const { backend, canvasEnabled, debugEnabled, aiEnabled, templatesEnabled } = useConfigStore(
    useShallow((s) => ({
      backend: s.config.backend,
      canvasEnabled: isModuleEnabled(s.config, 'tool-canvas'),
      debugEnabled: isModuleEnabled(s.config, 'tool-debug'),
      aiEnabled: isModuleEnabled(s.config, 'tool-ai'),
      templatesEnabled: isModuleEnabled(s.config, 'tool-templates'),
    })),
  )

  const {
    problems,
    templates,
    activeProblem,
    activeBoard,
    activeFileId,
    setActiveFileId,
    selectProblem,
    showCanvas,
    showDebug,
    showAi,
    setShowCanvas,
    setShowDebug,
    setShowAi,
    updateFileContent,
    createFile,
    renameFile,
    reorderOrMoveFile,
    deleteFile,
    createFolder,
    saveVersionSnapshot,
    restoreVersion,
    toggleBreakpoint,
    toggleBreakpointEnabled,
    updateBreakpointCondition,
    updateCompilerConfig,
    updateStdin,
    runProblemWithBackend,
    addTestCase,
    updateTestCase,
    deleteTestCase,
    setActiveBoard,
    createBoard,
    duplicateBoard,
    deleteBoard,
    saveBoardSnapshot,
    restoreBoardSnapshot,
    updateBoardContent,
    updateProblem,
    logStudySession,
    lastRun,
    saving,
  } = useStoreShallow((s) => ({
    problems: s.problems,
    templates: s.templates,
    activeProblem: selectActiveProblem(s),
    activeBoard: selectActiveBoard(s),
    activeFileId: s.activeFileId,
    setActiveFileId: s.setActiveFileId,
    selectProblem: s.selectProblem,
    showCanvas: s.showCanvas,
    showDebug: s.showDebug,
    showAi: s.showAi,
    setShowCanvas: s.setShowCanvas,
    setShowDebug: s.setShowDebug,
    setShowAi: s.setShowAi,
    updateFileContent: s.updateFileContent,
    createFile: s.createFile,
    renameFile: s.renameFile,
    reorderOrMoveFile: s.reorderOrMoveFile,
    deleteFile: s.deleteFile,
    createFolder: s.createFolder,
    saveVersionSnapshot: s.saveVersionSnapshot,
    restoreVersion: s.restoreVersion,
    toggleBreakpoint: s.toggleBreakpoint,
    toggleBreakpointEnabled: s.toggleBreakpointEnabled,
    updateBreakpointCondition: s.updateBreakpointCondition,
    updateCompilerConfig: s.updateCompilerConfig,
    updateStdin: s.updateStdin,
    runProblemWithBackend: s.runProblemWithBackend,
    addTestCase: s.addTestCase,
    updateTestCase: s.updateTestCase,
    deleteTestCase: s.deleteTestCase,
    setActiveBoard: s.setActiveBoard,
    createBoard: s.createBoard,
    duplicateBoard: s.duplicateBoard,
    deleteBoard: s.deleteBoard,
    saveBoardSnapshot: s.saveBoardSnapshot,
    restoreBoardSnapshot: s.restoreBoardSnapshot,
    updateBoardContent: s.updateBoardContent,
    updateProblem: s.updateProblem,
    logStudySession: s.logStudySession,
    lastRun: s.lastRun,
    saving: s.saving,
  }))

  const debugGroupEnabled = debugEnabled || aiEnabled

  useEffect(() => {
    if (routeProblemId && routeProblemId !== activeProblem.id) {
      const exists = problems.some((p) => p.id === routeProblemId)
      if (exists) {
        selectProblem(routeProblemId)
      } else {
        navigate('/workspace', { replace: true })
      }
    }
  }, [routeProblemId, activeProblem.id, problems, selectProblem, navigate])

  const [railOpen, setRailOpen] = useState(true)
  const [railWidth, setRailWidth] = useState(280)
  const [companionWidth, setCompanionWidth] = useState(440)
  const [openFileIds, setOpenFileIds] = useState<string[]>([])
  const [selectedLine, setSelectedLine] = useState(1)
  const [diffVersionCode, setDiffVersionCode] = useState<{ title: string; code: string } | null>(null)

  const [dockOpen, setDockOpen] = useState(false)
  const [dockTab, setDockTab] = useState<WorkspaceDockTab>('cases')
  const [dockHeight, setDockHeight] = useState(208)

  const [frameIndex, setFrameIndex] = useState(0)
  const [running, setRunning] = useState(false)
  const [companionExpanded, setCompanionExpanded] = useState(false)
  const [mobilePane, setMobilePane] = useState<'code' | 'rail' | 'companion'>('code')
  const importCodeRef = useRef<HTMLInputElement>(null)

  // F7: Focus study timer
  const [timerRunning, setTimerRunning] = useState(false)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [loggedToast, setLoggedToast] = useState('')

  useEffect(() => {
    if (!timerRunning) return
    const id = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000)
    return () => window.clearInterval(id)
  }, [timerRunning])

  const commitTimerSession = () => {
    const mins = Math.max(1, Math.round(elapsedSeconds / 60))
    logStudySession(activeProblem.id, mins)
    setTimerRunning(false)
    setElapsedSeconds(0)
    setLoggedToast(`已记录 ${mins} 分钟`)
    window.setTimeout(() => setLoggedToast(''), 1800)
  }

  // Resizable split panes (ported from dev, clamped cleanly to viewport)
  const railDragRef = useRef<{ x: number; w: number } | null>(null)
  const compDragRef = useRef<{ x: number; w: number } | null>(null)

  const activeFile = useMemo(
    () => activeProblem.files.find((f) => f.id === activeFileId) ?? activeProblem.files[0],
    [activeProblem.files, activeFileId],
  )

  useEffect(() => {
    setOpenFileIds(activeProblem.files.map((f) => f.id))
    setFrameIndex(0)
    setSelectedLine(1)
  }, [activeProblem.id])

  useEffect(() => {
    setOpenFileIds((prev) => {
      const valid = prev.filter((fid) => activeProblem.files.some((f) => f.id === fid))
      if (activeFile && !valid.includes(activeFile.id)) valid.push(activeFile.id)
      return valid
    })
  }, [activeProblem.files, activeFile])

  const triggerRun = useCallback(
    async (singleCaseId?: string) => {
      setRunning(true)
      setDockOpen(true)
      setDockTab('output')
      try {
        await runProblemWithBackend(backend, singleCaseId)
      } finally {
        setRunning(false)
      }
    },
    [backend, runProblemWithBackend],
  )

  const shortcutStateRef = useRef({
    problemId: activeProblem.id,
    fileId: activeFile?.id,
    triggerRun,
    saveVersionSnapshot,
  })
  shortcutStateRef.current = {
    problemId: activeProblem.id,
    fileId: activeFile?.id,
    triggerRun,
    saveVersionSnapshot,
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey
      if (!meta) return
      const key = e.key.toLowerCase()
      if (key === 'b') {
        e.preventDefault()
        setRailOpen((v) => !v)
        return
      }
      const target = e.target as HTMLElement | null
      if (target?.closest('.monaco-editor')) return

      if (key === 's') {
        e.preventDefault()
        const { problemId, fileId, saveVersionSnapshot: saveSnap } = shortcutStateRef.current
        if (fileId) saveSnap(problemId, fileId, '快捷键快照')
      } else if (e.key === 'Enter') {
        e.preventDefault()
        void shortcutStateRef.current.triggerRun()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const diagnostics = useMemo(() => {
    if (!activeFile || (activeFile.lang !== 'cpp' && activeFile.lang !== 'h')) return []
    return checkCppSyntax(activeFile.content)
  }, [activeFile])

  const breakpointLines = useMemo(() => activeProblem.breakpoints.map((b) => b.line), [activeProblem.breakpoints])
  const disabledBreakpointLines = useMemo(
    () => activeProblem.breakpoints.filter((b) => !b.enabled).map((b) => b.line),
    [activeProblem.breakpoints],
  )

  const passedCount = useMemo(
    () => activeProblem.cases.filter((c) => c.status === 'pass').length,
    [activeProblem.cases],
  )
  const problemSelectItems = useMemo(
    () => problems.map((p) => ({ value: p.id, label: `${p.id} ${p.title}` })),
    [problems],
  )

  const showCanvasPane = showCanvas && canvasEnabled
  const showDebugPane = (showDebug || showAi) && debugGroupEnabled && !showCanvasPane
  const hasCompanion = showCanvasPane || showDebugPane
  const activeDebugLine = showDebugPane && debugEnabled ? activeProblem.debugFrames[frameIndex]?.line : undefined
  const openTabs = useMemo(
    () => activeProblem.files.filter((f) => openFileIds.includes(f.id)),
    [activeProblem.files, openFileIds],
  )

  const scopedLastStderr = lastRun && lastRun.problemId === activeProblem.id ? lastRun.stderr : undefined

  const closeTab = (fid: string) => {
    if (openTabs.length <= 1) return
    const next = openFileIds.filter((x) => x !== fid)
    setOpenFileIds(next)
    if (activeFile?.id === fid && next.length) {
      setActiveFileId(next[next.length - 1])
    }
  }

  const toggleCompanion = (target: 'canvas' | 'debug') => {
    if (target === 'canvas') {
      const next = !showCanvasPane
      setShowCanvas(next)
      setShowDebug(false)
      setShowAi(false)
      if (!next) {
        setCompanionExpanded(false)
        setMobilePane('code')
      } else {
        setMobilePane('companion')
        if (typeof window !== 'undefined' && window.innerWidth < 1560) setRailOpen(false)
      }
      return
    }
    const next = !showDebugPane
    setShowCanvas(false)
    setShowDebug(next && debugEnabled)
    setShowAi(next && !debugEnabled && aiEnabled)
    if (!next) {
      setCompanionExpanded(false)
      setMobilePane('code')
    } else {
      setMobilePane('companion')
      if (typeof window !== 'undefined' && window.innerWidth < 1480) setRailOpen(false)
    }
  }

  const formatCode = () => {
    if (!activeFile) return
    let indent = 0
    const formatted = activeFile.content.split('\n').map((raw) => {
      const t = raw.trim()
      if (!t) return ''
      if (t.startsWith('}')) indent = Math.max(0, indent - 1)
      const out = `${'  '.repeat(indent)}${t}`
      if (t.endsWith('{')) indent += 1
      return out
    })
    updateFileContent(activeProblem.id, activeFile.id, formatted.join('\n'))
  }

  const exportFile = () => {
    if (!activeFile) return
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = activeFile.name
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImportCode = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !activeFile) return
    const reader = new FileReader()
    reader.onload = () => updateFileContent(activeProblem.id, activeFile.id, String(reader.result))
    reader.readAsText(file)
    e.target.value = ''
  }

  return (
    <AppShell flush>
      <input
        ref={importCodeRef}
        type="file"
        accept=".cpp,.c,.h,.hpp,.txt,.md"
        aria-label="导入代码文件"
        className="sr-only"
        onChange={handleImportCode}
      />

      {/* Narrow-screen view switcher (< lg only) */}
      <div className="flex items-center justify-between gap-2 px-2 pt-2 text-[length:var(--text-xs)] lg:hidden">
        <div className="flex items-center gap-1">
          {(
            [
              ['code', '代码'],
              ['rail', '题面与文件'],
              ...(hasCompanion ? [['companion', showCanvasPane ? '画板' : '调试 / AI']] : []),
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setMobilePane(k as 'code' | 'rail' | 'companion')}
              className={cn(
                'rounded-[var(--radius-sm)] px-3 py-1 font-medium transition-colors duration-[var(--m-in)] cursor-pointer',
                mobilePane === k ? 'bg-[var(--surface-2)] text-[var(--ink)]' : 'text-[var(--muted)]',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <Select
          aria-label="移动端切换题目"
          size="xs"
          value={activeProblem.id}
          onValueChange={(id) => {
            selectProblem(id)
            navigate(`/workspace/${id}`)
          }}
          items={problemSelectItems}
          className="max-w-[168px]"
        />
      </div>

      {/* Main Floating Split Panes (Full-height 3-pane IDE, tight 6px splitters, zero top bar) */}
      <div className="flex min-h-0 flex-1 gap-0 overflow-hidden p-2 lg:pl-0">
        {(railOpen || mobilePane === 'rail') && !companionExpanded && (
          <>
            <WorkspaceLeftRail
              problem={activeProblem}
              problemSelectItems={problemSelectItems}
              activeFile={activeFile}
              openFileIds={openFileIds}
              templates={templates}
              templatesEnabled={templatesEnabled}
              widthPx={railWidth}
              onSelectProblem={(id) => {
                selectProblem(id)
                navigate(`/workspace/${id}`)
              }}
              onCollapseRail={() => setRailOpen(false)}
              onSelectFile={(fid) => {
                setActiveFileId(fid)
                if (!openFileIds.includes(fid)) setOpenFileIds((p) => [...p, fid])
              }}
              onCreateFile={(name, folder) => createFile(activeProblem.id, name, folder)}
              onRenameFile={(fid, name) => renameFile(activeProblem.id, fid, name)}
              onReorderOrMoveFile={(fid, folder, targetFid, pos) =>
                reorderOrMoveFile(activeProblem.id, fid, folder, targetFid, pos)
              }
              onDeleteFile={(fid) => deleteFile(activeProblem.id, fid)}
              onCreateFolder={(name) => createFolder(activeProblem.id, name)}
              onRequestImportCode={() => importCodeRef.current?.click()}
              onInsertSnippet={(snippet) => {
                if (!activeFile) return
                updateFileContent(activeProblem.id, activeFile.id, `${activeFile.content.trimEnd()}\n\n${snippet}\n`)
              }}
              onUpdateIdeaNote={(ideaNote) => updateProblem(activeProblem.id, { ideaNote })}
              onFillStdin={(input) => {
                updateStdin(activeProblem.id, input)
                setDockOpen(true)
                setDockTab('stdin')
              }}
              onSaveSnapshot={(note) => {
                if (activeFile) saveVersionSnapshot(activeProblem.id, activeFile.id, note)
              }}
              onRestoreVersion={(vid) => restoreVersion(activeProblem.id, vid)}
              onOpenDiff={setDiffVersionCode}
              className={cn(mobilePane === 'rail' ? 'flex lg:flex' : 'hidden', railOpen && 'lg:flex')}
            />
            {railOpen && (
              <div
                role="separator"
                tabIndex={0}
                aria-orientation="vertical"
                aria-label="调整左侧栏宽度"
                aria-valuemin={220}
                aria-valuemax={420}
                aria-valuenow={railWidth}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight') {
                    e.preventDefault()
                    setRailWidth((w) => Math.min(420, w + 16))
                  }
                  if (e.key === 'ArrowLeft') {
                    e.preventDefault()
                    setRailWidth((w) => Math.max(220, w - 16))
                  }
                }}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId)
                  railDragRef.current = { x: e.clientX, w: railWidth }
                }}
                onPointerMove={(e) => {
                  if (!railDragRef.current) return
                  const next = railDragRef.current.w + (e.clientX - railDragRef.current.x)
                  setRailWidth(Math.max(220, Math.min(420, next)))
                }}
                onPointerUp={() => {
                  railDragRef.current = null
                }}
                className="group hidden w-1.5 shrink-0 cursor-col-resize items-center justify-center lg:flex"
              >
                <span className="h-8 w-0.5 rounded-full bg-transparent transition-colors duration-[var(--m-in)] group-hover:bg-[var(--accent)]/60" />
              </div>
            )}
          </>
        )}

        {/* Center Monaco Editor + Unified Command Header + Bottom Dock */}
        {!companionExpanded && (
          <section
            aria-label="代码编辑区"
            className={cn(
              '@container min-w-0 flex-1 flex-col overflow-hidden rounded-[var(--radius-xl)] border border-[var(--line)] bg-[var(--surface)] lg:flex lg:min-w-[360px]',
              mobilePane === 'code' ? 'flex' : 'hidden',
            )}
          >
            {/* Unified Editor Tabs & Action Bar */}
            <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--surface)] px-2">
              <div className="fc-no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
                {!railOpen && (
                  <>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label="展开左栏"
                      title="展开左栏 (⌘B)"
                      onClick={() => setRailOpen(true)}
                      className="hidden shrink-0 lg:inline-flex"
                    >
                      <PanelLeftOpen className="h-3.5 w-3.5" />
                    </Button>
                    <Select
                      aria-label="快捷切换题目"
                      size="xs"
                      value={activeProblem.id}
                      onValueChange={(id) => {
                        selectProblem(id)
                        navigate(`/workspace/${id}`)
                      }}
                      items={problemSelectItems}
                      className="hidden max-w-[168px] shrink-0 border-transparent bg-transparent hover:bg-[var(--surface-2)] xl:inline-flex"
                    />
                  </>
                )}
                {openTabs.map((file) => {
                  const active = file.id === activeFile?.id
                  return (
                    <div
                      key={file.id}
                      className={cn(
                        'flex h-7 shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-[length:var(--text-xs)] transition-colors duration-[var(--m-in)]',
                        active
                          ? 'bg-[var(--surface-2)] font-medium text-[var(--ink)]'
                          : 'text-[var(--muted)] hover:bg-[var(--surface-2)]/50 hover:text-[var(--ink)]',
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveFileId(file.id)}
                        className="flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileCode className="h-3 w-3" />
                        <span>{file.name}</span>
                      </button>
                      {openTabs.length > 1 && (
                        <button
                          type="button"
                          aria-label={`关闭 ${file.name}`}
                          onClick={() => closeTab(file.id)}
                          className="text-[var(--faint)] hover:text-[var(--ink)] cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {saving && (
                  <span className="mr-1 hidden text-[length:var(--text-micro)] text-[var(--faint)] @[720px]:inline">已保存</span>
                )}

                {/* Focus Study Timer */}
                <div className="hidden items-center gap-0.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)]/70 px-1 py-0.5 @[620px]:flex">
                  <button
                    type="button"
                    aria-label={timerRunning ? '暂停专注计时' : '开始专注计时'}
                    title={timerRunning ? '暂停专注计时' : '开始专注计时'}
                    onClick={() => setTimerRunning((v) => !v)}
                    className="flex h-6 items-center gap-1 rounded-[var(--radius-xs)] px-1.5 font-mono text-[length:var(--text-xs)] text-[var(--ink-2)] transition-colors duration-[var(--m-in)] hover:bg-[var(--surface)] hover:text-[var(--ink)] cursor-pointer num"
                  >
                    {timerRunning ? (
                      <Pause className="h-3 w-3 text-[var(--accent-ink)]" />
                    ) : (
                      <Clock className="h-3 w-3 text-[var(--muted)]" />
                    )}
                    <span>{loggedToast || formatTimerClock(elapsedSeconds)}</span>
                  </button>
                  {elapsedSeconds > 0 && (
                    <button
                      type="button"
                      aria-label="记录本次专注时长"
                      title="记录到今日学习时长"
                      onClick={commitTimerSession}
                      className="flex h-6 w-6 items-center justify-center rounded-[var(--radius-xs)] text-[var(--ok)] transition-colors duration-[var(--m-in)] hover:bg-[var(--ok-soft)] cursor-pointer"
                    >
                      <Check className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <Button
                  size="xs"
                  variant={dockOpen ? 'secondary' : 'ghost'}
                  title={`测试用例 (${passedCount}/${activeProblem.cases.length})`}
                  onClick={() => setDockOpen((v) => !v)}
                >
                  <span className="num">
                    <span className="hidden @[460px]:inline">用例 </span>
                    {passedCount}/{activeProblem.cases.length}
                  </span>
                </Button>

                {canvasEnabled && (
                  <Button
                    size="xs"
                    variant={showCanvasPane ? 'secondary' : 'ghost'}
                    title="推演画板"
                    onClick={() => toggleCompanion('canvas')}
                  >
                    <PenTool className="h-3.5 w-3.5" />
                    <span className="hidden @[540px]:inline">画板</span>
                  </Button>
                )}

                {debugGroupEnabled && (
                  <Button
                    size="xs"
                    variant={showDebugPane ? 'secondary' : 'ghost'}
                    title={debugEnabled && aiEnabled ? '调试 / AI' : debugEnabled ? '调试' : 'AI 走查'}
                    onClick={() => toggleCompanion('debug')}
                  >
                    {debugEnabled ? <Bug className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
                    <span className="hidden @[560px]:inline">
                      {debugEnabled && aiEnabled ? '调试 / AI' : debugEnabled ? '调试' : 'AI 走查'}
                    </span>
                  </Button>
                )}

                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="保存快照"
                  title="保存快照 (⌘S)"
                  onClick={() => activeFile && saveVersionSnapshot(activeProblem.id, activeFile.id, '手动快照')}
                  className="hidden @[480px]:inline-flex"
                >
                  <Save className="h-3.5 w-3.5" />
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="icon-sm" variant="ghost" aria-label="代码操作">
                      <MoreHorizontal className="h-3.5 w-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onSelect={() => activeFile && saveVersionSnapshot(activeProblem.id, activeFile.id, '手动快照')}
                    >
                      保存代码快照 (⌘S)
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={formatCode}>格式化缩进</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => importCodeRef.current?.click()}>导入本地文件</DropdownMenuItem>
                    <DropdownMenuItem onSelect={exportFile}>导出当前文件</DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => {
                        setDockOpen(true)
                        setDockTab('config')
                      }}
                    >
                      编译配置（{activeProblem.standard}）
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <Button size="xs" variant="primary" loading={running} onClick={() => void triggerRun()}>
                  <Play className="h-3 w-3" />
                  <span>运行</span>
                </Button>
              </div>
            </div>

            {/* Monaco Surface */}
            <div className="min-h-0 flex-1 bg-[var(--surface)]">
              <ErrorBoundary compact title="编辑器异常" description="你可以重试加载当前编辑器视图。">
                {activeFile && (
                  <CodeEditor
                    value={activeFile.content}
                    language={activeFile.lang}
                    onChange={(val) => updateFileContent(activeProblem.id, activeFile.id, val)}
                    breakpoints={breakpointLines}
                    disabledBreakpoints={disabledBreakpointLines}
                    activeDebugLine={activeDebugLine}
                    diagnostics={diagnostics}
                    onToggleBreakpoint={(ln) => toggleBreakpoint(activeProblem.id, ln)}
                    onCursorLineChange={setSelectedLine}
                    onSaveShortcut={() => saveVersionSnapshot(activeProblem.id, activeFile.id, '快捷键快照')}
                    onRunShortcut={() => void triggerRun()}
                  />
                )}
              </ErrorBoundary>
            </div>

            {/* Bottom Drawer */}
            {dockOpen && (
              <WorkspaceBottomDock
                problem={activeProblem}
                passedCount={passedCount}
                dockTab={dockTab}
                dockHeight={dockHeight}
                lastRun={lastRun}
                diagnostics={diagnostics}
                onDockTabChange={setDockTab}
                onDockHeightChange={setDockHeight}
                onClose={() => setDockOpen(false)}
                onRunSingleCase={(cid) => void triggerRun(cid)}
                onAddCase={(label, input, expect) => addTestCase(activeProblem.id, label, input, expect)}
                onUpdateCase={(cid, patch) => updateTestCase(activeProblem.id, cid, patch)}
                onDeleteCase={(cid) => deleteTestCase(activeProblem.id, cid)}
                onUpdateStdin={(val) => updateStdin(activeProblem.id, val)}
                onUpdateCompilerConfig={(patch) => updateCompilerConfig(activeProblem.id, patch)}
              />
            )}
          </section>
        )}

        {/* Right Companion Pane */}
        {hasCompanion && (
          <>
            {!companionExpanded && (
              <div
                role="separator"
                tabIndex={0}
                aria-orientation="vertical"
                aria-label="调整右侧辅助面板宽度"
                aria-valuemin={320}
                aria-valuemax={680}
                aria-valuenow={companionWidth}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowLeft') {
                    e.preventDefault()
                    setCompanionWidth((w) => Math.min(680, w + 16))
                  }
                  if (e.key === 'ArrowRight') {
                    e.preventDefault()
                    setCompanionWidth((w) => Math.max(320, w - 16))
                  }
                }}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId)
                  compDragRef.current = { x: e.clientX, w: companionWidth }
                }}
                onPointerMove={(e) => {
                  if (!compDragRef.current) return
                  const next = compDragRef.current.w + (compDragRef.current.x - e.clientX)
                  setCompanionWidth(Math.max(320, Math.min(680, next)))
                }}
                onPointerUp={() => {
                  compDragRef.current = null
                }}
                className="group hidden w-1.5 shrink-0 cursor-col-resize items-center justify-center lg:flex"
              >
                <span className="h-8 w-0.5 rounded-full bg-transparent transition-colors duration-[var(--m-in)] group-hover:bg-[var(--accent)]/60" />
              </div>
            )}

            <aside
              aria-label="辅助推演与调试面板"
              style={!companionExpanded ? ({ '--ws-comp-w': `${companionWidth}px` } as React.CSSProperties) : undefined}
              className={cn(
                'min-h-0 flex-col overflow-hidden rounded-[var(--radius-xl)] border border-[var(--line)] bg-[var(--surface)] lg:flex',
                mobilePane === 'companion' ? 'flex w-full' : 'hidden',
                companionExpanded ? 'flex-1' : 'w-full shrink-0 lg:w-[var(--ws-comp-w,440px)]',
              )}
            >
              {showCanvasPane && (
                <ExcalidrawBoard
                  boards={activeProblem.boards}
                  activeBoard={activeBoard}
                  expanded={companionExpanded}
                  onToggleExpand={() => setCompanionExpanded((v) => !v)}
                  onSelectBoard={(bid) => setActiveBoard(activeProblem.id, bid)}
                  onCreateBoard={(name) => createBoard(activeProblem.id, name)}
                  onDuplicateBoard={(bid) => duplicateBoard(activeProblem.id, bid)}
                  onDeleteBoard={(bid) => deleteBoard(activeProblem.id, bid)}
                  onSaveSnapshot={(bid) => saveBoardSnapshot(activeProblem.id, bid)}
                  onRestoreSnapshot={(bid, idx) => restoreBoardSnapshot(activeProblem.id, bid, idx)}
                  onUpdateScene={(sceneData) => updateBoardContent(activeProblem.id, activeBoard.id, { sceneData })}
                />
              )}

              {showDebugPane && (
                <DebugUnderstandPane
                  problem={activeProblem}
                  activeCode={activeFile?.content ?? ''}
                  selectedLine={selectedLine}
                  lastStderr={scopedLastStderr}
                  frames={activeProblem.debugFrames}
                  breakpoints={activeProblem.breakpoints}
                  frameIndex={frameIndex}
                  showDebugTab={debugEnabled}
                  showAiTab={aiEnabled}
                  preferAiTab={showAi && !showDebug}
                  expanded={companionExpanded}
                  onToggleExpand={() => setCompanionExpanded((v) => !v)}
                  onFrameChange={setFrameIndex}
                  onToggleBreakpointEnabled={(ln) => toggleBreakpointEnabled(activeProblem.id, ln)}
                  onUpdateBreakpointCondition={(ln, cond) => updateBreakpointCondition(activeProblem.id, ln, cond)}
                />
              )}
            </aside>
          </>
        )}
      </div>

      {/* Snapshot Diff Dialog */}
      <Dialog open={Boolean(diffVersionCode)} onOpenChange={(open) => !open && setDiffVersionCode(null)}>
        <DialogContent size="lg" className="h-[72vh]">
          <DialogHeader>
            <DialogTitle>版本对比：{diffVersionCode?.title} ↔ 当前代码</DialogTitle>
            <DialogDescription>左侧为历史快照，右侧为当前编辑器内容。</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 border-t border-[var(--line)]">
            {diffVersionCode && activeFile && (
              <CodeDiffViewer
                original={diffVersionCode.code}
                modified={activeFile.content}
                language={activeFile.lang}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  )
}
