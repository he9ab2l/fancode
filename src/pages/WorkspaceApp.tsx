import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Bug,
  Check,
  ChevronDown,
  ChevronRight,
  FileCode,
  Folder,
  List,
  MoreHorizontal,
  PanelLeft,
  PenTool,
  Play,
  Plus,
  Save,
  Sparkles,
  Trash2,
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
  DialogContent,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
  SearchInput,
  Select,
} from '../components/ui'
import { isModuleEnabled } from '../core/config'
import { codeTemplates } from '../lib/data'
import { useStore } from '../lib/store'
import { cn } from '../lib/utils'
import { useConfigStore } from '../stores/useConfigStore'

export default function WorkspaceApp() {
  const { id: routeProblemId } = useParams()
  const navigate = useNavigate()
  const config = useConfigStore((s) => s.config)

  const {
    problems,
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
  const [railTab, setRailTab] = useState<'problem' | 'files' | 'history'>('problem')
  const [treeQuery, setTreeQuery] = useState('')
  const [collapsedFolders, setCollapsedFolders] = useState<string[]>([])
  const [openFileIds, setOpenFileIds] = useState<string[]>([])
  const [selectedLine, setSelectedLine] = useState(1)
  const [addingFile, setAddingFile] = useState(false)
  const [newFileName, setNewFileName] = useState('')
  const [renamingFileId, setRenamingFileId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')
  const [snapNote, setSnapNote] = useState('')
  const [diffVersionCode, setDiffVersionCode] = useState<{ title: string; code: string } | null>(null)
  const [pendingDeleteCase, setPendingDeleteCase] = useState<string | null>(null)
  const [pendingDeleteBoard, setPendingDeleteBoard] = useState<string | null>(null)

  const [dockOpen, setDockOpen] = useState(false)
  const [dockTab, setDockTab] = useState<'cases' | 'output' | 'problems' | 'stdin' | 'config'>('cases')
  const [dockHeight, setDockHeight] = useState(196)
  const dockDrag = useRef<{ y: number; height: number } | null>(null)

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

  const lines = (activeFile?.content ?? '').split('\n')
  const diagnostics = useMemo(() => {
    const out: { line: number; level: 'error' | 'warn'; text: string }[] = []
    lines.forEach((ln, idx) => {
      if (ln.includes('SYNTAX_ERROR')) {
        out.push({ line: idx + 1, level: 'error', text: '存在语法错误占位标记 SYNTAX_ERROR' })
      }
      if (ln.includes('.size()') && !ln.includes('(int)')) {
        out.push({ line: idx + 1, level: 'warn', text: '无符号 size_t 与 int 比较建议强转 (int)' })
      }
    })
    return out
  }, [lines])

  const passedCount = activeProblem.cases.filter((c) => c.status === 'pass').length
  const showCanvasPane = showCanvas && canvasEnabled
  const showDebugPane = (showDebug || showAi) && debugGroupEnabled && !showCanvasPane
  const hasCompanion = showCanvasPane || showDebugPane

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
      {/* Minimal Borderless Top Bar：窄屏两行（题目行 + 操作行），避免控件互相遮挡 */}
      <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 bg-transparent px-3 py-1 lg:h-11 lg:flex-nowrap lg:py-0 lg:pl-0 lg:pr-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 lg:flex-none sm:gap-2">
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

          <Select
            aria-label="切换当前题目"
            size="xs"
            value={activeProblem.id}
            onValueChange={(id) => {
              selectProblem(id)
              navigate(`/workspace/${id}`)
            }}
            items={problems.map((p) => ({ value: p.id, label: `#${p.id} ${p.title}` }))}
            className="min-w-0 flex-1 border-transparent bg-transparent hover:bg-[var(--surface)] lg:max-w-[230px]"
          />

          <span className="hidden font-mono text-[11px] text-[var(--faint)] md:inline">{activeProblem.standard}</span>

          <Button size="icon-sm" variant="ghost" aria-label="全部工作空间" title="全部工作空间" asChild>
            <Link to="/workspace">
              <List className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>

        <div className="flex w-full items-center justify-between gap-1 sm:w-auto sm:justify-end">
          {saving && (
            <span className="hidden text-[11px] text-[var(--faint)] sm:inline mr-1">
              保存中…
            </span>
          )}

          <Button
            size="xs"
            variant={dockOpen ? 'secondary' : 'ghost'}
            onClick={() => setDockOpen((v) => !v)}
          >
            <span className="num">用例 {passedCount}/{activeProblem.cases.length}</span>
          </Button>

          {canvasEnabled && (
            <Button
              size="xs"
              variant={showCanvasPane ? 'secondary' : 'ghost'}
              onClick={() => toggleCompanion('canvas')}
            >
              <PenTool className="hidden h-3.5 w-3.5 sm:block" />
              <span>画板</span>
            </Button>
          )}

          {debugGroupEnabled && (
            <Button
              size="xs"
              variant={showDebugPane ? 'secondary' : 'ghost'}
              onClick={() => toggleCompanion('debug')}
            >
              {debugEnabled ? (
                <Bug className="hidden h-3.5 w-3.5 sm:block" />
              ) : (
                <Sparkles className="hidden h-3.5 w-3.5 sm:block" />
              )}
              <span>{debugEnabled && aiEnabled ? '调试 / AI' : debugEnabled ? '调试' : 'AI 走查'}</span>
            </Button>
          )}

          <Button size="xs" variant="primary" loading={running} onClick={() => void triggerRun()} className="sm:ml-1">
            <Play className="hidden h-3 w-3 sm:block" />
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

      {/* Main Split Floating Cards */}
      <div className="flex min-h-0 flex-1 gap-2 overflow-hidden px-2 pb-2 lg:pl-0">
        {/* Left Explorer / Problem Rail */}
        {(railOpen || mobilePane === 'rail') && !companionExpanded && (
          <aside
            aria-label="题面与文件栏"
            className={cn(
              'w-full shrink-0 flex-col overflow-hidden rounded-[12px] border border-[var(--line)] bg-[var(--surface)] lg:w-[264px]',
              mobilePane === 'rail' ? 'flex lg:flex' : 'hidden',
              railOpen && 'lg:flex',
            )}
          >
            <div className="flex h-9 shrink-0 items-center border-b border-[var(--line)] px-2 text-[12px]">
              {([
                ['problem', '题面'],
                ['files', '文件'],
                ['history', '版本'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRailTab(key)}
                  className={cn(
                    'relative flex h-9 items-center px-2.5 font-medium transition-colors cursor-pointer',
                    railTab === key
                      ? 'text-[var(--ink)] after:absolute after:inset-x-1 after:bottom-0 after:h-[1.5px] after:bg-[var(--ink)]'
                      : 'text-[var(--muted)] hover:text-[var(--ink)]',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3 text-[13px]">
              {railTab === 'problem' && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-[var(--muted)]">#{activeProblem.id} · {activeProblem.source}</span>
                      <Badge tone={activeProblem.difficulty === '简单' ? 'ok' : activeProblem.difficulty === '中等' ? 'warn' : 'bad'}>
                        {activeProblem.difficulty}
                      </Badge>
                    </div>
                    <h2 className="text-[15px] font-semibold text-[var(--ink)]">{activeProblem.title}</h2>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {activeProblem.tags.map((t) => (
                        <Badge key={t} tone="outline">
                          {t}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-[11.5px] font-medium text-[var(--muted)]">描述</h3>
                    <MarkdownView content={activeProblem.statement} />
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-[11.5px] font-medium text-[var(--muted)]">输入输出</h3>
                    <p className="text-[12.5px] text-[var(--ink-2)]">{activeProblem.ioSpec}</p>
                    <p className="text-[12px] text-[var(--muted)]">{activeProblem.constraintNote}</p>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-[11.5px] font-medium text-[var(--muted)]">样例</h3>
                    {activeProblem.samples.map((s, idx) => (
                      <div key={idx} className="border-l-2 border-[var(--line-2)] pl-2.5 text-[12px] space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] text-[var(--faint)]">#{idx + 1}</span>
                          <button
                            type="button"
                            onClick={() => {
                              updateStdin(activeProblem.id, s.input)
                              setDockOpen(true)
                              setDockTab('stdin')
                            }}
                            className="text-[11px] text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                          >
                            填入输入
                          </button>
                        </div>
                        <div className="font-mono text-[11.5px] space-y-0.5">
                          <div className="text-[var(--muted)]">in: <span className="text-[var(--ink)]">{s.input}</span></div>
                          <div className="text-[var(--muted)]">out: <span className="text-[var(--ink)]">{s.output}</span></div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[11.5px] font-medium text-[var(--muted)]">笔记</h3>
                      <span className="font-mono text-[11px] text-[var(--faint)]">
                        {activeProblem.timeComplexity} · {activeProblem.spaceComplexity}
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      value={activeProblem.ideaNote}
                      onChange={(e) => updateProblem(activeProblem.id, { ideaNote: e.target.value })}
                      placeholder="思路与易错点…"
                      className="w-full rounded-[var(--radius-md)] border border-[var(--line)] bg-transparent p-2 text-[12.5px] text-[var(--ink)] placeholder:text-[var(--faint)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {railTab === 'files' && (
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5">
                    <SearchInput
                      value={treeQuery}
                      onValueChange={setTreeQuery}
                      placeholder="筛选文件"
                      className="flex-1"
                    />
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="icon" variant="outline" aria-label="新建或导入文件">
                          <Plus className="h-3.5 w-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => setAddingFile(true)}>新建文件</DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() => createFolder(activeProblem.id, `dir_${activeProblem.folders.length + 1}`)}
                        >
                          新建目录
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onSelect={() => importCodeRef.current?.click()}>导入本地源码</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  {addingFile && (
                    <div className="flex gap-1.5">
                      <Input
                        value={newFileName}
                        onChange={(e) => setNewFileName(e.target.value)}
                        placeholder="helper.cpp"
                        className="h-7 text-xs"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            createFile(activeProblem.id, newFileName, activeProblem.folders[0] ?? 'src')
                            setNewFileName('')
                            setAddingFile(false)
                          }
                          if (e.key === 'Escape') setAddingFile(false)
                        }}
                      />
                      <Button
                        size="xs"
                        variant="primary"
                        onClick={() => {
                          createFile(activeProblem.id, newFileName, activeProblem.folders[0] ?? 'src')
                          setNewFileName('')
                          setAddingFile(false)
                        }}
                      >
                        创建
                      </Button>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    {activeProblem.folders.map((folder) => {
                      const collapsed = collapsedFolders.includes(folder)
                      const files = filteredFiles.filter((f) => f.folder === folder)
                      return (
                        <div key={folder}>
                          <button
                            type="button"
                            onClick={() =>
                              setCollapsedFolders((prev) =>
                                prev.includes(folder) ? prev.filter((x) => x !== folder) : [...prev, folder],
                              )
                            }
                            className="flex w-full items-center gap-1.5 rounded-[var(--radius-sm)] px-1.5 py-1 text-[12px] font-medium text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
                          >
                            {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                            <Folder className="h-3.5 w-3.5" />
                            <span>{folder}</span>
                            <span className="ml-auto font-mono text-[11px] text-[var(--faint)]">{files.length}</span>
                          </button>
                          {!collapsed &&
                            files.map((file) => (
                              <div
                                key={file.id}
                                className={cn(
                                  'group ml-3 flex items-center justify-between rounded-[var(--radius-sm)] px-2 py-1 text-[12.5px]',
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
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                        <button
                                          type="button"
                                          aria-label={`${file.name} 操作`}
                                          className="opacity-0 group-hover:opacity-100 text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                                        >
                                          <MoreHorizontal className="h-3.5 w-3.5" />
                                        </button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent align="end">
                                        <DropdownMenuItem
                                          onSelect={() => {
                                            setRenamingFileId(file.id)
                                            setRenameDraft(file.name)
                                          }}
                                        >
                                          重命名
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                          destructive
                                          disabled={activeProblem.files.length <= 1}
                                          onSelect={() => deleteFile(activeProblem.id, file.id)}
                                        >
                                          删除文件
                                        </DropdownMenuItem>
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                  </>
                                )}
                              </div>
                            ))}
                        </div>
                      )
                    })}
                  </div>

                  {templatesEnabled && activeFile && (
                    <div className="border-t border-[var(--line)] pt-3 space-y-1.5">
                      <div className="text-[11px] font-medium text-[var(--faint)]">快速插入代码模板</div>
                      <div className="space-y-1">
                        {codeTemplates.map((tpl) => (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() =>
                              updateFileContent(
                                activeProblem.id,
                                activeFile.id,
                                `${activeFile.content.trimEnd()}\n\n${tpl.snippet}\n`,
                              )
                            }
                            className="flex w-full items-center justify-between rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5 text-[12px] text-[var(--ink-2)] hover:border-[var(--line-2)] hover:text-[var(--ink)] cursor-pointer"
                          >
                            <span>{tpl.name}</span>
                            <Plus className="h-3 w-3 text-[var(--muted)]" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {railTab === 'history' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="text-[12px] font-medium text-[var(--muted)]">保存版本快照</div>
                    <div className="flex gap-1.5">
                      <Input
                        value={snapNote}
                        onChange={(e) => setSnapNote(e.target.value)}
                        placeholder="快照备注…"
                        className="h-7 text-xs"
                      />
                      <Button
                        size="xs"
                        variant="primary"
                        onClick={() => {
                          if (activeFile) saveVersionSnapshot(activeProblem.id, activeFile.id, snapNote)
                          setSnapNote('')
                        }}
                      >
                        保存
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[12px] font-medium text-[var(--muted)]">
                      代码版本 ({activeProblem.versions.length})
                    </div>
                    {activeProblem.versions.length === 0 ? (
                      <p className="text-[12px] text-[var(--faint)]">暂无历史快照。</p>
                    ) : (
                      activeProblem.versions.map((ver) => (
                        <div
                          key={ver.id}
                          className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg)] p-2 text-[12px]"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-mono font-medium text-[var(--ink)]">{ver.fileName}</div>
                            <div className="truncate text-[11px] text-[var(--muted)]">
                              {ver.note} · {ver.savedAt}
                            </div>
                          </div>
                          <div className="flex shrink-0 gap-1">
                            <Button
                              size="xs"
                              variant="ghost"
                              onClick={() => setDiffVersionCode({ title: `${ver.fileName} (${ver.savedAt})`, code: ver.content })}
                            >
                              Diff
                            </Button>
                            <Button size="xs" variant="outline" onClick={() => restoreVersion(activeProblem.id, ver.id)}>
                              恢复
                            </Button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="space-y-1.5 border-t border-[var(--line)] pt-3">
                    <div className="text-[12px] font-medium text-[var(--muted)]">
                      运行记录 ({activeProblem.runHistory.length})
                    </div>
                    {activeProblem.runHistory.length === 0 ? (
                      <p className="text-[12px] text-[var(--faint)]">尚未运行过。</p>
                    ) : (
                      activeProblem.runHistory.map((rh) => (
                        <div
                          key={rh.id}
                          className="flex items-center justify-between rounded-[var(--radius-sm)] border border-[var(--line)] px-2.5 py-1.5 text-[12px]"
                        >
                          <span
                            className={
                              rh.status === 'pass'
                                ? 'font-medium text-[var(--ok)]'
                                : rh.status === 'fail' || rh.status === 'compile_error'
                                  ? 'font-medium text-[var(--bad)]'
                                  : 'font-medium text-[var(--muted)]'
                            }
                          >
                            {rh.status === 'compile_error'
                              ? '编译错误'
                              : rh.status === 'skipped'
                                ? `未验证 · ${rh.total} 个用例未执行`
                                : `${rh.passed}/${rh.total} 通过`}
                          </span>
                          <span className="font-mono text-[11px] text-[var(--muted)] num">
                            {rh.at} · {rh.ms} ms
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Center Monaco Editor + Bottom Dock */}
        {!companionExpanded && (
          <section
            aria-label="代码编辑区"
            className={cn(
              'min-w-0 flex-1 flex-col overflow-hidden rounded-[12px] border border-[var(--line)] bg-[var(--surface)] lg:flex lg:min-w-[380px]',
              mobilePane === 'code' ? 'flex' : 'hidden',
            )}
          >
            {/* Editor Tabs Bar */}
            <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--surface)] px-2">
              <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">
                {openTabs.map((file) => {
                  const active = file.id === activeFile?.id
                  return (
                    <div
                      key={file.id}
                      className={cn(
                        'flex h-7 items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-[12px]',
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
                  onClick={() => activeFile && saveVersionSnapshot(activeProblem.id, activeFile.id, '手动保存')}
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
                    <DropdownMenuItem onSelect={formatCode}>格式化代码</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => importCodeRef.current?.click()}>导入本地文件</DropdownMenuItem>
                    <DropdownMenuItem onSelect={exportFile}>导出当前文件</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            {/* Monaco Surface */}
            <div className="min-h-0 flex-1 bg-[var(--surface)]">
              {activeFile && (
                <CodeEditor
                  value={activeFile.content}
                  language={activeFile.lang}
                  onChange={(val) => updateFileContent(activeProblem.id, activeFile.id, val)}
                  breakpoints={activeProblem.breakpoints.map((b) => b.line)}
                  disabledBreakpoints={activeProblem.breakpoints.filter((b) => !b.enabled).map((b) => b.line)}
                  activeDebugLine={activeDebugLine}
                  diagnostics={diagnostics}
                  onToggleBreakpoint={(ln) => toggleBreakpoint(activeProblem.id, ln)}
                  onCursorLineChange={setSelectedLine}
                  onSaveShortcut={() => saveVersionSnapshot(activeProblem.id, activeFile.id, '快捷键保存')}
                  onRunShortcut={() => void triggerRun()}
                />
              )}
            </div>

            {/* Bottom Drawer (only shown when open via topbar toggle or Run) */}
            {dockOpen && (
              <div
                className="flex shrink-0 flex-col border-t border-[var(--line)] bg-[var(--surface)]"
                style={{ height: dockHeight }}
              >
                <div
                  role="separator"
                  aria-label="拖动调整底部面板高度"
                  aria-orientation="horizontal"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    // 键盘等价操作：↑ 变高、↓ 变矮
                    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                      e.preventDefault()
                      const delta = e.key === 'ArrowUp' ? 16 : -16
                      setDockHeight((h) => Math.max(120, Math.min(440, h + delta)))
                    }
                  }}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId)
                    dockDrag.current = { y: e.clientY, height: dockHeight }
                  }}
                  onPointerMove={(e) => {
                    if (!dockDrag.current) return
                    const next = dockDrag.current.height + (dockDrag.current.y - e.clientY)
                    setDockHeight(Math.max(120, Math.min(440, next)))
                  }}
                  onPointerUp={() => { dockDrag.current = null }}
                  className="h-1 w-full cursor-row-resize hover:bg-[var(--accent)]/40 focus-visible:bg-[var(--accent)]/40"
                />

                <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] px-3 text-[12px]">
                  <div className="flex min-w-0 items-center gap-1 overflow-x-auto whitespace-nowrap">
                    {([
                      ['cases', `用例 (${passedCount}/${activeProblem.cases.length})`],
                      ['output', '输出'],
                      ['problems', `诊断 (${diagnostics.length})`],
                      ['stdin', '输入'],
                      ['config', '配置'],
                    ] as const).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setDockTab(key)}
                        className={cn(
                          'rounded-[var(--radius-sm)] px-2 py-1 font-medium transition-colors cursor-pointer',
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
                    onClick={() => setDockOpen(false)}
                    className="flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] text-[var(--muted)] hover:bg-[var(--surface-2)] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto p-3 text-[12.5px]">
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
                          按 ⌘Enter 或点击右上角「运行」查看编译与执行结果。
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
                      className="w-full rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg)] p-2 font-mono text-[12px] text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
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
          </section>
        )}

        {/* Right Companion Pane: Excalidraw OR Debug & AI Understanding */}
        {hasCompanion && (
          <aside
            aria-label="右侧辅助推演与调试面板"
            className={cn(
              'min-h-0 flex-col overflow-hidden rounded-[12px] border border-[var(--line)] bg-[var(--surface)] lg:flex',
              mobilePane === 'companion' ? 'flex w-full' : 'hidden',
              companionExpanded
                ? 'flex-1'
                : showCanvasPane
                  ? 'w-full lg:w-[460px] xl:w-[520px] shrink-0'
                  : 'w-full lg:w-[390px] xl:w-[430px] shrink-0',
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
                onFrameChange={setFrameIndex}
                onToggleBreakpointEnabled={(ln) => toggleBreakpointEnabled(activeProblem.id, ln)}
                onUpdateBreakpointCondition={(ln, cond) => updateBreakpointCondition(activeProblem.id, ln, cond)}
              />
            )}
          </aside>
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
