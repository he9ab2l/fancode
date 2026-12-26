import { useMemo, useState } from 'react'
import { FileCode, Folder, GitCompare, History, Plus, Save, Trash2, X } from 'lucide-react'
import AppShell from '../components/AppShell'
import { CodeDiffViewer, CodeEditor } from '../components/CodeEditor'
import ErrorBoundary from '../components/ErrorBoundary'
import ModuleGuard from '../components/ModuleGuard'
import {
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
} from '../components/ui'
import { useStoreShallow } from '../lib/store'
import { cn } from '../lib/utils'
import type { WorkspaceFile } from '../types/domain'

const ROOT_FOLDER_VALUE = '__root__'

export default function PlaygroundApp() {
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

  const active = playgroundFiles.find((f) => f.id === activeId) ?? playgroundFiles[0]
  const compareFile = playgroundFiles.find((f) => f.id === compareId) ?? playgroundFiles.find((f) => f.id !== active?.id)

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

  const saveSnap = () => {
    if (!active) return
    savePlaygroundVersion(active.id)
    setSavedNotice('已保存快照')
    window.setTimeout(() => setSavedNotice(''), 1400)
  }

  return (
    <ModuleGuard moduleId="playground">
      <AppShell flush>
        {/* Borderless Top Action Bar (aligned with WorkspaceApp) */}
        <div className="flex h-11 shrink-0 items-center justify-between gap-2 bg-transparent px-3 lg:pl-0 lg:pr-2">
          <div className="flex items-center gap-2">
            <h1 className="text-[14.5px] font-semibold tracking-[-0.015em] text-[var(--ink)]">演草室</h1>
            <span className="hidden text-[12px] text-[var(--muted)] sm:inline">自由草稿区，独立于题库进度</span>
          </div>

          <div className="flex items-center gap-1.5">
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
              <span>新建文件</span>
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
              <span>{compareOn ? '退出对比' : '文件对比'}</span>
            </Button>
            <Button
              size="xs"
              variant={showSnapshots ? 'secondary' : 'ghost'}
              onClick={() => setShowSnapshots((v) => !v)}
            >
              <History className="h-3.5 w-3.5" />
              <span className="num">快照 ({playgroundVersions.length})</span>
            </Button>
            <Button size="xs" variant="primary" onClick={saveSnap}>
              <Save className="h-3.5 w-3.5" />
              <span>{savedNotice || '保存快照'}</span>
            </Button>
          </div>
        </div>

        {/* Floating Split Surface (no hardcoded min-h or double scrollbars) */}
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden px-2 pb-2 lg:flex-row lg:pl-0">
          {/* Left File Tree Card */}
          <aside
            aria-label="演草文件列表"
            className="flex max-h-56 w-full shrink-0 flex-col overflow-hidden rounded-[12px] border border-[var(--line)] bg-[var(--surface)] lg:max-h-none lg:w-[236px]"
          >
            <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--line)] px-3 text-[12px] font-medium text-[var(--muted)]">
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

            <div className="min-h-0 flex-1 overflow-y-auto p-2.5">
              {creating && (
                <div className="mb-3 space-y-1.5 rounded-[var(--radius-md)] bg-[var(--bg)] p-2">
                  <Input
                    autoFocus
                    aria-label={creating === 'file' ? '新文件名' : '新分组名'}
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitCreate()
                      if (e.key === 'Escape') setCreating(null)
                    }}
                    className="h-7 text-xs"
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

              <div className="space-y-3 text-[12.5px]">
                {groups.map(([folder, files]) => (
                  <div key={folder || 'root'} className="space-y-0.5">
                    <div className="flex items-center gap-1.5 px-1.5 py-0.5 text-[11.5px] font-medium text-[var(--faint)]">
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
                            className="h-6 text-xs"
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

          {/* Center Editor / Diff Card */}
          <section
            aria-label="演草编辑区"
            className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[12px] border border-[var(--line)] bg-[var(--surface)]"
          >
            <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] px-2.5">
              <div className="flex items-center gap-1 overflow-x-auto">
                {tabs.map((id) => {
                  const f = playgroundFiles.find((x) => x.id === id)
                  if (!f) return null
                  return (
                    <div
                      key={id}
                      className={cn(
                        'flex h-7 items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-[12px] transition-colors duration-[var(--m-in)]',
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
                <div className="flex items-center gap-2 text-[12px]">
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
                    onChange={(val) => updatePlaygroundFile(active.id, val)}
                    onSaveShortcut={saveSnap}
                  />
                ) : null}
              </ErrorBoundary>
            </div>
          </section>

          {/* Optional Right Snapshots Panel (makes playgroundVersions genuinely inspectable & restorable) */}
          {showSnapshots && (
            <aside
              aria-label="演草快照历史"
              className="flex max-h-56 w-full shrink-0 flex-col overflow-hidden rounded-[12px] border border-[var(--line)] bg-[var(--surface)] lg:max-h-none lg:w-[260px]"
            >
              <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--line)] px-3 text-[12px] font-medium text-[var(--muted)]">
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

              <div className="min-h-0 flex-1 overflow-y-auto p-2.5">
                {playgroundVersions.length === 0 ? (
                  <EmptyState title="暂无快照" description="按 ⌘S 或点击「保存快照」记录当前草稿。" className="py-8" />
                ) : (
                  <div className="space-y-1.5">
                    {playgroundVersions.map((ver) => (
                      <div key={ver.id} className="space-y-2 rounded-[var(--radius-md)] bg-[var(--bg)] p-2.5 text-[12px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-mono font-medium text-[var(--ink)]">{ver.fileName}</span>
                          <span className="shrink-0 font-mono text-[11px] text-[var(--faint)] num">{ver.savedAt}</span>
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
