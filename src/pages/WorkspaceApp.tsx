import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Bug,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FileCode,
  FilePlus,
  Folder,
  FolderPlus,
  List,
  MoreHorizontal,
  PanelLeft,
  PanelLeftOpen,
  PenTool,
  Pencil,
  Play,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import AppShell from '../components/AppShell'
import { CodeDiffViewer, CodeEditor } from '../components/CodeEditor'
import DebugUnderstandPane from '../components/DebugUnderstandPane'
import ExcalidrawBoard from '../components/ExcalidrawBoard'
import MarkdownView from '../components/MarkdownView'
import {
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Input,
  SearchInput,
  Select,
  useSlidingIndicator,
} from '../components/ui'
import { isModuleEnabled } from '../core/config'
import { useStore } from '../lib/store'
import { cn, formatShortcut } from '../lib/utils'
import { useConfigStore } from '../stores/useConfigStore'

export default function WorkspaceApp() {
  const { id: routeProblemId } = useParams()
  const navigate = useNavigate()
  const config = useConfigStore((s) => s.config)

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
    deleteTestCase,
    setActiveBoard,
    createBoard,
    duplicateBoard,
    deleteBoard,
    saveBoardSnapshot,
    restoreBoardSnapshot,
    updateBoardContent,
    updateProblem,
    addTemplate,
    deleteTemplate,
    lastRun,
    saving,
  } = useStore()

  const canvasEnabled = isModuleEnabled(config, 'tool-canvas')
  const debugEnabled = isModuleEnabled(config, 'tool-debug')
  const aiEnabled = isModuleEnabled(config, 'tool-ai')
  const templatesEnabled = isModuleEnabled(config, 'tool-templates')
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
  const [railWidth, setRailWidth] = useState(296)
  const [companionWidth, setCompanionWidth] = useState(440)
  const railRef = useRef<HTMLElement>(null)
  const companionRef = useRef<HTMLElement>(null)
  const dockRef = useRef<HTMLDivElement>(null)
  const splitDrag = useRef<{ side: 'rail' | 'companion'; x: number; width: number; latest: number } | null>(null)

  const startSplitDrag = (side: 'rail' | 'companion') => (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    e.currentTarget.dataset.dragging = 'true'
    if (side === 'rail' && railRef.current) railRef.current.dataset.dragging = 'true'
    if (side === 'companion' && companionRef.current) companionRef.current.dataset.dragging = 'true'
    const startW = side === 'rail' ? railWidth : companionWidth
    splitDrag.current = { side, x: e.clientX, width: startW, latest: startW }
  }

  // 直接写 DOM 样式，拖拽过程零 React 重渲染，抬起时再落入状态
  const onSplitDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = splitDrag.current
    if (!drag) return
    const delta = e.clientX - drag.x
    const minEditor = 300
    const chrome = 220 + 16 + 32 + 12
    if (drag.side === 'rail') {
      const maxByViewport = window.innerWidth - companionWidth - minEditor - chrome
      const next = Math.max(220, Math.min(520, maxByViewport, drag.width + delta))
      drag.latest = next
      if (railRef.current) {
        railRef.current.style.width = `${next}px`
        railRef.current.style.setProperty('--rail-w', `${next}px`)
      }
    } else {
      const maxByViewport = window.innerWidth - railWidth - minEditor - chrome
      const next = Math.max(300, Math.min(760, maxByViewport, drag.width - delta))
      drag.latest = next
      if (companionRef.current) companionRef.current.style.width = `min(${next}px, 100%)`
    }
  }

  const endSplitDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = splitDrag.current
    if (!drag) return
    delete e.currentTarget.dataset.dragging
    if (railRef.current) delete railRef.current.dataset.dragging
    if (companionRef.current) delete companionRef.current.dataset.dragging
    splitDrag.current = null
    if (drag.side === 'rail') setRailWidth(drag.latest)
    else setCompanionWidth(drag.latest)
  }

  const [railTab, setRailTab] = useState<'problem' | 'files' | 'history'>('problem')

  const [treeQuery, setTreeQuery] = useState('')
  const [collapsedFolders, setCollapsedFolders] = useState<string[]>([])
  const [openFileIds, setOpenFileIds] = useState<string[]>([])
  const [selectedLine, setSelectedLine] = useState(1)
  const [addingFile, setAddingFile] = useState(false)
  const [newFileName, setNewFileName] = useState('')
  const [newFileFolder, setNewFileFolder] = useState('')
  const [addingFolder, setAddingFolder] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [templatesOpen, setTemplatesOpen] = useState(false)
  const [addingTemplate, setAddingTemplate] = useState(false)
  const [tplName, setTplName] = useState('')
  const [tplSnippet, setTplSnippet] = useState('')
  const [renamingFileId, setRenamingFileId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')
  const [snapNote, setSnapNote] = useState('')
  const [diffVersionCode, setDiffVersionCode] = useState<{ title: string; code: string } | null>(null)
  const [pendingDeleteCase, setPendingDeleteCase] = useState<string | null>(null)
  const [pendingDeleteBoard, setPendingDeleteBoard] = useState<string | null>(null)

  const [dockOpen, setDockOpen] = useState(false)
  const [dockTab, setDockTab] = useState<'cases' | 'output' | 'problems' | 'stdin' | 'config'>('cases')
  const [dockHeight, setDockHeight] = useState(212)
  const dockDrag = useRef<{ y: number; height: number; latest: number } | null>(null)

  const { containerRef: railTabsRef, style: railTabStyle } = useSlidingIndicator('horizontal', [railTab, railOpen])
  const { containerRef: dockTabsRef, style: dockTabStyle } = useSlidingIndicator('horizontal', [
    dockTab,
    dockOpen,
    activeProblem.cases.length,
  ])

  const [frameIndex, setFrameIndex] = useState(0)
  const [running, setRunning] = useState(false)
  const [companionExpanded, setCompanionExpanded] = useState(false)
  const [mobilePane, setMobilePane] = useState<'code' | 'rail' | 'companion'>('code')

  const [addingCase, setAddingCase] = useState(false)
  const [caseInput, setCaseInput] = useState('')
  const [caseExpect, setCaseExpect] = useState('')
  const importCodeRef = useRef<HTMLInputElement>(null)

  const activeFile = useMemo(
    () => activeProblem.files.find((f) => f.id === activeFileId) ?? activeProblem.files[0],
    [activeProblem.files, activeFileId],
  )

  useEffect(() => {
    setOpenFileIds(activeProblem.files.map((f) => f.id))
    setFrameIndex(0)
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
        await runProblemWithBackend(config.backend, singleCaseId)
      } finally {
        setRunning(false)
      }
    },
    [runProblemWithBackend, config.backend],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey
      if (!meta) return
      // 在输入框/文本域/可编辑区里不抢快捷键（尤其 ⌘S 会变成保存源码快照）
      const target = e.target as HTMLElement | null
      const typing =
        !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      if (e.key.toLowerCase() === 'b') {
        e.preventDefault()
        setRailOpen((v) => !v)
        return
      }
      if (typing) return
      if (e.key.toLowerCase() === 's') {
        e.preventDefault()
        if (activeFile) saveVersionSnapshot(activeProblem.id, activeFile.id, '快捷键保存')
        return
      }
      if (e.key === 'Enter') {
        e.preventDefault()
        void triggerRun()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeFile, activeProblem.id, saveVersionSnapshot, triggerRun])

  const activeContent = activeFile?.content ?? ''
  const diagnostics = useMemo(() => {
    const out: { line: number; level: 'error' | 'warn'; text: string }[] = []
    const lines = activeContent.split('\n')
    lines.forEach((ln, idx) => {
      if (ln.includes('SYNTAX_ERROR')) {
        out.push({ line: idx + 1, level: 'error', text: '存在语法错误占位标记 SYNTAX_ERROR' })
      }
      if (ln.includes('.size()') && !ln.includes('(int)')) {
        out.push({ line: idx + 1, level: 'warn', text: '无符号 size_t 与 int 比较建议强转 (int)' })
      }
    })
    return out
  }, [activeContent])

  const breakpointLines = useMemo(
    () => activeProblem.breakpoints.map((b) => b.line),
    [activeProblem.breakpoints],
  )
  const disabledBreakpointLines = useMemo(
    () => activeProblem.breakpoints.filter((b) => !b.enabled).map((b) => b.line),
    [activeProblem.breakpoints],
  )

  const passedCount = activeProblem.cases.filter((c) => c.status === 'pass').length
  const showCanvasPane = showCanvas && canvasEnabled
  const showDebugPane = (showDebug || showAi) && debugGroupEnabled && !showCanvasPane
  const hasCompanion = showCanvasPane || showDebugPane

  const closeCompanion = useCallback(() => {
    setShowCanvas(false)
    setShowDebug(false)
    setShowAi(false)
    setCompanionExpanded(false)
    setMobilePane('code')
  }, [setShowCanvas, setShowDebug, setShowAi])

  const handleCursorLineChange = useCallback(
    (line: number) => {
      if (showDebugPane) setSelectedLine(line)
    },
    [showDebugPane],
  )

  const handleEditorChange = useCallback(
    (val: string) => {
      if (activeFile) updateFileContent(activeProblem.id, activeFile.id, val)
    },
    [activeFile, activeProblem.id, updateFileContent],
  )

  const handleToggleBp = useCallback(
    (ln: number) => toggleBreakpoint(activeProblem.id, ln),
    [activeProblem.id, toggleBreakpoint],
  )

  const handleSaveShortcut = useCallback(() => {
    if (activeFile) saveVersionSnapshot(activeProblem.id, activeFile.id, '快捷键保存')
  }, [activeFile, activeProblem.id, saveVersionSnapshot])

  const handleRunShortcut = useCallback(() => {
    void triggerRun()
  }, [triggerRun])

  const selectDockTab = (tab: typeof dockTab) => {
    if (dockOpen && dockTab === tab) {
      setDockOpen(false)
    } else {
      setDockTab(tab)
      setDockOpen(true)
    }
  }

  const activeDebugLine = showDebugPane && debugEnabled ? activeProblem.debugFrames[frameIndex]?.line : undefined
  const openTabs = activeProblem.files.filter((f) => openFileIds.includes(f.id))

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
        if (typeof window !== 'undefined' && window.innerWidth < 1600) setRailOpen(false)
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
      if (typeof window !== 'undefined' && window.innerWidth < 1500) setRailOpen(false)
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

  const filteredFiles = useMemo(() => {
    const q = treeQuery.trim().toLowerCase()
    return activeProblem.files.filter((f) => !q || f.name.toLowerCase().includes(q))
  }, [activeProblem.files, treeQuery])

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

      {/* Narrow-screen view switcher (< lg) */}
      <div className="flex items-center gap-1 px-3 pb-1.5 text-[12px] lg:hidden">
        {([
          ['code', '代码'],
          ['rail', '题面与文件'],
          ...(hasCompanion ? [['companion', showCanvasPane ? '画板' : '调试 / AI']] : []),
        ] as const).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setMobilePane(k as 'code' | 'rail' | 'companion')}
            className={cn(
              'rounded-[var(--radius-sm)] px-2.5 py-1 font-medium cursor-pointer',
              mobilePane === k ? 'bg-[var(--surface-2)] text-[var(--ink)]' : 'text-[var(--muted)]',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 3-Pane Rounded Split — tight 6px seam via drag handle */}
      <div className="flex min-h-0 flex-1 overflow-hidden bg-[var(--bg)] p-2 lg:pl-0">
        {/* Left Explorer / Problem Rail — stays mounted on desktop for smooth open/close transition */}
        {!companionExpanded && (
          <>
          <aside
            ref={railRef}
            aria-label="题面与文件栏"
            aria-hidden={!railOpen && mobilePane !== 'rail'}
            style={{
              width: railOpen ? railWidth : 0,
              ['--rail-w' as string]: `${railWidth}px`,
            }}
            className={cn(
              'shrink-0 flex-col overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--surface)] transition-[width,opacity] duration-200 ease-[var(--ease-drawer)] data-[dragging=true]:transition-none max-lg:!w-full',
              mobilePane === 'rail' ? 'flex w-full border-[var(--line)] opacity-100' : 'hidden',
              railOpen
                ? 'lg:flex lg:border-[var(--line)] lg:opacity-100'
                : 'lg:pointer-events-none lg:flex lg:border-transparent lg:opacity-0',
            )}
          >
            {/* 固定内层最小宽度，收起左栏时内容平滑裁切而不反复折行抖动 */}
            <div className="flex min-h-0 flex-1 flex-col lg:min-w-[var(--rail-w)]">
            <div className="flex h-11 shrink-0 items-center gap-1 border-b border-[var(--line)] px-2">
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="收起左栏"
                title={`收起左栏 (${formatShortcut('B')})`}
                onClick={() => setRailOpen(false)}
                className="hidden shrink-0 lg:inline-flex"
              >
                <PanelLeft className="h-3.5 w-3.5" />
              </Button>
              <Select
                aria-label="切换当前题目"
                size="xs"
                value={activeProblem.id}
                onValueChange={(id) => {
                  selectProblem(id)
                  navigate(`/workspace/${id}`)
                }}
                items={problems.map((p) => ({ value: p.id, label: `${p.id}. ${p.title}` }))}
                triggerContent={
                  <span className="flex min-w-0 items-center gap-1.5 truncate">
                    <span className="shrink-0 font-mono text-[11px] text-[var(--muted)] num">{activeProblem.id}.</span>
                    <span className="truncate text-[12.5px] font-medium text-[var(--ink)]">
                      {activeProblem.title}
                    </span>
                  </span>
                }
                className="h-8 min-w-0 flex-1 border-transparent bg-transparent px-1.5 hover:bg-[var(--surface-2)]"
              />
              <Button size="icon-sm" variant="ghost" aria-label="全部工作空间" title="全部工作空间" asChild>
                <Link to="/workspace">
                  <List className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>

            <div
              ref={railTabsRef as React.RefObject<HTMLDivElement>}
              className="relative flex h-9 shrink-0 items-center gap-0.5 border-b border-[var(--line)] px-2 text-[12.5px]"
            >
              {([
                ['problem', '题面'],
                ['files', '文件'],
                ['history', '版本'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-current={railTab === key ? 'page' : undefined}
                  onClick={() => setRailTab(key)}
                  className={cn(
                    'relative flex h-9 flex-1 items-center justify-center font-medium transition-colors cursor-pointer',
                    railTab === key ? 'text-[var(--ink)]' : 'text-[var(--muted)] hover:text-[var(--ink)]',
                  )}
                >
                  {label}
                </button>
              ))}
              <span
                aria-hidden="true"
                style={railTabStyle}
                className="pointer-events-none absolute bottom-0 left-0 h-[2px] rounded-full bg-[var(--ink)]"
              />
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3.5 text-[13px]">
              {railTab === 'problem' && (
                <div className="space-y-5">
                  <div className="border-b border-[var(--line)] pb-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-[16px] font-semibold leading-snug tracking-[-0.02em] text-[var(--ink)]">
                        {activeProblem.title}
                      </h2>
                      <Badge
                        tone={
                          activeProblem.difficulty === '简单'
                            ? 'ok'
                            : activeProblem.difficulty === '中等'
                              ? 'warn'
                              : 'bad'
                        }
                        className="mt-0.5 shrink-0"
                      >
                        {activeProblem.difficulty}
                      </Badge>
                    </div>
                    {activeProblem.tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-[var(--muted)]">
                        {activeProblem.tags.map((t) => (
                          <span
                            key={t}
                            className="rounded-[var(--radius-sm)] bg-[var(--surface-2)] px-1.5 py-0.5 leading-none"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <MarkdownView content={activeProblem.statement} className="leading-[1.75]" />

                  {(activeProblem.ioSpec || activeProblem.constraintNote) && (
                    <div className="space-y-1 border-l-2 border-[var(--line-2)] pl-3 text-[12.5px] leading-relaxed text-[var(--ink-2)]">
                      {activeProblem.ioSpec && <p>{activeProblem.ioSpec}</p>}
                      {activeProblem.constraintNote && (
                        <p className="text-[12px] text-[var(--muted)]">{activeProblem.constraintNote}</p>
                      )}
                    </div>
                  )}

                  <div className="space-y-3 border-t border-[var(--line)] pt-4">
                    {activeProblem.samples.map((s, idx) => (
                      <div key={idx} className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11.5px] font-medium text-[var(--muted)] num">
                            样例 {idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              updateStdin(activeProblem.id, s.input)
                              setDockOpen(true)
                              setDockTab('stdin')
                            }}
                            className="fc-press rounded-[var(--radius-sm)] px-1.5 py-0.5 text-[11px] text-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                          >
                            填入输入
                          </button>
                        </div>
                        <div className="space-y-1 rounded-[var(--radius-md)] bg-[var(--bg)] px-3 py-2 font-mono text-[11.5px] leading-relaxed">
                          <div className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-2">
                            <span className="text-[var(--faint)]">输入</span>
                            <span className="break-words text-[var(--ink)]">{s.input}</span>
                          </div>
                          <div className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-2">
                            <span className="text-[var(--faint)]">输出</span>
                            <span className="break-words text-[var(--ink)]">{s.output}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-[var(--line)] pt-4">
                    <textarea
                      rows={3}
                      aria-label="思路笔记"
                      value={activeProblem.ideaNote}
                      onChange={(e) => updateProblem(activeProblem.id, { ideaNote: e.target.value })}
                      placeholder="记录思路与易错点…"
                      className="w-full resize-y rounded-[var(--radius-md)] border border-transparent bg-[var(--bg)]/60 p-2.5 text-[12.5px] leading-relaxed text-[var(--ink)] placeholder:text-[var(--faint)] transition-colors hover:border-[var(--line)] focus:border-[var(--muted)] focus:bg-[var(--surface)] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {railTab === 'files' && (
                <div className="space-y-2.5">
                  {/* Single compact IDE Explorer bar: Search + compact FilePlus / FolderPlus / Upload icons */}
                  <div className="flex items-center gap-1">
                    <SearchInput
                      value={treeQuery}
                      onValueChange={setTreeQuery}
                      placeholder="筛选文件"
                      className="min-w-0 flex-1"
                    />
                    <Button
                      size="icon-sm"
                      variant={addingFile ? 'secondary' : 'ghost'}
                      aria-label="新建文件"
                      title="新建文件"
                      onClick={() => {
                        const folder = activeProblem.folders[0] ?? 'src'
                        setCollapsedFolders((prev) => prev.filter((x) => x !== folder))
                        setAddingFolder(false)
                        setNewFileFolder(folder)
                        setNewFileName('')
                        setAddingFile(true)
                      }}
                    >
                      <FilePlus className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant={addingFolder ? 'secondary' : 'ghost'}
                      aria-label="新建目录"
                      title="新建目录"
                      onClick={() => {
                        setAddingFile(false)
                        setNewFolderName('')
                        setAddingFolder(true)
                      }}
                    >
                      <FolderPlus className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label="导入本地源码"
                      title="导入本地源码"
                      onClick={() => importCodeRef.current?.click()}
                    >
                      <Upload className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  <div className="space-y-0.5">
                    {activeProblem.folders.map((folder) => {
                      const collapsed = collapsedFolders.includes(folder)
                      const files = filteredFiles.filter((f) => f.folder === folder)
                      const creatingHere = addingFile && (newFileFolder || activeProblem.folders[0]) === folder
                      return (
                        <div key={folder}>
                          <div className="group flex items-center rounded-[var(--radius-sm)] px-1.5 py-1 hover:bg-[var(--surface-2)]/70">
                            <button
                              type="button"
                              onClick={() =>
                                setCollapsedFolders((prev) =>
                                  prev.includes(folder) ? prev.filter((x) => x !== folder) : [...prev, folder],
                                )
                              }
                              className="flex min-w-0 flex-1 items-center gap-1.5 text-[12px] font-medium text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                            >
                              {collapsed ? <ChevronRight className="h-3.5 w-3.5 shrink-0" /> : <ChevronDown className="h-3.5 w-3.5 shrink-0" />}
                              <Folder className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{folder}</span>
                            </button>
                            <button
                              type="button"
                              aria-label={`在 ${folder} 中新建文件`}
                              title={`在 ${folder} 中新建文件`}
                              onClick={() => {
                                setCollapsedFolders((prev) => prev.filter((x) => x !== folder))
                                setAddingFolder(false)
                                setNewFileFolder(folder)
                                setNewFileName('')
                                setAddingFile(true)
                              }}
                              className="fc-press flex h-5 w-5 items-center justify-center rounded text-[var(--faint)] opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 hover:bg-[var(--surface-3)] hover:text-[var(--ink)] cursor-pointer"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>

                          {/* VS Code-style inline new-file input directly inside this folder */}
                          {!collapsed && creatingHere && (
                            <div className="ml-3.5 flex items-center gap-1.5 px-2 py-0.5">
                              <FileCode className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                              <Input
                                value={newFileName}
                                onChange={(e) => setNewFileName(e.target.value)}
                                placeholder="filename.cpp (回车创建)"
                                autoFocus
                                onBlur={() => {
                                  if (newFileName.trim()) {
                                    createFile(activeProblem.id, newFileName.trim(), folder)
                                  }
                                  setNewFileName('')
                                  setAddingFile(false)
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    if (newFileName.trim()) {
                                      createFile(activeProblem.id, newFileName.trim(), folder)
                                    }
                                    setNewFileName('')
                                    setAddingFile(false)
                                  }
                                  if (e.key === 'Escape') {
                                    setNewFileName('')
                                    setAddingFile(false)
                                  }
                                }}
                                className="h-6 text-xs"
                              />
                            </div>
                          )}

                          {!collapsed &&
                            files.map((file) => (
                              <div
                                key={file.id}
                                className={cn(
                                  'group ml-3.5 flex items-center justify-between gap-1 rounded-[var(--radius-sm)] px-2 py-1 text-[12.5px]',
                                  file.id === activeFile?.id
                                    ? 'bg-[var(--surface-2)] font-medium text-[var(--ink)]'
                                    : 'text-[var(--ink-2)] hover:bg-[var(--surface-2)]/60',
                                )}
                              >
                                {renamingFileId === file.id ? (
                                  <Input
                                    value={renameDraft}
                                    onChange={(e) => setRenameDraft(e.target.value)}
                                    onBlur={() => {
                                      renameFile(activeProblem.id, file.id, renameDraft)
                                      setRenamingFileId(null)
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        renameFile(activeProblem.id, file.id, renameDraft)
                                        setRenamingFileId(null)
                                      }
                                      if (e.key === 'Escape') setRenamingFileId(null)
                                    }}
                                    autoFocus
                                    className="h-6 text-xs"
                                  />
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveFileId(file.id)
                                        if (!openFileIds.includes(file.id)) setOpenFileIds((p) => [...p, file.id])
                                      }}
                                      className="flex min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer"
                                    >
                                      <FileCode className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                                      <span className="truncate">{file.name}</span>
                                    </button>
                                    <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                                      <button
                                        type="button"
                                        aria-label={`重命名 ${file.name}`}
                                        title="重命名"
                                        onClick={() => {
                                          setRenamingFileId(file.id)
                                          setRenameDraft(file.name)
                                        }}
                                        className="flex h-5 w-5 items-center justify-center rounded text-[var(--muted)] hover:bg-[var(--surface-3)] hover:text-[var(--ink)] cursor-pointer"
                                      >
                                        <Pencil className="h-3 w-3" />
                                      </button>
                                      {activeProblem.files.length > 1 && (
                                        <button
                                          type="button"
                                          aria-label={`删除 ${file.name}`}
                                          title="删除"
                                          onClick={() => deleteFile(activeProblem.id, file.id)}
                                          className="flex h-5 w-5 items-center justify-center rounded text-[var(--muted)] hover:bg-[var(--bad-soft)] hover:text-[var(--bad)] cursor-pointer"
                                        >
                                          <Trash2 className="h-3 w-3" />
                                        </button>
                                      )}
                                    </div>
                                  </>
                                )}
                              </div>
                            ))}
                        </div>
                      )
                    })}

                    {/* VS Code-style inline new-folder row directly in tree */}
                    {addingFolder && (
                      <div className="flex items-center gap-1.5 px-1.5 py-0.5">
                        <Folder className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                        <Input
                          value={newFolderName}
                          onChange={(e) => setNewFolderName(e.target.value)}
                          placeholder="目录名 (回车创建)"
                          autoFocus
                          onBlur={() => {
                            if (newFolderName.trim()) {
                              createFolder(activeProblem.id, newFolderName.trim())
                            }
                            setNewFolderName('')
                            setAddingFolder(false)
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              if (newFolderName.trim()) {
                                createFolder(activeProblem.id, newFolderName.trim())
                              }
                              setNewFolderName('')
                              setAddingFolder(false)
                            }
                            if (e.key === 'Escape') {
                              setNewFolderName('')
                              setAddingFolder(false)
                            }
                          }}
                          className="h-6 text-xs"
                        />
                      </div>
                    )}
                  </div>

                  {templatesEnabled && activeFile && (
                    <div className="border-t border-[var(--line)] pt-2.5">
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => setTemplatesOpen((v) => !v)}
                          className="flex flex-1 items-center gap-1.5 py-1 text-[12px] font-medium text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                        >
                          {templatesOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                          <span>代码模板</span>
                          <span className="font-mono text-[11px] text-[var(--faint)] num">{templates.length}</span>
                        </button>
                        <button
                          type="button"
                          aria-label="新建代码模板"
                          title="新建代码模板"
                          onClick={() => {
                            setTemplatesOpen(true)
                            setAddingTemplate(true)
                          }}
                          className="fc-press flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {templatesOpen && (
                        <div className="mt-1 space-y-0.5 pl-4">
                          {templates.map((tpl) => (
                            <div
                              key={tpl.id}
                              className="group flex items-center justify-between gap-1 rounded-[var(--radius-sm)] px-2 py-1 text-[12px] text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  updateFileContent(
                                    activeProblem.id,
                                    activeFile.id,
                                    `${activeFile.content.trimEnd()}\n\n${tpl.snippet}\n`,
                                  )
                                }
                                title="点击插入到当前文件"
                                className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left cursor-pointer"
                              >
                                <span className="truncate">{tpl.name}</span>
                                <Plus className="h-3 w-3 shrink-0 text-[var(--faint)] group-hover:text-[var(--accent)]" />
                              </button>
                              <button
                                type="button"
                                aria-label={`删除模板 ${tpl.name}`}
                                title="删除模板"
                                onClick={() => deleteTemplate(tpl.id)}
                                className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[var(--faint)] opacity-0 transition-opacity group-hover:opacity-100 hover:bg-[var(--bad-soft)] hover:text-[var(--bad)] cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          ))}
                          {templates.length === 0 && (
                            <p className="py-1.5 text-[11.5px] text-[var(--faint)]">暂无模板</p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {railTab === 'history' && (
                <div className="space-y-5">
                  <div className="flex gap-1.5">
                    <Input
                      value={snapNote}
                      onChange={(e) => setSnapNote(e.target.value)}
                      placeholder="快照备注…"
                      className="h-7 text-xs"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && activeFile) {
                          saveVersionSnapshot(activeProblem.id, activeFile.id, snapNote)
                          setSnapNote('')
                        }
                      }}
                    />
                    <Button
                      size="xs"
                      variant="secondary"
                      onClick={() => {
                        if (activeFile) saveVersionSnapshot(activeProblem.id, activeFile.id, snapNote)
                        setSnapNote('')
                      }}
                    >
                      保存
                    </Button>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11.5px] font-medium text-[var(--muted)]">
                      <span>快照</span>
                      <span className="font-mono text-[var(--faint)] num">{activeProblem.versions.length}</span>
                    </div>
                    {activeProblem.versions.length === 0 ? (
                      <p className="py-3 text-[12px] text-[var(--faint)]">暂无快照</p>
                    ) : (
                      <div className="divide-y divide-[var(--line)]">
                        {activeProblem.versions.map((ver) => (
                          <div key={ver.id} className="space-y-1 py-2.5 text-[12px]">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="font-medium text-[var(--ink)]">{ver.note}</span>
                              <span className="shrink-0 font-mono text-[11px] text-[var(--faint)] num">{ver.savedAt}</span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] text-[var(--muted)]">{ver.fileName}</span>
                              <div className="flex shrink-0 items-center gap-2 text-[11.5px]">
                                <button
                                  type="button"
                                  onClick={() => setDiffVersionCode({ title: `${ver.fileName} (${ver.savedAt})`, code: ver.content })}
                                  className="text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                                >
                                  Diff
                                </button>
                                <button
                                  type="button"
                                  onClick={() => restoreVersion(activeProblem.id, ver.id)}
                                  className="font-medium text-[var(--accent-ink)] hover:underline cursor-pointer"
                                >
                                  恢复
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="border-t border-[var(--line)] pt-4">
                    <div className="mb-1.5 flex items-center justify-between text-[11.5px] font-medium text-[var(--muted)]">
                      <span>运行记录</span>
                      <span className="font-mono text-[var(--faint)] num">{activeProblem.runHistory.length}</span>
                    </div>
                    {activeProblem.runHistory.length === 0 ? (
                      <p className="py-2 text-[12px] text-[var(--faint)]">暂无记录</p>
                    ) : (
                      <div className="divide-y divide-[var(--line)]">
                        {activeProblem.runHistory.map((rh) => (
                          <div
                            key={rh.id}
                            className="flex items-center justify-between gap-2 py-2 text-[12px]"
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <span
                                className={cn(
                                  'h-1.5 w-1.5 shrink-0 rounded-full',
                                  rh.status === 'pass'
                                    ? 'bg-[var(--ok)]'
                                    : rh.status === 'fail' || rh.status === 'compile_error'
                                      ? 'bg-[var(--bad)]'
                                      : 'bg-[var(--faint)]',
                                )}
                              />
                              <span
                                className={cn(
                                  'truncate font-medium',
                                  rh.status === 'pass'
                                    ? 'text-[var(--ok)]'
                                    : rh.status === 'fail' || rh.status === 'compile_error'
                                      ? 'text-[var(--bad)]'
                                      : 'text-[var(--muted)]',
                                )}
                              >
                                {rh.status === 'compile_error'
                                  ? '编译错误'
                                  : rh.status === 'skipped'
                                    ? '未验证'
                                    : `${rh.passed}/${rh.total} 通过`}
                              </span>
                            </span>
                            <span className="shrink-0 font-mono text-[11px] text-[var(--faint)] num">
                              {rh.ms > 0 ? `${rh.ms} ms · ` : ''}{rh.at}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
            </div>
          </aside>

          {/* 左栏紧贴 6px 拖拽分隔条：随左栏同步过渡，避免收起瞬间跳动 */}
          <div
            role="separator"
            aria-label="拖动调整左栏宽度"
            aria-orientation="vertical"
            tabIndex={railOpen ? 0 : -1}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault()
                const delta = e.key === 'ArrowRight' ? 16 : -16
                setRailWidth((w) => Math.max(220, Math.min(520, w + delta)))
              }
            }}
            onPointerDown={startSplitDrag('rail')}
            onPointerMove={onSplitDrag}
            onPointerUp={endSplitDrag}
            onPointerCancel={endSplitDrag}
            className={cn(
              "group relative z-10 hidden shrink-0 cursor-col-resize select-none items-center justify-center outline-none transition-[width,opacity] duration-200 ease-[var(--ease-drawer)] focus:outline-none focus-visible:[&>span]:h-16 focus-visible:[&>span]:bg-[var(--ink)] before:absolute before:inset-y-0 before:-left-1 before:-right-1 before:content-[''] lg:flex",
              railOpen ? 'w-1.5 opacity-100' : 'pointer-events-none w-0 opacity-0',
            )}
          >
            <span className="h-8 w-[2px] rounded-full bg-transparent transition-[background-color,height] duration-150 group-hover:h-12 group-hover:bg-[var(--line-2)] group-data-[dragging=true]:h-20 group-data-[dragging=true]:bg-[var(--muted)]" />
          </div>
          </>
        )}

        {/* Center Monaco Editor + Bottom Console Bar & Dock */}
        {!companionExpanded && (
          <section
            aria-label="代码编辑区"
            className={cn(
              'min-w-0 flex-1 basis-0 flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] lg:flex',
              mobilePane === 'code' ? 'flex' : 'hidden',
            )}
          >
            {/* Editor Tabs & Ergonomic Action Bar (secondary -> tools -> primary CTA far-right) */}
            <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--surface)] px-2.5">
              <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {!railOpen && (
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label="展开左栏"
                    title={`展开左栏 (${formatShortcut('B')})`}
                    onClick={() => setRailOpen(true)}
                    className="hidden shrink-0 lg:inline-flex"
                  >
                    <PanelLeftOpen className="h-3.5 w-3.5" />
                  </Button>
                )}
                {openTabs.map((file) => {
                  const active = file.id === activeFile?.id
                  return (
                    <div
                      key={file.id}
                      className={cn(
                        'flex h-7 shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-[12px] transition-colors duration-150',
                        active
                          ? 'bg-[var(--surface-2)] font-medium text-[var(--ink)]'
                          : 'text-[var(--muted)] hover:bg-[var(--surface-2)]/60 hover:text-[var(--ink)]',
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

              <div className="flex shrink-0 items-center gap-1.5">
                <div className="flex items-center gap-0.5">
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label="保存快照"
                    title={`保存快照 (${formatShortcut('S')})`}
                    onClick={() => activeFile && saveVersionSnapshot(activeProblem.id, activeFile.id, '手动保存')}
                  >
                    <Save className="h-3.5 w-3.5" />
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="icon-sm" variant="ghost" aria-label="代码操作" title="更多操作">
                        <MoreHorizontal className="h-3.5 w-3.5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={formatCode}>格式化代码</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => importCodeRef.current?.click()}>导入本地文件</DropdownMenuItem>
                      <DropdownMenuItem onSelect={exportFile}>导出当前文件</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                {(canvasEnabled || debugGroupEnabled) && (
                  <div className="flex items-center gap-0.5 border-l border-[var(--line)] pl-1.5">
                    {canvasEnabled && (
                      <Button
                        size="xs"
                        variant={showCanvasPane ? 'secondary' : 'ghost'}
                        aria-label="画板"
                        title="思维画板"
                        onClick={() => toggleCompanion('canvas')}
                      >
                        <PenTool className="h-3.5 w-3.5" />
                        <span className="hidden xl:inline">画板</span>
                      </Button>
                    )}
                    {debugGroupEnabled && (
                      <Button
                        size="xs"
                        variant={showDebugPane ? 'secondary' : 'ghost'}
                        aria-label={debugEnabled ? '调试与变量' : 'AI 走查'}
                        title={
                          debugEnabled && aiEnabled
                            ? '调试 / AI 走查'
                            : debugEnabled
                              ? '调试与变量'
                              : 'AI 走查'
                        }
                        onClick={() => toggleCompanion('debug')}
                      >
                        {debugEnabled ? (
                          <Bug className="h-3.5 w-3.5" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                        <span className="hidden xl:inline">{debugEnabled ? '调试' : 'AI'}</span>
                      </Button>
                    )}
                  </div>
                )}

                <Button
                  size="sm"
                  variant="primary"
                  loading={running}
                  onClick={() => void triggerRun()}
                  title={`运行全部用例 (${formatShortcut('Enter')})`}
                  className="ml-0.5"
                >
                  <Play className="h-3 w-3" />
                  <span>运行</span>
                </Button>
              </div>
            </div>

            {/* Monaco Surface */}
            <div className="min-h-0 flex-1 bg-[var(--surface)]">
              {activeFile && (
                <CodeEditor
                  value={activeFile.content}
                  language={activeFile.lang}
                  onChange={handleEditorChange}
                  breakpoints={breakpointLines}
                  disabledBreakpoints={disabledBreakpointLines}
                  activeDebugLine={activeDebugLine}
                  diagnostics={diagnostics}
                  onToggleBreakpoint={handleToggleBp}
                  onCursorLineChange={handleCursorLineChange}
                  onSaveShortcut={handleSaveShortcut}
                  onRunShortcut={handleRunShortcut}
                />
              )}
            </div>

            {/* Bottom Console Drawer & Permanent Bottom Tab Bar */}
            {dockOpen && (
              <div
                ref={dockRef}
                className="fc-dock-enter flex shrink-0 flex-col border-t border-[var(--line)] bg-[var(--surface)]"
                style={{ height: dockHeight }}
              >
                <div
                  role="separator"
                  aria-label="拖动调整底部面板高度"
                  aria-orientation="horizontal"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                      e.preventDefault()
                      const delta = e.key === 'ArrowUp' ? 16 : -16
                      setDockHeight((h) => Math.max(130, Math.min(440, h + delta)))
                    }
                  }}
                  onPointerDown={(e) => {
                    e.preventDefault()
                    e.currentTarget.setPointerCapture(e.pointerId)
                    dockDrag.current = { y: e.clientY, height: dockHeight, latest: dockHeight }
                  }}
                  onPointerMove={(e) => {
                    if (!dockDrag.current) return
                    const next = Math.max(130, Math.min(440, dockDrag.current.height + (dockDrag.current.y - e.clientY)))
                    dockDrag.current.latest = next
                    if (dockRef.current) dockRef.current.style.height = `${next}px`
                  }}
                  onPointerUp={() => {
                    if (!dockDrag.current) return
                    const finalH = dockDrag.current.latest
                    dockDrag.current = null
                    setDockHeight(finalH)
                  }}
                  onPointerCancel={() => { dockDrag.current = null }}
                  className="h-1.5 w-full shrink-0 cursor-row-resize select-none outline-none transition-colors hover:bg-[var(--line-2)] focus:outline-none focus-visible:bg-[var(--muted)]"
                />

                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 text-[12.5px]">
                  {dockTab === 'cases' && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-end">
                        <Button size="xs" variant="outline" onClick={() => setAddingCase((v) => !v)}>
                          <Plus className="h-3 w-3" />
                          <span>新增用例</span>
                        </Button>
                      </div>

                      {addingCase && (
                        <div className="flex flex-wrap items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg)] p-2">
                          <Input
                            value={caseInput}
                            onChange={(e) => setCaseInput(e.target.value)}
                            placeholder="输入样例…"
                            className="h-7 flex-1 font-mono text-xs"
                          />
                          <Input
                            value={caseExpect}
                            onChange={(e) => setCaseExpect(e.target.value)}
                            placeholder="期望输出…"
                            className="h-7 flex-1 font-mono text-xs"
                          />
                          <Button
                            size="xs"
                            variant="primary"
                            onClick={() => {
                              if (!caseInput.trim() && !caseExpect.trim()) return
                              addTestCase(activeProblem.id, `用例 ${activeProblem.cases.length + 1}`, caseInput, caseExpect)
                              setCaseInput('')
                              setCaseExpect('')
                              setAddingCase(false)
                            }}
                          >
                            保存
                          </Button>
                        </div>
                      )}

                      <div className="divide-y divide-[var(--line)] rounded-[var(--radius-md)] border border-[var(--line)]">
                        {activeProblem.cases.map((c) => (
                          <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span
                                className={cn(
                                  'flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[11px]',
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
                                <div className="truncate font-mono text-[11.5px] text-[var(--muted)]">
                                  输入: {c.input} · 期望: {c.expect}
                                  {c.actual !== '—' && ` · 实际: ${c.actual}`}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {c.ms > 0 && (
                                <span className="font-mono text-[11px] text-[var(--faint)] num">{c.ms} ms</span>
                              )}
                              <Button size="xs" variant="ghost" onClick={() => void triggerRun(c.id)}>
                                单跑
                              </Button>
                              {activeProblem.cases.length > 1 && (
                                <button
                                  type="button"
                                  aria-label={`删除 ${c.label}`}
                                  onClick={() => setPendingDeleteCase(c.id)}
                                  className="text-[var(--faint)] hover:text-[var(--bad)] cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {dockTab === 'output' && (
                    <div className="space-y-2">
                      {!lastRun || lastRun.problemId !== activeProblem.id ? (
                        <p className="py-4 text-center text-[12px] text-[var(--muted)]">
                          按 {formatShortcut('Enter')} 或点击右上角「运行」查看编译与执行结果。
                        </p>
                      ) : (
                        <>
                          {lastRun.notice && (
                            <div className="rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1.5 text-[11.5px] text-[var(--muted)]">
                              {lastRun.notice}
                            </div>
                          )}
                          <div className="space-y-1 font-mono text-[12px]">
                            {lastRun.logs.map((log, idx) => (
                              <div key={idx} className="flex items-start gap-2">
                                <span className="w-12 shrink-0 text-[var(--faint)]">[{log.tag}]</span>
                                <span
                                  className={cn(
                                    'whitespace-pre-wrap break-all',
                                    log.tone === 'err' && 'text-[var(--bad)]',
                                    log.tone === 'ok' && 'text-[var(--ok)]',
                                    log.tone === 'out' && 'text-[var(--ink)] font-medium',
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
                        <p className="py-4 text-center text-[12px] text-[var(--muted)]">当前代码无静态检查告警。</p>
                      ) : (
                        diagnostics.map((d, i) => (
                          <div
                            key={i}
                            className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--line)] px-2.5 py-1.5"
                          >
                            <Badge tone={d.level === 'error' ? 'bad' : 'warn'}>L{d.line}</Badge>
                            <span className="text-[var(--ink-2)]">{d.text}</span>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {dockTab === 'stdin' && (
                    <textarea
                      rows={4}
                      aria-label="标准输入"
                      value={activeProblem.stdin}
                      onChange={(e) => updateStdin(activeProblem.id, e.target.value)}
                      className="w-full rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg)] p-2 font-mono text-[12px] text-[var(--ink)] focus:border-[var(--muted)] focus:outline-none"
                    />
                  )}

                  {dockTab === 'config' && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="space-y-1">
                        <label className="text-[11.5px] text-[var(--muted)]">语言标准</label>
                        <Select
                          aria-label="语言标准"
                          value={activeProblem.standard}
                          onValueChange={(v) => updateCompilerConfig(activeProblem.id, { standard: v })}
                          items={[
                            { value: 'C++20', label: 'C++20' },
                            { value: 'C++17', label: 'C++17' },
                            { value: 'C17', label: 'C17' },
                            { value: 'C11', label: 'C11' },
                          ]}
                          className="w-full"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11.5px] text-[var(--muted)]">编译器</label>
                        <Select
                          aria-label="编译器"
                          value={activeProblem.compiler}
                          onValueChange={(v) => updateCompilerConfig(activeProblem.id, { compiler: v })}
                          items={[
                            { value: 'Clang 19', label: 'Clang 19' },
                            { value: 'Clang 18', label: 'Clang 18' },
                            { value: 'GCC 14', label: 'GCC 14' },
                          ]}
                          className="w-full"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11.5px] text-[var(--muted)]">编译参数</label>
                        <Input
                          value={activeProblem.flags}
                          onChange={(e) => updateCompilerConfig(activeProblem.id, { flags: e.target.value })}
                          className="font-mono text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Permanent Bottom Console Bar — sliding active pill */}
            <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-t border-[var(--line)] bg-[var(--bg)]/55 px-2.5 text-[12px]">
              <div
                ref={dockTabsRef as React.RefObject<HTMLDivElement>}
                className="relative flex min-w-0 items-center gap-0.5 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                <span
                  aria-hidden="true"
                  style={dockTabStyle}
                  className="pointer-events-none absolute inset-y-0 left-0 rounded-[var(--radius-sm)] bg-[var(--surface)] shadow-[0_1px_1px_rgba(9,9,11,0.04)] ring-1 ring-[var(--line)]"
                />
                {([
                  ['cases', `用例 ${passedCount}/${activeProblem.cases.length}`, '用例与输出面板'],
                  ['output', '输出', '查看运行输出'],
                  ['problems', diagnostics.length > 0 ? `诊断 ${diagnostics.length}` : '诊断', '查看代码诊断'],
                  ['stdin', '输入', '编辑标准输入'],
                  ['config', '编译', '编译器配置'],
                ] as const).map(([key, label, aria]) => {
                  const active = dockOpen && dockTab === key
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-label={aria}
                      aria-expanded={key === 'cases' ? dockOpen : undefined}
                      data-active={active ? 'true' : undefined}
                      onClick={() => selectDockTab(key)}
                      className={cn(
                        'fc-press relative z-10 rounded-[var(--radius-sm)] px-2 py-1 font-medium num cursor-pointer',
                        active
                          ? 'text-[var(--ink)]'
                          : 'text-[var(--muted)] hover:text-[var(--ink)]',
                      )}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="hidden font-mono text-[11px] text-[var(--faint)] sm:inline">
                  {saving ? '保存中…' : `${activeProblem.standard} · ${activeProblem.compiler}`}
                </span>
                <button
                  type="button"
                  aria-label={dockOpen ? '收起底部面板' : '展开底部面板'}
                  onClick={() => setDockOpen((v) => !v)}
                  className="fc-press flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
                >
                  {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Right Companion Pane: Excalidraw OR Debug & AI Understanding */}
        {hasCompanion && (
          <>
          {/* 右栏紧贴 6px 拖拽分隔条 */}
          {!companionExpanded && (
            <div
              role="separator"
              aria-label="拖动调整右栏宽度"
              aria-orientation="vertical"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                  e.preventDefault()
                  const delta = e.key === 'ArrowLeft' ? 16 : -16
                  setCompanionWidth((w) => Math.max(300, Math.min(760, w + delta)))
                }
              }}
              onPointerDown={startSplitDrag('companion')}
              onPointerMove={onSplitDrag}
              onPointerUp={endSplitDrag}
              onPointerCancel={endSplitDrag}
              className="group relative z-10 hidden w-1.5 shrink-0 cursor-col-resize select-none items-center justify-center outline-none focus:outline-none focus-visible:[&>span]:h-16 focus-visible:[&>span]:bg-[var(--ink)] before:absolute before:inset-y-0 before:-left-1 before:-right-1 before:content-[''] lg:flex"
            >
              <span className="h-8 w-[2px] rounded-full bg-transparent transition-[background-color,height] duration-150 group-hover:h-12 group-hover:bg-[var(--line-2)] group-data-[dragging=true]:h-20 group-data-[dragging=true]:bg-[var(--muted)]" />
            </div>
          )}
          <aside
            ref={companionRef}
            aria-label="右侧辅助推演与调试面板"
            style={companionExpanded ? undefined : { width: `min(${companionWidth}px, 100%)` }}
            className={cn(
              'fc-panel-right min-h-0 flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] max-lg:!w-full lg:flex',
              mobilePane === 'companion' ? 'flex w-full' : 'hidden',
              companionExpanded ? 'flex-1' : 'w-full shrink-0',
            )}
          >
            {showCanvasPane && (
              <ExcalidrawBoard
                boards={activeProblem.boards}
                activeBoard={activeBoard}
                expanded={companionExpanded}
                onToggleExpand={() => setCompanionExpanded((v) => !v)}
                onClose={closeCompanion}
                onSelectBoard={(bid) => setActiveBoard(activeProblem.id, bid)}
                onCreateBoard={(name) => createBoard(activeProblem.id, name)}
                onDuplicateBoard={(bid) => duplicateBoard(activeProblem.id, bid)}
                onDeleteBoard={(bid) => setPendingDeleteBoard(bid)}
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
                lastStderr={lastRun?.stderr}
                frames={activeProblem.debugFrames}
                breakpoints={activeProblem.breakpoints}
                frameIndex={frameIndex}
                showDebugTab={debugEnabled}
                showAiTab={aiEnabled}
                expanded={companionExpanded}
                onToggleExpand={() => setCompanionExpanded((v) => !v)}
                onClose={closeCompanion}
                onFrameChange={setFrameIndex}
                onToggleBreakpointEnabled={(ln) => toggleBreakpointEnabled(activeProblem.id, ln)}
                onUpdateBreakpointCondition={(ln, cond) => updateBreakpointCondition(activeProblem.id, ln, cond)}
              />
            )}
          </aside>
          </>
        )}
      </div>

      <ConfirmDialog
        open={pendingDeleteCase !== null}
        onOpenChange={(open) => !open && setPendingDeleteCase(null)}
        title="删除这个用例？"
        description="用例的输入与期望值会被删除，且无法恢复。"
        onConfirm={() => {
          if (!pendingDeleteCase) return
          deleteTestCase(activeProblem.id, pendingDeleteCase)
          setPendingDeleteCase(null)
        }}
      />

      <ConfirmDialog
        open={pendingDeleteBoard !== null}
        onOpenChange={(open) => !open && setPendingDeleteBoard(null)}
        title="删除这块画板？"
        description="画板内容与历史快照会一并删除，且无法恢复。"
        onConfirm={() => {
          if (!pendingDeleteBoard) return
          deleteBoard(activeProblem.id, pendingDeleteBoard)
          setPendingDeleteBoard(null)
        }}
      />

      {/* Add Code Template Dialog */}
      <Dialog open={addingTemplate} onOpenChange={setAddingTemplate}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>新建代码模板</DialogTitle>
          </DialogHeader>
          <DialogBody className="space-y-3">
            <Input
              aria-label="模板名称"
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
              placeholder="模板名称，如：线段树模板"
              autoFocus
            />
            <textarea
              aria-label="模板代码"
              rows={7}
              value={tplSnippet}
              onChange={(e) => setTplSnippet(e.target.value)}
              placeholder="输入 C++ / C 代码片段…"
              className="w-full rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg)] p-2.5 font-mono text-[12px] text-[var(--ink)] placeholder:text-[var(--faint)] focus:border-[var(--muted)] focus:outline-none"
            />
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAddingTemplate(false)}>取消</Button>
            <Button
              variant="primary"
              disabled={!tplName.trim() || !tplSnippet.trim()}
              onClick={() => {
                addTemplate(tplName, tplSnippet)
                setTplName('')
                setTplSnippet('')
                setAddingTemplate(false)
              }}
            >
              保存模板
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Snapshot Diff Dialog (Monaco DiffEditor) */}
      <Dialog open={Boolean(diffVersionCode)} onOpenChange={(open) => !open && setDiffVersionCode(null)}>
        <DialogContent size="lg" className="h-[72vh]">
          <DialogHeader>
            <DialogTitle>版本对照：{diffVersionCode?.title} ↔ 当前代码</DialogTitle>
          </DialogHeader>
          <div className="min-h-0 flex-1">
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
