import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button, Menu, Select, SegmentedControl, Switch } from '../components/ui'
import AppShell from '../components/AppShell'
import Panel from '../components/Panel'
import CodeBlock from '../components/CodeBlock'
import ThinkingCanvas from '../components/ThinkingCanvas'
import DebugPane from '../components/DebugPane'
import AiAssistPane from '../components/AiAssistPane'
import { codeTemplates } from '../lib/data'
import { useStore } from '../lib/store'
import {
  BugIcon,
  CanvasIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CloseIcon,
  CopyIcon,
  FileIcon,
  FolderIcon,
  MoreIcon,
  PanelLeftIcon,
  PlayIcon,
  PlusIcon,
  SaveIcon,
  SearchIcon,
  SparkleIcon,
} from '../components/Icons'
import './workspace.css'

const autocompleteSnippets = [
  { trigger: 'vec', label: 'vector<int> nums;', desc: 'STL 动态数组' },
  { trigger: 'umap', label: 'unordered_map<int, int> seen;', desc: '哈希表映射' },
  { trigger: 'fori', label: 'for (int i = 0; i < (int)nums.size(); ++i) {\n  \n}', desc: '下标循环' },
  { trigger: 'fastio', label: 'ios::sync_with_stdio(false);\ncin.tie(nullptr);', desc: '关闭同步流' },
  { trigger: 'sort', label: 'sort(nums.begin(), nums.end());', desc: '升序排序' },
]

