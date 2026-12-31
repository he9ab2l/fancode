import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Bug,
  FileCode,
  List,
  MoreHorizontal,
  PanelLeft,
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
import WorkspaceFocusTimer from '../components/workspace/WorkspaceFocusTimer'
import WorkspaceLeftRail from '../components/workspace/WorkspaceLeftRail'
import WorkspaceProblemSelect from '../components/workspace/WorkspaceProblemSelect'
import WorkspaceSavingBadge from '../components/workspace/WorkspaceSavingBadge'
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
} from '../components/ui'
import { isModuleEnabled } from '../core/config'
import { selectActiveBoard, selectActiveProblem, useStoreSelector, useStoreShallow } from '../lib/store'
import { cn } from '../lib/utils'
import { checkCppSyntax } from '../services/syntax'
import { useConfigStore } from '../stores/useConfigStore'
import type { ProblemEntry } from '../types/domain'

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
    moveFile,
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
  } = useStoreShallow((s) => ({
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
    moveFile: s.moveFile,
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
  }))

  const routeProblemExists = useStoreSelector((s) =>
    Boolean(routeProblemId && s.problems.some((p) => p.id === routeProblemId)),
  )

  const debugGroupEnabled = debugEnabled || aiEnabled

  useEffect(() => {
    if (routeProblemId && routeProblemId !== activeProblem.id) {
      if (routeProblemExists) {
        selectProblem(routeProblemId)
      } else {
        navigate('/workspace', { replace: true })
      }
    }
  }, [routeProblemId, routeProblemExists, activeProblem.id, selectProblem, navigate])

  const [railOpen, setRailOpen] = useState(true)
  const [railWidth, setRailWidth] = useState(280)
  const [companionWidth, setCompanionWidth] = useState(440)
  const [openFileIds, setOpenFileIds] = useState<string[]>([])
  const [selectedLine, setSelectedLine] = useState(1)
  const [diffVersionCode, setDiffVersionCode] = useState<{ title: string; code: string } | null>(null)

  const [dockOpen, setDockOpen] = useState(false)
  const [dockTab, setDockTab] = useState<WorkspaceDockTab>('cases')

  const [frameIndex, setFrameIndex] = useState(0)
  const [running, setRunning] = useState(false)
  const [companionExpanded, setCompanionExpanded] = useState(false)
  const [mobilePane, setMobilePane] = useState<'code' | 'rail' | 'companion'>('code')
  const importCodeRef = useRef<HTMLInputElement>(null)

  // Resizable split panes (mutated via CSS custom properties during drag, committed on release)
  const splitContainerRef = useRef<HTMLDivElement>(null)
  const railDragRef = useRef<{ x: number; w: number; current: number } | null>(null)
  const compDragRef = useRef<{ x: number; w: number; current: number } | null>(null)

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

  const currentContextRef = useRef({
    problemId: activeProblem.id,
    activeFile,
    activeBoardId: activeBoard.id,
  })
  currentContextRef.current = {
    problemId: activeProblem.id,
    activeFile,
    activeBoardId: activeBoard.id,
  }

  const handleSelectProblem = useCallback(
    (id: string) => {
      selectProblem(id)
      navigate(`/workspace/${id}`)
    },
    [selectProblem, navigate],
  )

  const handleSelectFile = useCallback(
    (fid: string) => {
      setActiveFileId(fid)
      setOpenFileIds((p) => (p.includes(fid) ? p : [...p, fid]))
    },
    [setActiveFileId],
  )

  const handleCreateFile = useCallback(
    (name: string, folder: string) => createFile(currentContextRef.current.problemId, name, folder),
    [createFile],
  )
  const handleRenameFile = useCallback(
    (fid: string, name: string) => renameFile(currentContextRef.current.problemId, fid, name),
    [renameFile],
  )
  const handleMoveFile = useCallback(
    (fid: string, folder: string) => moveFile(currentContextRef.current.problemId, fid, folder),
    [moveFile],
  )
  const handleDeleteFile = useCallback(
    (fid: string) => deleteFile(currentContextRef.current.problemId, fid),
    [deleteFile],
  )
  const handleCreateFolder = useCallback(
    (name: string) => createFolder(currentContextRef.current.problemId, name),
    [createFolder],
  )
  const handleRequestImportCode = useCallback(() => {
    importCodeRef.current?.click()
  }, [])
  const handleInsertSnippet = useCallback(
    (snippet: string) => {
      const { problemId, activeFile: file } = currentContextRef.current
      if (!file) return
      updateFileContent(problemId, file.id, `${file.content.trimEnd()}\n\n${snippet}\n`)
    },
    [updateFileContent],
  )
  const handleUpdateIdeaNote = useCallback(
    (ideaNote: string) => updateProblem(currentContextRef.current.problemId, { ideaNote }),
    [updateProblem],
  )
  const handleFillStdin = useCallback(
    (input: string) => {
      updateStdin(currentContextRef.current.problemId, input)
      setDockOpen(true)
      setDockTab('stdin')
    },
    [updateStdin],
  )
  const handleSaveSnapshot = useCallback(
    (note: string) => {
      const { problemId, activeFile: file } = currentContextRef.current
      if (file) saveVersionSnapshot(problemId, file.id, note)
    },
    [saveVersionSnapshot],
  )
  const handleRestoreVersion = useCallback(
    (vid: string) => restoreVersion(currentContextRef.current.problemId, vid),
    [restoreVersion],
  )

  const handleEditorChange = useCallback(
    (val: string) => {
      const { problemId, activeFile: file } = currentContextRef.current
      if (file) updateFileContent(problemId, file.id, val)
    },
    [updateFileContent],
  )
  const handleToggleBreakpoint = useCallback(
    (ln: number) => toggleBreakpoint(currentContextRef.current.problemId, ln),
    [toggleBreakpoint],
  )
  const handleSaveShortcut = useCallback(() => {
    const { problemId, activeFile: file } = currentContextRef.current
    if (file) saveVersionSnapshot(problemId, file.id, '快捷键快照')
  }, [saveVersionSnapshot])
  const handleRunShortcut = useCallback(() => {
    void triggerRun()
  }, [triggerRun])

  const handleCloseDock = useCallback(() => setDockOpen(false), [])
  const handleRunSingleCase = useCallback((cid: string) => {
    void triggerRun(cid)
  }, [triggerRun])
  const handleAddCase = useCallback(
    (label: string, input: string, expect: string) =>
      addTestCase(currentContextRef.current.problemId, label, input, expect),
    [addTestCase],
  )
  const handleUpdateCase = useCallback(
    (cid: string, patch: { label?: string; input?: string; expect?: string }) =>
      updateTestCase(currentContextRef.current.problemId, cid, patch),
    [updateTestCase],
  )
  const handleDeleteCase = useCallback(
    (cid: string) => deleteTestCase(currentContextRef.current.problemId, cid),
    [deleteTestCase],
  )
  const handleUpdateStdin = useCallback(
    (val: string) => updateStdin(currentContextRef.current.problemId, val),
    [updateStdin],
  )
  const handleUpdateCompilerConfig = useCallback(
    (patch: Partial<Pick<ProblemEntry, 'standard' | 'compiler' | 'flags'>>) =>
      updateCompilerConfig(currentContextRef.current.problemId, patch),
    [updateCompilerConfig],
  )

  const handleToggleCompanionExpand = useCallback(() => setCompanionExpanded((v) => !v), [])
  const handleSelectBoard = useCallback(
    (bid: string) => setActiveBoard(currentContextRef.current.problemId, bid),
    [setActiveBoard],
  )
  const handleCreateBoard = useCallback(
    (name: string) => createBoard(currentContextRef.current.problemId, name),
    [createBoard],
  )
  const handleDuplicateBoard = useCallback(
    (bid: string) => duplicateBoard(currentContextRef.current.problemId, bid),
    [duplicateBoard],
  )
  const handleDeleteBoard = useCallback(
    (bid: string) => deleteBoard(currentContextRef.current.problemId, bid),
    [deleteBoard],
  )
  const handleSaveBoardSnapshot = useCallback(
    (bid: string) => saveBoardSnapshot(currentContextRef.current.problemId, bid),
    [saveBoardSnapshot],
  )
  const handleRestoreBoardSnapshot = useCallback(
    (bid: string, idx: number) => restoreBoardSnapshot(currentContextRef.current.problemId, bid, idx),
    [restoreBoardSnapshot],
  )
  const handleUpdateBoardScene = useCallback(
    (sceneData: string) =>
      updateBoardContent(currentContextRef.current.problemId, currentContextRef.current.activeBoardId, { sceneData }),
    [updateBoardContent],
  )

  const handleToggleBreakpointEnabled = useCallback(
    (ln: number) => toggleBreakpointEnabled(currentContextRef.current.problemId, ln),
    [toggleBreakpointEnabled],
  )
  const handleUpdateBreakpointCondition = useCallback(
    (ln: number, cond: string) => updateBreakpointCondition(currentContextRef.current.problemId, ln, cond),
    [updateBreakpointCondition],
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
      {/* Borderless Top Action Bar (ADS 48px = 6x8px) */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 bg-transparent px-3 lg:pl-0 lg:pr-2">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <Button
            size="icon-sm"
            variant={railOpen ? 'secondary' : 'ghost'}
            aria-label={railOpen ? '收起左栏' : '展开左栏'}
            title="切换左栏 (⌘B)"
            onClick={() => setRailOpen((v) => !v)}
            className="hidden lg:inline-flex"
          >
            <PanelLeft className="h-3.5 w-3.5" />
          </Button>

          <WorkspaceProblemSelect activeProblemId={activeProblem.id} onSelectProblem={handleSelectProblem} />

          <span className="hidden font-mono text-[length:var(--text-micro)] text-[var(--faint)] md:inline">
            {activeProblem.standard}
          </span>

          <Button size="icon-sm" variant="ghost" aria-label="全部工作空间" title="全部工作空间" asChild>
            <Link to="/workspace">
              <List className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>

        <div className="flex items-center gap-1">
          <WorkspaceSavingBadge />

          {/* F7: Focus Study Timer */}
          <WorkspaceFocusTimer problemId={activeProblem.id} logStudySession={logStudySession} />

          <Button size="xs" variant={dockOpen ? 'secondary' : 'ghost'} onClick={() => setDockOpen((v) => !v)}>
            <span className="num">
              用例 {passedCount}/{activeProblem.cases.length}
            </span>
          </Button>

          {canvasEnabled && (
            <Button
              size="xs"
              variant={showCanvasPane ? 'secondary' : 'ghost'}
              onClick={() => toggleCompanion('canvas')}
            >
              <PenTool className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">画板</span>
            </Button>
          )}

          {debugGroupEnabled && (
            <Button
              size="xs"
              variant={showDebugPane ? 'secondary' : 'ghost'}
              onClick={() => toggleCompanion('debug')}
            >
              {debugEnabled ? <Bug className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">
                {debugEnabled && aiEnabled ? '调试 / AI' : debugEnabled ? '调试' : 'AI 走查'}
              </span>
            </Button>
          )}

          <Button size="xs" variant="primary" loading={running} onClick={() => void triggerRun()} className="ml-1">
            <Play className="h-3 w-3" />
            <span>运行</span>
          </Button>
        </div>
      </div>

      <input
        ref={importCodeRef}
        type="file"
        accept=".cpp,.c,.h,.hpp,.txt,.md"
        aria-label="导入代码文件"
        className="sr-only"
        onChange={handleImportCode}
      />

      {/* Narrow-screen view switcher (< lg) */}
      <div className="flex items-center gap-1 px-3 pb-2 text-[length:var(--text-xs)] lg:hidden">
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

      {/* Main Floating Split Panes (ADS Fluid Grid + 8px gap + draggable dividers) */}
      <div
        ref={splitContainerRef}
        style={
          {
            '--ws-rail-w': `${railWidth}px`,
            '--ws-comp-w': `${companionWidth}px`,
          } as React.CSSProperties
        }
        className="flex min-h-0 flex-1 gap-2 overflow-hidden px-2 pb-2 lg:pl-0"
      >
        {(railOpen || mobilePane === 'rail') && !companionExpanded && (
          <>
            <WorkspaceLeftRail
              problem={activeProblem}
              activeFile={activeFile}
              openFileIds={openFileIds}
              templates={templates}
              templatesEnabled={templatesEnabled}
              onSelectFile={handleSelectFile}
              onCreateFile={handleCreateFile}
              onRenameFile={handleRenameFile}
              onMoveFile={handleMoveFile}
              onDeleteFile={handleDeleteFile}
              onCreateFolder={handleCreateFolder}
              onRequestImportCode={handleRequestImportCode}
              onInsertSnippet={handleInsertSnippet}
              onUpdateIdeaNote={handleUpdateIdeaNote}
              onFillStdin={handleFillStdin}
              onSaveSnapshot={handleSaveSnapshot}
              onRestoreVersion={handleRestoreVersion}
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
                  e.currentTarget.setPointerCapture?.(e.pointerId)
                  railDragRef.current = { x: e.clientX, w: railWidth, current: railWidth }
                }}
                onPointerMove={(e) => {
                  if (!railDragRef.current) return
                  const next = Math.max(220, Math.min(420, railDragRef.current.w + (e.clientX - railDragRef.current.x)))
                  railDragRef.current.current = next
                  splitContainerRef.current?.style.setProperty('--ws-rail-w', `${next}px`)
                  e.currentTarget.setAttribute('aria-valuenow', String(next))
                }}
                onPointerUp={() => {
                  if (!railDragRef.current) return
                  const finalWidth = railDragRef.current.current
                  railDragRef.current = null
                  setRailWidth(finalWidth)
                }}
                onPointerCancel={() => {
                  if (!railDragRef.current) return
                  const finalWidth = railDragRef.current.current
                  railDragRef.current = null
                  setRailWidth(finalWidth)
                }}
                className="-mx-1 hidden w-2 shrink-0 cursor-col-resize items-center justify-center lg:flex group"
              >
                <span className="h-8 w-0.5 rounded-full bg-transparent transition-colors duration-[var(--m-in)] group-hover:bg-[var(--accent)]/60" />
              </div>
            )}
          </>
        )}

        {/* Center Monaco Editor + Bottom Dock */}
        {!companionExpanded && (
          <section
            aria-label="代码编辑区"
            className={cn(
              'min-w-0 flex-1 flex-col overflow-hidden rounded-[var(--radius-xl)] border border-[var(--line)] bg-[var(--surface)] lg:flex lg:min-w-[360px]',
              mobilePane === 'code' ? 'flex' : 'hidden',
            )}
          >
            {/* Editor Tabs Bar */}
            <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--surface)] px-2">
              <div className="fc-no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
                {openTabs.map((file) => {
                  const active = file.id === activeFile?.id
                  return (
                    <div
                      key={file.id}
                      className={cn(
                        'flex h-7 items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-[length:var(--text-xs)] transition-colors duration-[var(--m-in)]',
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

              <div className="flex shrink-0 items-center gap-0.5">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="保存快照"
                  title="保存快照 (⌘S)"
                  onClick={() => activeFile && saveVersionSnapshot(activeProblem.id, activeFile.id, '手动快照')}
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
                    <DropdownMenuItem onSelect={formatCode}>格式化缩进</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => importCodeRef.current?.click()}>导入本地文件</DropdownMenuItem>
                    <DropdownMenuItem onSelect={exportFile}>导出当前文件</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            {/* Monaco Surface */}
            <div className="min-h-0 flex-1 bg-[var(--surface)]">
              <ErrorBoundary compact title="编辑器异常" description="你可以重试加载当前编辑器视图。">
                {activeFile && (
                  <CodeEditor
                    value={activeFile.content}
                    language={activeFile.lang}
                    onChange={handleEditorChange}
                    breakpoints={breakpointLines}
                    disabledBreakpoints={disabledBreakpointLines}
                    activeDebugLine={activeDebugLine}
                    diagnostics={diagnostics}
                    onToggleBreakpoint={handleToggleBreakpoint}
                    onCursorLineChange={showDebugPane ? setSelectedLine : undefined}
                    onSaveShortcut={handleSaveShortcut}
                    onRunShortcut={handleRunShortcut}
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
                lastRun={lastRun}
                diagnostics={diagnostics}
                onDockTabChange={setDockTab}
                onClose={handleCloseDock}
                onRunSingleCase={handleRunSingleCase}
                onAddCase={handleAddCase}
                onUpdateCase={handleUpdateCase}
                onDeleteCase={handleDeleteCase}
                onUpdateStdin={handleUpdateStdin}
                onUpdateCompilerConfig={handleUpdateCompilerConfig}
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
                  e.currentTarget.setPointerCapture?.(e.pointerId)
                  compDragRef.current = { x: e.clientX, w: companionWidth, current: companionWidth }
                }}
                onPointerMove={(e) => {
                  if (!compDragRef.current) return
                  const next = Math.max(320, Math.min(680, compDragRef.current.w + (compDragRef.current.x - e.clientX)))
                  compDragRef.current.current = next
                  splitContainerRef.current?.style.setProperty('--ws-comp-w', `${next}px`)
                  e.currentTarget.setAttribute('aria-valuenow', String(next))
                }}
                onPointerUp={() => {
                  if (!compDragRef.current) return
                  const finalWidth = compDragRef.current.current
                  compDragRef.current = null
                  setCompanionWidth(finalWidth)
                }}
                onPointerCancel={() => {
                  if (!compDragRef.current) return
                  const finalWidth = compDragRef.current.current
                  compDragRef.current = null
                  setCompanionWidth(finalWidth)
                }}
                className="-mx-1 hidden w-2 shrink-0 cursor-col-resize items-center justify-center lg:flex group"
              >
                <span className="h-8 w-0.5 rounded-full bg-transparent transition-colors duration-[var(--m-in)] group-hover:bg-[var(--accent)]/60" />
              </div>
            )}

            <aside
              aria-label="辅助推演与调试面板"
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
                  onToggleExpand={handleToggleCompanionExpand}
                  onSelectBoard={handleSelectBoard}
                  onCreateBoard={handleCreateBoard}
                  onDuplicateBoard={handleDuplicateBoard}
                  onDeleteBoard={handleDeleteBoard}
                  onSaveSnapshot={handleSaveBoardSnapshot}
                  onRestoreSnapshot={handleRestoreBoardSnapshot}
                  onUpdateScene={handleUpdateBoardScene}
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
                  onToggleExpand={handleToggleCompanionExpand}
                  onFrameChange={setFrameIndex}
                  onToggleBreakpointEnabled={handleToggleBreakpointEnabled}
                  onUpdateBreakpointCondition={handleUpdateBreakpointCondition}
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
