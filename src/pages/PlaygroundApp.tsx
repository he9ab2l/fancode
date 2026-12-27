import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FileCode, Folder, GitCompare, History, Play, Plus, Save, Terminal, Trash2, X } from 'lucide-react'
import AppShell from '../components/AppShell'
import { CodeDiffViewer, CodeEditor } from '../components/CodeEditor'
import ErrorBoundary from '../components/ErrorBoundary'
import ModuleGuard from '../components/ModuleGuard'
import {
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Input,
  Select,
  Textarea,
} from '../components/ui'
import { useStoreShallow } from '../lib/store'
import { cn } from '../lib/utils'
import { executeCode } from '../services/execution'
import { checkCppSyntax } from '../services/syntax'
import type { ExecuteResponse } from '../services/types'
import { useConfigStore } from '../stores/useConfigStore'
import type { WorkspaceFile } from '../types/domain'

const ROOT_FOLDER_VALUE = '__root__'

export default function PlaygroundApp() {
  const backend = useConfigStore((s) => s.config.backend)
  const {
    playgroundFiles,
    playgroundFolders,
    playgroundVersions,
    createPlaygroundFile,
    updatePlaygroundFile,
    renamePlaygroundFile,
    deletePlaygroundFile,
    createPlaygroundFolder,
    savePlaygroundVersion,
    restorePlaygroundVersion,
    deletePlaygroundVersion,
  } = useStoreShallow((s) => ({
    playgroundFiles: s.playgroundFiles,
    playgroundFolders: s.playgroundFolders,
    playgroundVersions: s.playgroundVersions,
    createPlaygroundFile: s.createPlaygroundFile,
    updatePlaygroundFile: s.updatePlaygroundFile,
    renamePlaygroundFile: s.renamePlaygroundFile,
    deletePlaygroundFile: s.deletePlaygroundFile,
    createPlaygroundFolder: s.createPlaygroundFolder,
    savePlaygroundVersion: s.savePlaygroundVersion,
    restorePlaygroundVersion: s.restorePlaygroundVersion,
    deletePlaygroundVersion: s.deletePlaygroundVersion,
  }))

  const [activeId, setActiveId] = useState(playgroundFiles[0]?.id ?? '')
  const [tabs, setTabs] = useState<string[]>(playgroundFiles.slice(0, 2).map((f) => f.id))
  const [compareId, setCompareId] = useState('')
  const [compareOn, setCompareOn] = useState(false)
  const [showSnapshots, setShowSnapshots] = useState(false)
  const [diffSnapshot, setDiffSnapshot] = useState<{ title: string; code: string } | null>(null)
  const [creating, setCreating] = useState<'file' | 'folder' | null>(null)
  const [draftName, setDraftName] = useState('')
  const [draftFolder, setDraftFolder] = useState(ROOT_FOLDER_VALUE)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [savedNotice, setSavedNotice] = useState('')
  const [pendingDeleteFile, setPendingDeleteFile] = useState<WorkspaceFile | null>(null)

  // F3: Playground independent compile & run state (never mutates problems[] or stats)
  const [standard, setStandard] = useState('C++20')
  const [compiler, setCompiler] = useState('GCC 14')
  const [stdinText, setStdinText] = useState('')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [drawerTab, setDrawerTab] = useState<'output' | 'stdin' | 'diagnostics'>('output')
  const [running, setRunning] = useState(false)
  const [runResult, setRunResult] = useState<ExecuteResponse | null>(null)
  const [runError, setRunError] = useState('')

  const active = playgroundFiles.find((f) => f.id === activeId) ?? playgroundFiles[0]
  const compareFile = playgroundFiles.find((f) => f.id === compareId) ?? playgroundFiles.find((f) => f.id !== active?.id)

  const diagnostics = useMemo(() => {
    if (!active || (active.lang !== 'cpp' && active.lang !== 'h')) return []
    return checkCppSyntax(active.content)
  }, [active])

  const groups = useMemo(() => {
    const map = new Map<string, typeof playgroundFiles>()
    map.set('', playgroundFiles.filter((f) => !f.folder))
    playgroundFolders.forEach((folder) => map.set(folder, playgroundFiles.filter((f) => f.folder === folder)))
    return Array.from(map.entries())
  }, [playgroundFiles, playgroundFolders])

  const openFile = (id: string) => {
    setActiveId(id)
    setTabs((prev) => (prev.includes(id) ? prev : [...prev, id]))
  }

  const closeTab = (id: string) => {
    if (tabs.length <= 1) return
    const next = tabs.filter((t) => t !== id)
    setTabs(next)
    if (activeId === id && next.length) setActiveId(next[next.length - 1])
  }

  const commitCreate = () => {
    if (!creating) return
    if (creating === 'file') {
      createPlaygroundFile(draftName, draftFolder === ROOT_FOLDER_VALUE ? '' : draftFolder)
    } else {
      createPlaygroundFolder(draftName)
    }
    setCreating(null)
    setDraftName('')
  }

  const saveSnap = useCallback(() => {
    if (!active) return
    savePlaygroundVersion(active.id)
    setSavedNotice('已保存快照')
    window.setTimeout(() => setSavedNotice(''), 1400)
  }, [active, savePlaygroundVersion])

  const runPlayground = useCallback(async () => {
    if (!active) return
    setRunning(true)
    setRunError('')
    setDrawerOpen(true)
    setDrawerTab('output')

    const sourceFiles = playgroundFiles
      .filter((f) => f.lang === 'cpp' || f.lang === 'h')
      .map((f) => ({
        path: f.folder ? `${f.folder}/${f.name}` : f.name,
        content: f.content,
      }))
    const entryFile = active.folder ? `${active.folder}/${active.name}` : active.name

    try {
      const res = await executeCode(
        {
          problemId: 'playground',
          code: active.content,
          entryFile,
          files: sourceFiles.length > 0 ? sourceFiles : undefined,
          language: standard,
          compiler,
          flags: '-O2 -Wall',
          timeLimitMs: 1500,
          memLimitMb: 256,
          stdin: stdinText,
          cases: [],
        },
        backend,
      )
      setRunResult(res)
    } catch (err) {
      setRunResult(null)
      setRunError(err instanceof Error ? err.message : '运行请求失败，请检查本地编译服务连接')
    } finally {
      setRunning(false)
    }
  }, [active, playgroundFiles, standard, compiler, stdinText, backend])

  const runRef = useRef(runPlayground)
  runRef.current = runPlayground

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey
      if (!meta || e.key !== 'Enter') return
      const target = e.target as HTMLElement | null
      if (target?.closest('.monaco-editor')) return
      e.preventDefault()
      void runRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <ModuleGuard moduleId="playground">
      <AppShell flush>
        {/* Borderless Top Action Bar (ADS 48px = 6x8px, single primary CTA = 运行) */}
        <div className="flex h-12 shrink-0 items-center justify-between gap-2 bg-transparent px-3 lg:pl-0 lg:pr-2">
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="text-[length:var(--text-md)] font-semibold leading-6 tracking-[-0.015em] text-[var(--ink)]">
              演草室
            </h1>
            <span className="hidden text-[length:var(--text-xs)] text-[var(--muted)] xl:inline">
              自由草稿区，运行结果不计入题库进度
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Select
              aria-label="演草语言标准"
              size="xs"
              value={standard}
              onValueChange={setStandard}
              items={[
                { value: 'C++20', label: 'C++20' },
                { value: 'C++17', label: 'C++17' },
                { value: 'C17', label: 'C17' },
              ]}
              className="hidden sm:inline-flex"
            />
            <Select
              aria-label="演草编译器"
              size="xs"
              value={compiler}
              onValueChange={setCompiler}
              items={[
                { value: 'GCC 14', label: 'GCC 14' },
                { value: 'Clang 18', label: 'Clang 18' },
              ]}
              className="hidden md:inline-flex"
            />
            <Button
              size="xs"
              variant="ghost"
              onClick={() => {
                setCreating('file')
                setDraftName('draft.cpp')
                setDraftFolder(ROOT_FOLDER_VALUE)
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">新建文件</span>
            </Button>
            <Button
              size="xs"
              variant={compareOn ? 'secondary' : 'ghost'}
              disabled={playgroundFiles.length < 2}
              onClick={() => {
                setCompareOn((v) => !v)
                if (!compareId) {
                  setCompareId(playgroundFiles.find((f) => f.id !== active?.id)?.id ?? '')
                }
              }}
            >
              <GitCompare className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{compareOn ? '退出对比' : '对比'}</span>
            </Button>
            <Button
              size="xs"
              variant={showSnapshots ? 'secondary' : 'ghost'}
              onClick={() => setShowSnapshots((v) => !v)}
            >
              <History className="h-3.5 w-3.5" />
              <span className="num">快照 ({playgroundVersions.length})</span>
            </Button>
            <Button size="xs" variant="outline" onClick={saveSnap}>
              <Save className="h-3.5 w-3.5" />
              <span>{savedNotice || '保存快照'}</span>
            </Button>
            <Button
              size="xs"
              variant={drawerOpen ? 'secondary' : 'ghost'}
              aria-label="切换运行输出抽屉"
              onClick={() => setDrawerOpen((v) => !v)}
            >
              <Terminal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">终端</span>
            </Button>
            <Button size="xs" variant="primary" loading={running} onClick={() => void runPlayground()}>
              <Play className="h-3 w-3" />
              <span>运行</span>
            </Button>
          </div>
        </div>

        {/* Floating Split Surface */}
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden px-2 pb-2 lg:flex-row lg:pl-0">
          {/* Left File Tree Card */}
          <aside
            aria-label="演草文件列表"
            className="flex max-h-56 w-full shrink-0 flex-col overflow-hidden rounded-[var(--radius-xl)] border border-[var(--line)] bg-[var(--surface)] lg:max-h-none lg:w-60"
          >
            <div className="flex h-10 shrink-0 items-center justify-between border-b border-[var(--line)] px-3 text-[length:var(--text-xs)] font-medium text-[var(--muted)]">
              <span>文件列表</span>
              <button
                type="button"
                aria-label="新建分组"
                title="新建分组"
                onClick={() => {
                  setCreating('folder')
                  setDraftName('新分组')
                }}
                className="flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] transition-colors duration-[var(--m-in)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {creating && (
                <div className="mb-3 space-y-2 rounded-[var(--radius-md)] bg-[var(--bg)] p-2">
                  <Input
                    autoFocus
                    aria-label={creating === 'file' ? '新文件名' : '新分组名'}
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitCreate()
                      if (e.key === 'Escape') setCreating(null)
                    }}
                    className="h-7 text-[length:var(--text-xs)]"
                  />
                  {creating === 'file' && (
                    <Select
                      aria-label="目标分组"
                      size="xs"
                      value={draftFolder}
                      onValueChange={setDraftFolder}
                      items={[
                        { value: ROOT_FOLDER_VALUE, label: '根目录' },
                        ...playgroundFolders.map((f) => ({ value: f, label: f })),
                      ]}
                      className="w-full"
                    />
                  )}
                  <div className="flex justify-end gap-1">
                    <Button size="xs" variant="ghost" onClick={() => setCreating(null)}>
                      取消
                    </Button>
                    <Button size="xs" variant="primary" onClick={commitCreate}>
                      创建
                    </Button>
                  </div>
                </div>
              )}

              <div className="space-y-3 text-[length:var(--text-xs)]">
                {groups.map(([folder, files]) => (
                  <div key={folder || 'root'} className="space-y-0.5">
                    <div className="flex items-center gap-1.5 px-1.5 py-0.5 text-[length:var(--text-micro)] font-medium text-[var(--faint)]">
                      <Folder className="h-3 w-3" />
                      <span>{folder || '根目录'}</span>
                    </div>
                    {files.map((f) => (
                      <div
                        key={f.id}
                        className={cn(
                          'group flex items-center justify-between rounded-[var(--radius-sm)] px-2 py-1 transition-colors duration-[var(--m-in)]',
                          f.id === active?.id
                            ? 'bg-[var(--surface-2)] font-medium text-[var(--ink)]'
                            : 'text-[var(--ink-2)] hover:bg-[var(--surface-2)]/60',
                        )}
                      >
                        {editingId === f.id ? (
                          <Input
                            autoFocus
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            onBlur={() => {
                              renamePlaygroundFile(f.id, editName)
                              setEditingId(null)
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                renamePlaygroundFile(f.id, editName)
                                setEditingId(null)
                              }
                              if (e.key === 'Escape') setEditingId(null)
                            }}
                            className="h-6 text-[length:var(--text-xs)]"
                          />
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => openFile(f.id)}
                              onDoubleClick={() => {
                                setEditingId(f.id)
                                setEditName(f.name)
                              }}
                              className="flex min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer"
                            >
                              <FileCode className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                              <span className="truncate">{f.name}</span>
                            </button>
                            {playgroundFiles.length > 1 && (
                              <button
                                type="button"
                                aria-label={`删除 ${f.name}`}
                                onClick={() => setPendingDeleteFile(f)}
                                className="flex h-5 w-5 items-center justify-center rounded-[var(--radius-sm)] text-[var(--faint)] opacity-100 transition-opacity duration-[var(--m-in)] hover:bg-[var(--bad-soft)] hover:text-[var(--bad)] focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </aside>

          {/* Center Editor / Diff Card + F3 Output/Stdin Drawer */}
          <section
            aria-label="演草编辑区"
            className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[var(--radius-xl)] border border-[var(--line)] bg-[var(--surface)]"
          >
            <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] px-3">
              <div className="flex items-center gap-1 overflow-x-auto">
                {tabs.map((id) => {
                  const f = playgroundFiles.find((x) => x.id === id)
                  if (!f) return null
                  return (
                    <div
                      key={id}
                      className={cn(
                        'flex h-7 items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-[length:var(--text-xs)] transition-colors duration-[var(--m-in)]',
                        id === active?.id
                          ? 'bg-[var(--surface-2)] font-medium text-[var(--ink)]'
                          : 'text-[var(--muted)] hover:text-[var(--ink)]',
                      )}
                    >
                      <button type="button" onClick={() => setActiveId(id)} className="cursor-pointer">
                        {f.name}
                      </button>
                      {tabs.length > 1 && (
                        <button
                          type="button"
                          aria-label={`关闭 ${f.name}`}
                          onClick={() => closeTab(id)}
                          className="text-[var(--faint)] hover:text-[var(--ink)] cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>

              {compareOn && playgroundFiles.length >= 2 && (
                <div className="flex items-center gap-2 text-[length:var(--text-xs)]">
                  <span className="text-[var(--muted)]">对照基准：</span>
                  <Select
                    aria-label="选择对照文件"
                    size="xs"
                    value={compareFile?.id ?? ''}
                    onValueChange={setCompareId}
                    items={playgroundFiles
                      .filter((f) => f.id !== active?.id)
                      .map((f) => ({ value: f.id, label: f.name }))}
                  />
                </div>
              )}
            </div>

            <div className="min-h-0 flex-1">
              <ErrorBoundary compact title="编辑器加载失败">
                {active && compareOn && compareFile ? (
                  <CodeDiffViewer
                    original={compareFile.content}
                    modified={active.content}
                    language={active.lang}
                  />
                ) : active ? (
                  <CodeEditor
                    value={active.content}
                    language={active.lang}
                    diagnostics={diagnostics}
                    onChange={(val) => updatePlaygroundFile(active.id, val)}
                    onSaveShortcut={saveSnap}
                    onRunShortcut={() => void runPlayground()}
                  />
                ) : null}
              </ErrorBoundary>
            </div>

            {/* F3: Collapsible Playground Execution Drawer */}
            {drawerOpen && (
              <div className="flex h-52 shrink-0 flex-col border-t border-[var(--line)] bg-[var(--surface)]">
                <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] px-3 text-[length:var(--text-xs)]">
                  <div role="tablist" aria-label="演草运行抽屉" className="flex items-center gap-1">
                    {(
                      [
                        ['output', '输出'],
                        ['stdin', '标准输入'],
                        ['diagnostics', `诊断 (${diagnostics.length})`],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={drawerTab === key}
                        onClick={() => setDrawerTab(key)}
                        className={cn(
                          'rounded-[var(--radius-sm)] px-2 py-1 font-medium transition-colors duration-[var(--m-in)] cursor-pointer',
                          drawerTab === key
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
                    aria-label="收起运行抽屉"
                    onClick={() => setDrawerOpen(false)}
                    className="flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto p-3 text-[length:var(--text-xs)]">
                  {drawerTab === 'output' && (
                    <div className="space-y-2">
                      {runError && (
                        <div role="alert" className="rounded-[var(--radius-sm)] bg-[var(--bad-soft)] px-3 py-2 text-[var(--bad)]">
                          {runError}
                        </div>
                      )}
                      {!runResult && !runError ? (
                        <EmptyState title="尚未运行草稿" description="按 ⌘Enter 或点击右上角「运行」执行当前演草代码。" className="py-5" />
                      ) : runResult ? (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] bg-[var(--surface-2)] px-3 py-1.5 text-[var(--muted)]">
                            <span>{runResult.notice || (runResult.compileOk ? '运行完成' : '编译失败')}</span>
                            <span className="font-mono text-[length:var(--text-micro)] num">
                              {runResult.verified ? '真实编译' : '本地静态预检'}
                              {runResult.ms > 0 ? ` · ${runResult.ms} ms` : ''}
                            </span>
                          </div>
                          <div className="font-mono text-[length:var(--text-micro)] text-[var(--faint)]">
                            $ {runResult.compileCommand}
                          </div>
                          {runResult.stdout && (
                            <pre className="m-0 whitespace-pre-wrap rounded-[var(--radius-md)] bg-[var(--bg)] p-3 font-mono text-[length:var(--text-xs)] text-[var(--ink)]">
                              {runResult.stdout}
                            </pre>
                          )}
                          {runResult.stderr && (
                            <pre className="m-0 whitespace-pre-wrap rounded-[var(--radius-md)] bg-[var(--bad-soft)] p-3 font-mono text-[length:var(--text-xs)] text-[var(--bad)]">
                              {runResult.stderr}
                            </pre>
                          )}
                        </>
                      ) : null}
                    </div>
                  )}

                  {drawerTab === 'stdin' && (
                    <Textarea
                      rows={4}
                      aria-label="演草标准输入"
                      value={stdinText}
                      onChange={(e) => setStdinText(e.target.value)}
                      placeholder="填写运行时的标准输入（stdin）…"
                      className="bg-[var(--bg)] font-mono text-[length:var(--text-xs)]"
                    />
                  )}

                  {drawerTab === 'diagnostics' && (
                    <div className="space-y-1.5">
                      {diagnostics.length === 0 ? (
                        <EmptyState title="没有静态检查告警" className="py-5" />
                      ) : (
                        diagnostics.map((d, i) => (
                          <div
                            key={i}
                            className="flex items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--bg)] px-3 py-1.5"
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
                </div>
              </div>
            )}
          </section>

          {/* Optional Right Snapshots Panel */}
          {showSnapshots && (
            <aside
              aria-label="演草快照历史"
              className="flex max-h-56 w-full shrink-0 flex-col overflow-hidden rounded-[var(--radius-xl)] border border-[var(--line)] bg-[var(--surface)] lg:max-h-none lg:w-64"
            >
              <div className="flex h-10 shrink-0 items-center justify-between border-b border-[var(--line)] px-3 text-[length:var(--text-xs)] font-medium text-[var(--muted)]">
                <span>历史快照</span>
                <button
                  type="button"
                  aria-label="关闭快照面板"
                  onClick={() => setShowSnapshots(false)}
                  className="flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto p-3">
                {playgroundVersions.length === 0 ? (
                  <EmptyState title="暂无快照" description="按 ⌘S 或点击「保存快照」记录当前草稿。" className="py-8" />
                ) : (
                  <div className="space-y-2">
                    {playgroundVersions.map((ver) => (
                      <div key={ver.id} className="space-y-2 rounded-[var(--radius-md)] bg-[var(--bg)] p-3 text-[length:var(--text-xs)]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-mono font-medium text-[var(--ink)]">{ver.fileName}</span>
                          <span className="shrink-0 font-mono text-[length:var(--text-micro)] text-[var(--faint)] num">
                            {ver.savedAt}
                          </span>
                        </div>
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            size="xs"
                            variant="ghost"
                            onClick={() => setDiffSnapshot({ title: `${ver.fileName} (${ver.savedAt})`, code: ver.content })}
                          >
                            对比
                          </Button>
                          <Button size="xs" variant="outline" onClick={() => restorePlaygroundVersion(ver.id)}>
                            恢复
                          </Button>
                          <button
                            type="button"
                            aria-label={`删除快照 ${ver.fileName}`}
                            onClick={() => deletePlaygroundVersion(ver.id)}
                            className="flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] text-[var(--faint)] hover:bg-[var(--bad-soft)] hover:text-[var(--bad)] cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </aside>
          )}
        </div>

        <Dialog open={Boolean(diffSnapshot)} onOpenChange={(open) => !open && setDiffSnapshot(null)}>
          <DialogContent size="lg" className="h-[70vh]">
            <DialogHeader>
              <DialogTitle>快照对比：{diffSnapshot?.title}</DialogTitle>
              <DialogDescription>左侧为历史快照，右侧为当前演草文件。</DialogDescription>
            </DialogHeader>
            <div className="min-h-0 flex-1 border-t border-[var(--line)]">
              {diffSnapshot && active && (
                <CodeDiffViewer original={diffSnapshot.code} modified={active.content} language={active.lang} />
              )}
            </div>
          </DialogContent>
        </Dialog>

        <ConfirmDialog
          open={Boolean(pendingDeleteFile)}
          onOpenChange={(open) => !open && setPendingDeleteFile(null)}
          title="删除演草文件"
          description={`确定删除演草文件「${pendingDeleteFile?.name ?? ''}」？此操作无法撤销。`}
          onConfirm={() => {
            if (pendingDeleteFile) deletePlaygroundFile(pendingDeleteFile.id)
            setPendingDeleteFile(null)
          }}
        />
      </AppShell>
    </ModuleGuard>
  )
}