export default function WorkspaceApp() {
  const { id: routeId } = useParams()
  const navigate = useNavigate()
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
    runActiveProblem,
    addTestCase,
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
    prefs,
  } = useStore()

  const [railOpen, setRailOpen] = useState(true)
  const [railTab, setRailTab] = useState('files')
  const [treeQuery, setTreeQuery] = useState('')
  const [collapsedFolders, setCollapsedFolders] = useState<string[]>([])
  const [openFileIds, setOpenFileIds] = useState<string[]>([])
  const [editingCode, setEditingCode] = useState(false)
  const [selectedLine, setSelectedLine] = useState(7)
  const [acVisible, setAcVisible] = useState(false)
  const [newFileName, setNewFileName] = useState('')
  const [addingFile, setAddingFile] = useState(false)
  const [renamingFileId, setRenamingFileId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')
  const [snapNote, setSnapNote] = useState('')

  const [dockTab, setDockTab] = useState<'cases' | 'output' | 'problems' | 'stdin' | 'config'>('cases')
  const [outputStream, setOutputStream] = useState<'stdout' | 'stderr'>('stdout')
  const [dockOpen, setDockOpen] = useState(true)
  const [dockHeight, setDockHeight] = useState(184)
  const dockDrag = useRef<{ y: number; height: number } | null>(null)
  const [frameIndex, setFrameIndex] = useState(0)
  const [running, setRunning] = useState(false)
  const [mobilePane, setMobilePane] = useState<'code' | 'canvas' | 'debug' | 'ai' | 'problem'>('code')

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
    setFrameIndex(Math.min(activeProblem.debugFrames.length - 1, 2))
    setEditingCode(false)
  }, [activeProblem.id])

  useEffect(() => {
    setOpenFileIds((prev) => {
      const valid = prev.filter((id) => activeProblem.files.some((f) => f.id === id))
      if (!valid.includes(activeFile.id)) valid.push(activeFile.id)
      return valid
    })
  }, [activeProblem.files, activeFile.id])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey
      if (meta && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        setRailOpen((v) => !v)
      }
      if (meta && e.key.toLowerCase() === 's') {
        e.preventDefault()
        saveVersionSnapshot(activeProblem.id, activeFile.id, '快捷键保存')
      }
      if (meta && e.key === 'Enter') {
        e.preventDefault()
        setRunning(true)
        setDockOpen(true)
        setDockTab('output')
        window.setTimeout(() => {
          runActiveProblem()
          setRunning(false)
        }, 280)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeProblem.id, activeFile.id, saveVersionSnapshot, runActiveProblem])

  const runCode = (caseId?: string) => {
    setRunning(true)
    setDockOpen(true)
    setDockTab('output')
    window.setTimeout(() => {
      runActiveProblem(caseId)
      setRunning(false)
    }, 280)
  }

  const formatCode = () => {
    const lines = activeFile.content.split('\n')
    let indent = 0
    const formatted = lines.map((raw) => {
      const trimmed = raw.trim()
      if (!trimmed) return ''
      if (trimmed.startsWith('}')) indent = Math.max(0, indent - 1)
      const line = `${'  '.repeat(indent)}${trimmed}`
      if (trimmed.endsWith('{')) indent += 1
      return line
    })
    updateFileContent(activeProblem.id, activeFile.id, formatted.join('\n'))
  }

  const exportFile = () => {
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
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      updateFileContent(activeProblem.id, activeFile.id, String(reader.result))
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const insertSnippet = (snippet: string) => {
    const next = `${activeFile.content.trimEnd()}\n\n${snippet}\n`
    updateFileContent(activeProblem.id, activeFile.id, next)
    setAcVisible(false)
  }

  const lines = activeFile.content.split('\n')
  const activeDebugLine = showDebug ? activeProblem.debugFrames[frameIndex]?.line : undefined
  const passedCount = activeProblem.cases.filter((c) => c.status === 'pass').length
  const hasCompanion = showCanvas || showDebug || showAi

  const diagnostics = useMemo(() => {
    const out: { line: number; level: 'error' | 'warn'; text: string }[] = []
    lines.forEach((ln, idx) => {
      if (ln.includes('SYNTAX_ERROR')) {
        out.push({ line: idx + 1, level: 'error', text: '存在语法错误标记 SYNTAX_ERROR' })
      }
      if (ln.includes('.size()') && !ln.includes('(int)')) {
        out.push({ line: idx + 1, level: 'warn', text: '无符号 size_t 与 int 比较建议显式强转' })
      }
    })
    return out
  }, [lines])

  const filteredFiles = useMemo(() => {
    const q = treeQuery.trim().toLowerCase()
    return activeProblem.files.filter((f) => !q || f.name.toLowerCase().includes(q))
  }, [activeProblem.files, treeQuery])

  useEffect(() => {
    if (!routeId) {
      navigate('/workspace', { replace: true })
      return
    }
    if (activeProblem.id === routeId) return
    const match = problems.find((p) => p.id === routeId)
    if (match) selectProblem(match.id)
    else navigate('/workspace', { replace: true })
  }, [routeId, activeProblem.id, problems, selectProblem, navigate])

  const openTabs = activeProblem.files.filter((f) => openFileIds.includes(f.id))

  const closeTab = (id: string) => {
    if (openTabs.length <= 1) return
    const next = openFileIds.filter((x) => x !== id)
    setOpenFileIds(next)
    if (activeFile.id === id && next.length) {
      setActiveFileId(next[next.length - 1])
    }
  }

  const saveNewCase = () => {
    if (!caseInput.trim() && !caseExpect.trim()) return
    addTestCase(activeProblem.id, `用例 ${activeProblem.cases.length + 1}`, caseInput, caseExpect)
    setCaseInput('')
    setCaseExpect('')
    setAddingCase(false)
  }

  const toggleCompanionPane = (pane: 'canvas' | 'debug' | 'ai') => {
    const active = pane === 'canvas' ? showCanvas : pane === 'debug' ? showDebug : showAi
    const next = !active
    setShowCanvas(pane === 'canvas' && next)
    setShowDebug(pane === 'debug' && next)
    setShowAi(pane === 'ai' && next)
  }

  return (
    <AppShell flush>
      <div className="ws-topbar">
        <div className="ws-top-left">
          <Link className="ui-icon-btn ws-back" to="/workspace" aria-label="返回工作空间列表" title="返回工作空间列表">
            <ChevronRightIcon size={14} className="flip-x" />
          </Link>
          <Button
            size="sm"
            className="ws-icon-toggle"
            icon={<PanelLeftIcon size={14} />}
            tint={railOpen ? 'var(--accent)' : undefined}
            aria-pressed={railOpen}
            aria-label={railOpen ? '收起文件栏' : '展开文件栏'}
            onClick={() => setRailOpen((v) => !v)}
          />
          <Select
            aria-label="切换题目"
            className="ws-prob-select"
            size="sm"
            value={activeProblem.id}
            onValueChange={(next) => navigate(`/workspace/${next}`)}
            items={problems.map((p) => ({ value: p.id, label: `#${p.id} ${p.title}` }))}
          />
          <span className="ws-top-meta num">
            {passedCount}/{activeProblem.cases.length} 用例 · {activeProblem.standard}
          </span>
        </div>
        <div className="ws-top-actions">
          <div className="ws-pane-switch" role="group" aria-label="右侧面板">
            <button
              type="button"
              className={`ws-pane-btn${showCanvas ? ' is-active' : ''}`}
              aria-pressed={showCanvas}
              onClick={() => toggleCompanionPane('canvas')}
            >
              <CanvasIcon size={13} />
              <span>画板</span>
            </button>
            <button
              type="button"
              className={`ws-pane-btn${showDebug ? ' is-active' : ''}`}
              aria-pressed={showDebug}
              onClick={() => toggleCompanionPane('debug')}
            >
              <BugIcon size={13} />
              <span>追踪</span>
            </button>
            <button
              type="button"
              className={`ws-pane-btn${showAi ? ' is-active' : ''}`}
              aria-pressed={showAi}
              onClick={() => toggleCompanionPane('ai')}
            >
              <SparkleIcon size={13} />
              <span>AI</span>
            </button>
          </div>
          <Button size="sm" variant="filled" icon={<PlayIcon size={13} />} loading={running} onClick={() => runCode()}>
            运行
          </Button>
        </div>
      </div>
      <input ref={importCodeRef} type="file" accept=".cpp,.c,.h,.hpp,.txt,.md" aria-label="导入本地代码文件" className="sr-only" onChange={handleImportCode} />

      <div className="ws-mobile-switch">
        <SegmentedControl
          aria-label="工作台视图"
          size="sm"
          value={mobilePane}
          onValueChange={(v) => setMobilePane(v as typeof mobilePane)}
          items={[
            { value: 'code', label: '代码' },
            { value: 'canvas', label: '画板' },
            { value: 'debug', label: '调试' },
            { value: 'ai', label: 'AI' },
            { value: 'problem', label: '题面' },
          ]}
        />
      </div>

      <div
        className={`ws-grid${railOpen ? ' has-rail' : ''}${hasCompanion ? ' has-companion' : ''}`}
        style={{ '--editor-size': `${prefs.editorFontSize}px` } as React.CSSProperties}
      >
        {/* ----------------------------------------- Left Explorer & Problem Rail */}
        <Panel
          className={`ws-rail${railOpen ? ' is-open' : ''}${mobilePane === 'problem' ? ' is-mobile-show' : ''}`}
          role="region"
          aria-label="工作区与题面"
        >
          <div className="ws-rail-tabs" role="tablist" aria-label="工作区侧栏切换">
            {([
              ['files', '文件'],
              ['problem', '题面'],
              ['history', '版本'],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={railTab === value}
                className={`ws-rail-tab${railTab === value ? ' is-active' : ''}`}
                onClick={() => setRailTab(value)}
              >
                {label}
              </button>
            ))}
          </div>

          {railTab === 'files' && (
            <div className="ws-rail-body">
              <div className="ws-tree-actions">
                <label className="ws-tree-search">
                  <SearchIcon size={12} />
                  <input
                    value={treeQuery}
                    onChange={(e) => setTreeQuery(e.target.value)}
                    placeholder="筛选文件"
                    aria-label="筛选工作区文件"
                  />
                </label>
                <Menu
                  aria-label="文件与文件夹操作"
                  icon={<PlusIcon size={13} />}
                  items={[
                    { label: '新建文件', onSelect: () => setAddingFile(true) },
                    { label: '新建文件夹', onSelect: () => createFolder(activeProblem.id, `dir_${activeProblem.folders.length + 1}`) },
                    'separator',
                    { label: '导入本地代码', onSelect: () => importCodeRef.current?.click() },
                  ]}
                />
              </div>

              {addingFile && (
                <div className="ws-newfile">
                  <input
                    value={newFileName}
                    onChange={(e) => setNewFileName(e.target.value)}
                    placeholder="文件名，例如 helper.cpp"
                    aria-label="新文件名"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        createFile(activeProblem.id, newFileName, activeProblem.folders[0] ?? 'src')
                        setNewFileName('')
                        setAddingFile(false)
                      }
                      if (e.key === 'Escape') setAddingFile(false)
                    }}
                    autoFocus
                  />
                  <Button
                    size="sm"
                    variant="filled"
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

              <div className="ws-tree">
                {activeProblem.folders.map((folder) => {
                  const isCollapsed = collapsedFolders.includes(folder)
                  const filesInFolder = filteredFiles.filter((f) => f.folder === folder)
                  return (
                    <div className="ws-folder-group" key={folder}>
                      <button
                        type="button"
                        className="ws-folder-row"
                        onClick={() =>
                          setCollapsedFolders((prev) =>
                            prev.includes(folder) ? prev.filter((x) => x !== folder) : [...prev, folder],
                          )
                        }
                      >
                        {isCollapsed ? <ChevronRightIcon size={12} /> : <ChevronDownIcon size={12} />}
                        <FolderIcon size={13} />
                        <span>{folder}</span>
                        <em className="num muted">{filesInFolder.length}</em>
                      </button>

                      {!isCollapsed &&
                        filesInFolder.map((file) => (
                          <div className={`ws-file-row${file.id === activeFile.id ? ' is-open' : ''}`} key={file.id}>
                            {renamingFileId === file.id ? (
                              <input
                                className="ws-rename-inp"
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
                              />
                            ) : (
                              <>
                                <button
                                  type="button"
                                  className="ws-file-btn"
                                  onClick={() => {
                                    setActiveFileId(file.id)
                                    if (!openFileIds.includes(file.id)) setOpenFileIds((p) => [...p, file.id])
                                    setEditingCode(false)
                                  }}
                                >
                                  <FileIcon size={12} />
                                  <span className="truncate">{file.name}</span>
                                </button>
                                <Menu
                                  aria-label={`${file.name} 操作`}
                                  icon={<MoreIcon size={12} />}
                                  items={[
                                    {
                                      label: '重命名',
                                      onSelect: () => {
                                        setRenamingFileId(file.id)
                                        setRenameDraft(file.name)
                                      },
                                    },
                                    {
                                      label: '删除文件',
                                      destructive: true,
                                      disabled: activeProblem.files.length <= 1,
                                      onSelect: () => deleteFile(activeProblem.id, file.id),
                                    },
                                  ]}
                                />
                              </>
                            )}
                          </div>
                        ))}
                    </div>
                  )
                })}
              </div>

              <div className="ws-tpl-sec">
                <div className="ws-sec-label">代码模板与片段</div>
                <div className="ws-tpl-list">
                  {codeTemplates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      className="ws-tpl-btn"
                      onClick={() => insertSnippet(tpl.snippet)}
                    >
                      <span>{tpl.name}</span>
                      <PlusIcon size={11} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {railTab === 'problem' && (
            <div className="ws-rail-body">
              <div className="ws-prob-head">
                <span className="chip chip-outline mono">#{activeProblem.id}</span>
                <b>{activeProblem.title}</b>
                <span className="chip">{activeProblem.difficulty}</span>
              </div>

              <section className="ws-sec">
                <h3>题目描述</h3>
                <p>{activeProblem.statement}</p>
                <p className="muted">{activeProblem.constraintNote}</p>
              </section>

              <section className="ws-sec">
                <h3>输入输出说明</h3>
                <p>{activeProblem.ioSpec}</p>
              </section>

              <section className="ws-sec">
                <h3>示例</h3>
                {activeProblem.samples.map((s, idx) => (
                  <div className="ws-sample" key={idx}>
                    <div>
                      <span>输入</span>
                      <code>{s.input}</code>
                    </div>
                    <div>
                      <span>输出</span>
                      <code>{s.output}</code>
                    </div>
                  </div>
                ))}
              </section>

              <section className="ws-sec">
                <h3>解题思路与复杂度</h3>
                <textarea
                  className="ws-idea-area"
                  rows={3}
                  aria-label="思路记录"
                  placeholder="写下解题思路与边界…"
                  value={activeProblem.ideaNote}
                  onChange={(e) => updateProblem(activeProblem.id, { ideaNote: e.target.value })}
                />
                <div className="ws-comp-inputs">
                  <input
                    aria-label="时间复杂度"
                    value={activeProblem.timeComplexity}
                    onChange={(e) => updateProblem(activeProblem.id, { timeComplexity: e.target.value })}
                    placeholder="时间 O(n)"
                  />
                  <input
                    aria-label="空间复杂度"
                    value={activeProblem.spaceComplexity}
                    onChange={(e) => updateProblem(activeProblem.id, { spaceComplexity: e.target.value })}
                    placeholder="空间 O(n)"
                  />
                </div>
              </section>

              <section className="ws-sec">
                <h3>限制</h3>
                <ul className="ws-ranges">
                  {activeProblem.ranges.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </section>
            </div>
          )}

          {railTab === 'history' && (
            <div className="ws-rail-body">
              <div className="ws-sec">
                <h3>保存代码快照</h3>
                <div className="ws-snap-form">
                  <input
                    value={snapNote}
                    onChange={(e) => setSnapNote(e.target.value)}
                    placeholder="版本备注（可选）"
                    aria-label="快照备注"
                  />
                  <Button
                    size="sm"
                    variant="filled"
                    onClick={() => {
                      saveVersionSnapshot(activeProblem.id, activeFile.id, snapNote)
                      setSnapNote('')
                    }}
                  >
                    保存
                  </Button>
                </div>
              </div>

              <div className="ws-sec">
                <h3>历史版本 ({activeProblem.versions.length})</h3>
                <div className="ws-ver-list">
                  {activeProblem.versions.map((ver) => (
                    <div className="ws-ver-row" key={ver.id}>
                      <div>
                        <b className="mono">{ver.fileName}</b>
                        <span className="muted">{ver.note} · {ver.savedAt}</span>
                      </div>
                      <Button size="sm" onClick={() => restoreVersion(activeProblem.id, ver.id)}>
                        恢复
                      </Button>
                    </div>
                  ))}
                  {activeProblem.versions.length === 0 && <p className="faint">暂无历史版本快照。</p>}
                </div>
              </div>

              <div className="ws-sec">
                <h3>运行历史 ({activeProblem.runHistory.length})</h3>
                <div className="ws-ver-list">
                  {activeProblem.runHistory.map((rh) => (
                    <div className="ws-ver-row" key={rh.id}>
                      <div>
                        <b className={rh.status === 'pass' ? 'ok' : 'bad'}>
                          {rh.passed}/{rh.total} 通过
                        </b>
                        <span className="muted num">
                          {rh.at} · {rh.ms} ms · {rh.mem}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </Panel>

        {/* -------------------------------------------- Main Code Editor Pane */}
        <Panel
          className={`ws-editor${mobilePane === 'code' ? ' is-mobile-show' : ''}`}
          role="region"
          aria-label="代码编辑器"
        >
          <div className="ws-editor-head">
            <div className="ws-tabs" role="tablist" aria-label="打开的文件">
              {openTabs.map((file) => (
                <div key={file.id} className={`ws-tab-wrap${file.id === activeFile.id ? ' is-active' : ''}`}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={file.id === activeFile.id}
                    className="ws-tab"
                    onClick={() => {
                      setActiveFileId(file.id)
                      setEditingCode(false)
                    }}
                  >
                    <FileIcon size={12} />
                    <span>{file.name}</span>
                  </button>
                  {openTabs.length > 1 && (
                    <button
                      type="button"
                      className="ws-tab-close"
                      aria-label={`关闭 ${file.name}`}
                      onClick={() => closeTab(file.id)}
                    >
                      <CloseIcon size={10} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="ws-editor-meta">
              <span className={`ws-save${saving ? ' is-saving' : ''}`}>{saving ? '保存中…' : '已保存'}</span>
              <button type="button" className="ws-tool-txt" onClick={formatCode}>
                格式化
              </button>
              <button
                type="button"
                className="ws-tool-txt"
                aria-label="手动保存快照"
                onClick={() => saveVersionSnapshot(activeProblem.id, activeFile.id, '手动保存')}
              >
                <SaveIcon size={12} />
              </button>
              <button
                type="button"
                className={`ws-edit-toggle${editingCode ? ' is-active' : ''}`}
                onClick={() => setEditingCode((v) => !v)}
              >
                {editingCode ? '完成' : '编辑'}
              </button>
              <Menu
                aria-label="代码操作"
                items={[
                  { label: '打开代码补全列表', onSelect: () => { setEditingCode(true); setAcVisible((v) => !v) } },
                  { label: '导入本地文件', onSelect: () => importCodeRef.current?.click() },
                  { label: `导出 ${activeFile.name}`, onSelect: exportFile },
                  { label: '复制全部代码', onSelect: () => navigator.clipboard?.writeText(activeFile.content) },
                ]}
              />
            </div>
          </div>

          <div
            className="ws-code-area"
            onDoubleClick={() => {
              if (!editingCode) setEditingCode(true)
            }}
          >
            {editingCode ? (
              <div className="ws-edit-wrap">
                <textarea
                  className="ws-textarea"
                  aria-label={`编辑 ${activeFile.name}`}
                  value={activeFile.content}
                  onChange={(e) => {
                    updateFileContent(activeProblem.id, activeFile.id, e.target.value)
                    const val = e.target.value.slice(0, e.target.selectionStart)
                    const lastWord = val.split(/\s+/).pop() ?? ''
                    setAcVisible(lastWord.length >= 2 && autocompleteSnippets.some((a) => a.trigger.startsWith(lastWord)))
                  }}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.code === 'Space') {
                      e.preventDefault()
                      setAcVisible((v) => !v)
                    }
                  }}
                  spellCheck={false}
                  autoFocus
                />
                {acVisible && (
                  <Panel className="ws-ac" role="listbox" aria-label="代码自动补全">
                    <div className="ws-ac-head">
                      <span>自动补全</span>
                      <button type="button" onClick={() => setAcVisible(false)}>关闭</button>
                    </div>
                    {autocompleteSnippets.map((item) => (
                      <button
                        key={item.trigger}
                        type="button"
                        className="ws-ac-item"
                        onClick={() => insertSnippet(item.label)}
                      >
                        <code className="mono">{item.trigger}</code>
                        <span className="muted">{item.desc}</span>
                      </button>
                    ))}
                  </Panel>
                )}
              </div>
            ) : (
              <CodeBlock
                lines={lines}
                active={activeDebugLine ?? selectedLine}
                breakpoints={activeProblem.breakpoints.map((b) => b.line)}
                disabledBreakpoints={activeProblem.breakpoints.filter((b) => !b.enabled).map((b) => b.line)}
                diagnosticLines={diagnostics.map((d) => d.line)}
                onToggleBreakpoint={(line) => toggleBreakpoint(activeProblem.id, line)}
                onSelectLine={(line) => setSelectedLine(line)}
                foldable
              />
            )}
          </div>

          <div className="ws-status-line">
            <span className="num">Ln {selectedLine} · {lines.length} 行</span>
            <span>断点 {activeProblem.breakpoints.length}</span>
            <span className={diagnostics.length ? 'warn' : 'ok'}>
              {diagnostics.length ? `${diagnostics.length} 个检查项` : '0 问题'}
            </span>
            {activeDebugLine && <span className="ws-debug-pos num">执行行 L{activeDebugLine}</span>}
            <span className="ws-status-grow" />
            <span className="dot-status ok">
              {passedCount}/{activeProblem.cases.length} 用例通过
            </span>
          </div>

          <div className={`ws-dock${dockOpen ? ' is-open' : ''}`} style={dockOpen ? { height: dockHeight } : undefined}>
            {dockOpen && (
              <div
                className="ws-dock-resize"
                role="separator"
                aria-label="调整底部面板高度"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId)
                  dockDrag.current = { y: e.clientY, height: dockHeight }
                }}
                onPointerMove={(e) => {
                  if (!dockDrag.current) return
                  const next = dockDrag.current.height + (dockDrag.current.y - e.clientY)
                  setDockHeight(Math.max(120, Math.min(460, next)))
                }}
                onPointerUp={() => {
                  dockDrag.current = null
                }}
                onDoubleClick={() => setDockHeight(184)}
              />
            )}
            <div className="ws-dock-head">
              <div className="ws-dock-tabs" role="tablist" aria-label="运行与终端">
                {[
                  { id: 'cases', label: `用例 (${passedCount}/${activeProblem.cases.length})` },
                  { id: 'output', label: '输出' },
                  { id: 'problems', label: `问题 (${diagnostics.length})` },
                  { id: 'stdin', label: '标准输入' },
                  { id: 'config', label: '编译配置' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={dockTab === t.id}
                    className={dockTab === t.id ? 'is-active' : ''}
                    onClick={() => {
                      setDockTab(t.id as typeof dockTab)
                      setDockOpen(true)
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="ws-dock-toggle"
                aria-label={dockOpen ? '收起底部面板' : '展开底部面板'}
                onClick={() => setDockOpen((v) => !v)}
              >
                <ChevronDownIcon size={14} className={dockOpen ? '' : 'is-rot'} />
              </button>
            </div>

            {dockOpen && (
              <div className="ws-dock-body">
                {dockTab === 'cases' && (
                  <div className="ws-cases">
                    {activeProblem.cases.map((c) => (
                      <div className="ws-case-row" key={c.id}>
                        <span className={`ws-case-dot ${c.status}`} aria-hidden="true">
                          {c.status === 'pass' ? <CheckIcon size={11} /> : null}
                        </span>
                        <span className="mono ws-case-id">{c.id}</span>
                        <span className="ws-case-io truncate">
                          输入 {c.input} · 期望 {c.expect} · 实际 {c.actual}
                        </span>
                        <span className="num faint ws-case-ms">{c.ms ? `${c.ms}ms` : '—'}</span>
                        <span className="num faint ws-case-mem">{c.mem}</span>
                        <button type="button" className="ws-case-run" onClick={() => runCode(c.id)}>
                          单测
                        </button>
                      </div>
                    ))}
                    {addingCase ? (
                      <div className="ws-case-add">
                        <input value={caseInput} onChange={(e) => setCaseInput(e.target.value)} placeholder="输入" aria-label="新用例输入" />
                        <input value={caseExpect} onChange={(e) => setCaseExpect(e.target.value)} placeholder="期望输出" aria-label="新用例期望输出" />
                        <Button size="sm" variant="filled" onClick={saveNewCase}>确定</Button>
                        <Button size="sm" onClick={() => setAddingCase(false)}>取消</Button>
                      </div>
                    ) : (
                      <div className="ws-case-foot">
                        <button type="button" className="ws-add-case" onClick={() => setAddingCase(true)}>
                          <PlusIcon size={12} /> 新建用例
                        </button>
                        <button type="button" className="ws-add-case" onClick={() => runCode()}>
                          <PlayIcon size={11} /> 批量运行全部
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {dockTab === 'output' && (
                  <div className="ws-out-wrap">
                    <div className="ws-out-bar">
                      <SegmentedControl
                        aria-label="输出流切换"
                        size="sm"
                        value={outputStream}
                        onValueChange={(v) => setOutputStream(v as 'stdout' | 'stderr')}
                        items={[
                          { value: 'stdout', label: '标准输出' },
                          { value: 'stderr', label: '错误输出' },
                        ]}
                      />
                      <button
                        type="button"
                        className="ws-tool-txt"
                        onClick={() => navigator.clipboard?.writeText((lastRun?.logs ?? []).map((l) => l.text).join('\n'))}
                      >
                        <CopyIcon size={11} /> 复制
                      </button>
                    </div>
                    {outputStream === 'stdout' ? (
                      <div className="ws-output">
                        {lastRun && lastRun.problemId === activeProblem.id ? (
                          lastRun.logs.map((l, idx) => (
                            <div className={`ws-log-line t-${l.tone}`} key={idx}>
                              <span className="ws-log-tag">{l.tag}</span>
                              <code>{l.text}</code>
                            </div>
                          ))
                        ) : (
                          <div className="ws-output-empty">点击「运行」查看编译与输出日志。</div>
                        )}
                      </div>
                    ) : (
                      <div className="ws-output">
                        {lastRun && lastRun.logs.some((l) => l.tone === 'err') ? (
                          lastRun.logs
                            .filter((l) => l.tone === 'err')
                            .map((l, idx) => (
                              <div className="ws-log-line t-err" key={idx}>
                                <span className="ws-log-tag">{l.tag}</span>
                                <code>{l.text}</code>
                              </div>
                            ))
                        ) : (
                          <div className="ws-output-empty">标准错误输出为空（0 错误）。</div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {dockTab === 'problems' && (
                  <div className="ws-diag-list">
                    {diagnostics.map((d, i) => (
                      <div className="ws-diag-row" key={i}>
                        <span className={`chip ${d.level === 'error' ? 'chip-bad' : 'chip-warn'}`}>L{d.line}</span>
                        <span>{d.text}</span>
                        <button
                          type="button"
                          className="ws-diag-ai"
                          onClick={() => {
                            setSelectedLine(d.line)
                            setShowAi(true)
                          }}
                        >
                          AI 解释
                        </button>
                      </div>
                    ))}
                    {diagnostics.length === 0 && (
                      <div className="ws-output-empty">clang-tidy 与 {activeProblem.flags} 检查通过，无语法或类型警告。</div>
                    )}
                  </div>
                )}

                {dockTab === 'stdin' && (
                  <div className="ws-stdin-wrap">
                    <textarea
                      className="ws-stdin"
                      aria-label="标准输入"
                      value={activeProblem.stdin}
                      onChange={(e) => updateStdin(activeProblem.id, e.target.value)}
                      rows={3}
                      spellCheck={false}
                    />
                    <div className="ws-stdin-foot">
                      <label className="ws-sw-lbl">
                        <Switch
                          aria-label="运行时读取标准输入"
                          checked={activeProblem.readStdin}
                          onCheckedChange={(v) => updateCompilerConfig(activeProblem.id, { readStdin: v })}
                        />
                        <span>读取 stdin</span>
                      </label>
                      <label className="ws-sw-lbl">
                        <Switch
                          aria-label="超时后终止进程"
                          checked={activeProblem.killOnTimeout}
                          onCheckedChange={(v) => updateCompilerConfig(activeProblem.id, { killOnTimeout: v })}
                        />
                        <span>超时终止</span>
                      </label>
                      <Button
                        size="sm"
                        onClick={() => addTestCase(activeProblem.id, '标准输入用例', activeProblem.stdin, '—')}
                      >
                        存为用例
                      </Button>
                    </div>
                  </div>
                )}

                {dockTab === 'config' && (
                  <div className="ws-config-grid">
                    <label>
                      <span className="muted">语言标准</span>
                      <Select
                        aria-label="语言标准"
                        size="sm"
                        value={activeProblem.standard}
                        onValueChange={(v) => updateCompilerConfig(activeProblem.id, { standard: v })}
                        items={[
                          { value: 'C++17', label: 'C++17' },
                          { value: 'C++20', label: 'C++20' },
                          { value: 'C++23', label: 'C++23' },
                          { value: 'C11', label: 'C11' },
                        ]}
                      />
                    </label>
                    <label>
                      <span className="muted">编译器</span>
                      <Select
                        aria-label="编译器"
                        size="sm"
                        value={activeProblem.compiler}
                        onValueChange={(v) => updateCompilerConfig(activeProblem.id, { compiler: v })}
                        items={[
                          { value: 'Clang 18', label: 'Clang 18' },
                          { value: 'GCC 13', label: 'GCC 13' },
                        ]}
                      />
                    </label>
                    <label>
                      <span className="muted">编译参数</span>
                      <input
                        className="ws-cfg-inp mono"
                        aria-label="编译参数"
                        value={activeProblem.flags}
                        onChange={(e) => updateCompilerConfig(activeProblem.id, { flags: e.target.value })}
                      />
                    </label>
                    <label>
                      <span className="muted">时限 (ms)</span>
                      <input
                        className="ws-cfg-inp num"
                        aria-label="时间限制"
                        value={activeProblem.timeLimitMs}
                        onChange={(e) => updateCompilerConfig(activeProblem.id, { timeLimitMs: Number(e.target.value) || 1000 })}
                      />
                    </label>
                    <label>
                      <span className="muted">内存 (MB)</span>
                      <input
                        className="ws-cfg-inp num"
                        aria-label="内存限制"
                        value={activeProblem.memLimitMb}
                        onChange={(e) => updateCompilerConfig(activeProblem.id, { memLimitMb: Number(e.target.value) || 256 })}
                      />
                    </label>
                  </div>
                )}
              </div>
            )}
          </div>
        </Panel>

        {/* --------------------------------- Right Companion: Canvas + Debug + AI */}
        {(hasCompanion || mobilePane === 'canvas' || mobilePane === 'debug' || mobilePane === 'ai') && (
          <div
            className={`ws-companion${mobilePane === 'canvas' || mobilePane === 'debug' || mobilePane === 'ai' ? ' is-mobile-show' : ''}`}
          >
            {(showCanvas || mobilePane === 'canvas') && (
              <div className={`ws-comp-slot${mobilePane === 'canvas' ? ' is-mobile-active' : ''}`}>
                <ThinkingCanvas
                  boards={activeProblem.boards}
                  activeBoard={activeBoard}
                  onSelectBoard={(id) => setActiveBoard(activeProblem.id, id)}
                  onCreateBoard={(name) => createBoard(activeProblem.id, name)}
                  onDuplicateBoard={(id) => duplicateBoard(activeProblem.id, id)}
                  onDeleteBoard={(id) => deleteBoard(activeProblem.id, id)}
                  onSaveSnapshot={(id) => saveBoardSnapshot(activeProblem.id, id)}
                  onRestoreSnapshot={(id, idx) => restoreBoardSnapshot(activeProblem.id, id, idx)}
                  onUpdate={(patch) => updateBoardContent(activeProblem.id, activeBoard.id, patch)}
                />
              </div>
            )}

            {(showDebug || mobilePane === 'debug') && (
              <div className={`ws-comp-slot${mobilePane === 'debug' ? ' is-mobile-active' : ''}`}>
                <DebugPane
                  frames={activeProblem.debugFrames}
                  breakpoints={activeProblem.breakpoints}
                  frameIndex={frameIndex}
                  onFrameChange={setFrameIndex}
                  onToggleBreakpointEnabled={(line) => toggleBreakpointEnabled(activeProblem.id, line)}
                  onUpdateBreakpointCondition={(line, cond) => updateBreakpointCondition(activeProblem.id, line, cond)}
                />
              </div>
            )}

            {(showAi || mobilePane === 'ai') && (
              <div className={`ws-comp-slot${mobilePane === 'ai' ? ' is-mobile-active' : ''}`}>
                <AiAssistPane
                  problem={activeProblem}
                  activeCode={activeFile.content}
                  selectedLine={selectedLine}
                  frame={activeProblem.debugFrames[frameIndex]}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  )
}
