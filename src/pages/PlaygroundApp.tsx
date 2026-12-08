import { useMemo, useState } from 'react'
import { FileCode, FilePlus, Folder, FolderPlus, GitCompare, Save, Trash2, X } from 'lucide-react'
import AppShell from '../components/AppShell'
import { CodeDiffViewer, CodeEditor } from '../components/CodeEditor'
import ModuleGuard from '../components/ModuleGuard'
import PageHeader from '../components/PageHeader'
import { Button, Input, Select } from '../components/ui'
import { useStore } from '../lib/store'
import { cn } from '../lib/utils'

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
  } = useStore()

  const [activeId, setActiveId] = useState(playgroundFiles[0]?.id ?? '')
  const [tabs, setTabs] = useState<string[]>(playgroundFiles.slice(0, 2).map((f) => f.id))
  const [compareId, setCompareId] = useState('')
  const [compareOn, setCompareOn] = useState(false)
  const [creating, setCreating] = useState<'file' | 'folder' | null>(null)
  const [draftName, setDraftName] = useState('')
  const [draftFolder, setDraftFolder] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [savedNotice, setSavedNotice] = useState('')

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
      createPlaygroundFile(draftName, draftFolder)
    } else {
      createPlaygroundFolder(draftName)
    }
    setCreating(null)
    setDraftName('')
  }

  const saveSnap = () => {
    if (!active) return
    savePlaygroundVersion(active.id)
    setSavedNotice('已存快照')
    window.setTimeout(() => setSavedNotice(''), 1400)
  }

  return (
    <ModuleGuard moduleId="playground">
      <AppShell>
        <PageHeader
          title="演草室"
          actions={
            <>
              <Button
                size="sm"
                variant={compareOn ? 'secondary' : 'outline'}
                disabled={playgroundFiles.length < 2}
                onClick={() => {
                  setCompareOn((v) => !v)
                  if (!compareId) {
                    setCompareId(playgroundFiles.find((f) => f.id !== active?.id)?.id ?? '')
                  }
                }}
              >
                <GitCompare className="h-3.5 w-3.5" />
                <span>{compareOn ? '退出 Diff' : 'Diff'}</span>
              </Button>
              <Button size="sm" variant="primary" onClick={saveSnap}>
                <Save className="h-3.5 w-3.5" />
                <span>{savedNotice || `保存快照 (${playgroundVersions.length})`}</span>
              </Button>
            </>
          }
        />

        <div className="grid min-h-[560px] grid-cols-1 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-card)] lg:grid-cols-[230px_minmax(0,1fr)]">
          {/* Left File Tree — New File & New Folder live right next to the tree */}
          <aside className="border-b border-[var(--line)] p-3 lg:border-b-0 lg:border-r">
            <div className="mb-2.5 flex items-center justify-between text-[12px] font-medium text-[var(--muted)]">
              <span>文件</span>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  aria-label="新建文件"
                  title="新建文件"
                  onClick={() => {
                    setCreating('file')
                    setDraftName('draft.cpp')
                    setDraftFolder('')
                  }}
                  className="fc-press flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <FilePlus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="新建分组"
                  title="新建分组"
                  onClick={() => {
                    setCreating('folder')
                    setDraftName('新分组')
                  }}
                  className="fc-press flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {creating && (
              <div className="mb-3 space-y-1.5 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg)] p-2">
                <Input
                  autoFocus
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
                      { value: '', label: '根目录' },
                      ...playgroundFolders.map((f) => ({ value: f, label: f })),
                    ]}
                    className="w-full"
                  />
                )}
                <div className="flex justify-end gap-1">
                  <Button size="xs" variant="ghost" onClick={() => setCreating(null)}>取消</Button>
                  <Button size="xs" variant="primary" onClick={commitCreate}>确定</Button>
                </div>
              </div>
            )}

            <div className="space-y-3 text-[12.5px]">
              {groups.map(([folder, files]) => (
                <div key={folder || 'root'} className="space-y-1">
                  <div className="flex items-center gap-1.5 px-1 text-[11.5px] font-medium text-[var(--faint)]">
                    <Folder className="h-3 w-3" />
                    <span>{folder || '根目录'}</span>
                  </div>
                  {files.map((f) => (
                    <div
                      key={f.id}
                      className={cn(
                        'group flex items-center justify-between rounded-[var(--radius-sm)] px-2 py-1',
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
                              onClick={() => deletePlaygroundFile(f.id)}
                              className="opacity-0 group-hover:opacity-100 text-[var(--faint)] hover:text-[var(--bad)] cursor-pointer"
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
          </aside>

          {/* Right Editor / Diff */}
          <div className="flex min-w-0 flex-col">
            <div className="flex h-9 items-center justify-between border-b border-[var(--line)] px-2.5">
              <div className="flex items-center gap-1 overflow-x-auto">
                {tabs.map((id) => {
                  const f = playgroundFiles.find((x) => x.id === id)
                  if (!f) return null
                  return (
                    <div
                      key={id}
                      className={cn(
                        'flex h-7 items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-[12px]',
                        id === active?.id ? 'bg-[var(--surface-2)] font-medium text-[var(--ink)]' : 'text-[var(--muted)]',
                      )}
                    >
                      <button type="button" onClick={() => setActiveId(id)} className="cursor-pointer">
                        {f.name}
                      </button>
                      {tabs.length > 1 && (
                        <button type="button" aria-label={`关闭 ${f.name}`} onClick={() => closeTab(id)} className="cursor-pointer">
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>

              {compareOn && playgroundFiles.length >= 2 && (
                <div className="flex items-center gap-2 text-[12px]">
                  <span className="text-[var(--muted)]">基准对照:</span>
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

            <div className="min-h-[520px] flex-1">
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
            </div>
          </div>
        </div>
      </AppShell>
    </ModuleGuard>
  )
}
