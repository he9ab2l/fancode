import { useMemo, useState } from 'react'
import { Button, Select } from '../components/ui'
import AppShell from '../components/AppShell'
import Panel from '../components/Panel'
import { FileIcon, PlusIcon, SaveIcon, TrashIcon, CloseIcon } from '../components/Icons'
import { useStore } from '../lib/store'
import './playground.css'

type DiffRow = { type: 'same' | 'add' | 'del'; text: string; left?: number; right?: number }

function lineDiff(a: string, b: string): DiffRow[] {
  const left = a.split('\n').slice(0, 400)
  const right = b.split('\n').slice(0, 400)
  const dp = Array.from({ length: left.length + 1 }, () =>
    new Array<number>(right.length + 1).fill(0),
  )
  for (let i = left.length - 1; i >= 0; i -= 1) {
    for (let j = right.length - 1; j >= 0; j -= 1) {
      dp[i][j] = left[i] === right[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  const rows: DiffRow[] = []
  let i = 0
  let j = 0
  while (i < left.length && j < right.length) {
    if (left[i] === right[j]) {
      rows.push({ type: 'same', text: left[i], left: i + 1, right: j + 1 })
      i += 1
      j += 1
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rows.push({ type: 'del', text: left[i], left: i + 1 })
      i += 1
    } else {
      rows.push({ type: 'add', text: right[j], right: j + 1 })
      j += 1
    }
  }
  while (i < left.length) rows.push({ type: 'del', text: left[i], left: ++i })
  while (j < right.length) rows.push({ type: 'add', text: right[j], right: ++j })
  return rows
}

export default function PlaygroundApp() {
  const {
    playgroundFiles,
    playgroundFolders,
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
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [creating, setCreating] = useState<'file' | 'folder' | null>(null)
  const [draftName, setDraftName] = useState('')
  const [draftFolder, setDraftFolder] = useState('')
  const [savedAt, setSavedAt] = useState('')

  const active = playgroundFiles.find((f) => f.id === activeId) ?? playgroundFiles[0]
  const other = playgroundFiles.find((f) => f.id === compareId)

  const groups = useMemo(() => {
    const map = new Map<string, typeof playgroundFiles>()
    map.set(
      '',
      playgroundFiles.filter((f) => !f.folder),
    )
    playgroundFolders.forEach((folder) =>
      map.set(
        folder,
        playgroundFiles.filter((f) => f.folder === folder),
      ),
    )
    return Array.from(map.entries())
  }, [playgroundFiles, playgroundFolders])

  const openFile = (id: string) => {
    setActiveId(id)
    setTabs((t) => (t.includes(id) ? t : [...t, id]))
  }

  const closeTab = (id: string) => {
    const next = tabs.filter((t) => t !== id)
    setTabs(next)
    if (activeId === id && next.length) setActiveId(next[next.length - 1])
  }

  const startCreate = (kind: 'file' | 'folder') => {
    setCreating(kind)
    setDraftName(kind === 'file' ? 'note.cpp' : '新分组')
    setDraftFolder('')
  }

  const commitCreate = () => {
    if (!creating) return
    if (creating === 'file') {
      createPlaygroundFile(draftName, draftFolder)
    } else {
      createPlaygroundFolder(draftName)
    }
    setCreating(null)
  }

  const save = () => {
    if (!active) return
    savePlaygroundVersion(active.id)
    setSavedAt('已保存')
    window.setTimeout(() => setSavedAt(''), 1200)
  }

  return (
    <AppShell>
      <div className="pg">
        <div className="pg-head">
          <div className="pg-title">
            <FileIcon size={14} />
            <h1>演草室</h1>
          </div>
          <div className="pg-actions">
            <Button size="sm" icon={<PlusIcon size={13} />} onClick={() => startCreate('file')}>
              新建文件
            </Button>
            <Button
              size="sm"
              variant={compareOn ? 'filled' : 'glass'}
              disabled={playgroundFiles.length < 2}
              onClick={() => {
                setCompareOn((v) => !v)
                if (!compareId)
                  setCompareId(playgroundFiles.find((f) => f.id !== activeId)?.id ?? '')
              }}
            >
              对照
            </Button>
            <Button size="sm" icon={<SaveIcon size={13} />} onClick={save}>
              {savedAt || '保存版本'}
            </Button>
          </div>
        </div>

        <Panel className="pg-body">
          <aside className="pg-tree">
            <div className="pg-tree-head">
              文件
              <button
                type="button"
                className="pg-tree-add"
                aria-label="新建分组"
                title="新建分组"
                onClick={() => startCreate('folder')}
              >
                <PlusIcon size={12} />
              </button>
            </div>
            {creating && (
              <div className="pg-create">
                <input
                  autoFocus
                  value={draftName}
                  aria-label="名称"
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitCreate()
                    if (e.key === 'Escape') setCreating(null)
                  }}
                />
                {creating === 'file' && (
                  <Select
                    aria-label="分组"
                    size="sm"
                    value={draftFolder}
                    onValueChange={setDraftFolder}
                    items={[
                      { value: '', label: '根目录' },
                      ...playgroundFolders.map((f) => ({ value: f, label: f })),
                    ]}
                  />
                )}
                <button type="button" className="pg-mini" onClick={commitCreate}>
                  确定
                </button>
              </div>
            )}
            {groups.map(([folder, files]) => (
              <div className="pg-group" key={folder || 'root'}>
                <div className="pg-group-name">{folder || '根目录'}</div>
                {files.map((f) => (
                  <div
                    key={f.id}
                    className={`pg-file${f.id === activeId ? ' is-active' : ''}`}
                    onDoubleClick={() => {
                      setEditingId(f.id)
                      setEditName(f.name)
                    }}
                  >
                    <FileIcon size={12} />
                    {editingId === f.id ? (
                      <input
                        autoFocus
                        value={editName}
                        aria-label="重命名文件"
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
                      />
                    ) : (
                      <button type="button" className="pg-file-name" onClick={() => openFile(f.id)}>
                        {f.name}
                      </button>
                    )}
                    <button
                      type="button"
                      className="pg-file-del"
                      aria-label={`删除 ${f.name}`}
                      onClick={() => {
                        deletePlaygroundFile(f.id)
                        closeTab(f.id)
                      }}
                    >
                      <TrashIcon size={11} />
                    </button>
                  </div>
                ))}
              </div>
            ))}
          </aside>

          <div className="pg-main">
            <div className="pg-tabs" role="tablist">
              {tabs.map((id, idx) => {
                const f = playgroundFiles.find((x) => x.id === id)
                if (!f) return null
                return (
                  <div
                    key={id}
                    className={`pg-tab${id === activeId ? ' is-active' : ''}`}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', String(idx))}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      const from = Number(e.dataTransfer.getData('text/plain'))
                      if (Number.isNaN(from)) return
                      const next = [...tabs]
                      const [moved] = next.splice(from, 1)
                      next.splice(idx, 0, moved)
                      setTabs(next)
                    }}
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={id === activeId}
                      onClick={() => setActiveId(id)}
                    >
                      {f.name}
                    </button>
                    <button
                      type="button"
                      className="pg-tab-x"
                      aria-label={`关闭 ${f.name}`}
                      onClick={() => closeTab(id)}
                    >
                      <CloseIcon size={10} />
                    </button>
                  </div>
                )
              })}
              <span className="pg-save-state">{savedAt || '本地自动保存'}</span>
            </div>

            {compareOn && other ? (
              <div className="pg-compare">
                <div className="pg-compare-head">
                  <code>{active?.name}</code>
                  <span className="faint">→</span>
                  <Select
                    aria-label="对照文件"
                    size="sm"
                    value={compareId}
                    onValueChange={setCompareId}
                    items={playgroundFiles
                      .filter((f) => f.id !== activeId)
                      .map((f) => ({ value: f.id, label: f.name }))}
                  />
                </div>
                <div className="pg-diff">
                  {lineDiff(active?.content ?? '', other.content).map((row, i) => (
                    <div key={`${row.type}-${i}`} className={`pg-diff-row is-${row.type}`}>
                      <span className="num">{row.left ?? ''}</span>
                      <span className="num">{row.right ?? ''}</span>
                      <code>{row.text || ' '}</code>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <textarea
                className="pg-editor"
                value={active?.content ?? ''}
                onChange={(e) => active && updatePlaygroundFile(active.id, e.target.value)}
                spellCheck={false}
                aria-label={`${active?.name ?? '演草'} 内容`}
              />
            )}
          </div>
        </Panel>
      </div>
    </AppShell>
  )
}
