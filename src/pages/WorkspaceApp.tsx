import { useEffect, useMemo, useState } from 'react'
import { Button, Select, SegmentedControl } from 'glisse'
import AppShell from '../components/AppShell'
import CodeBlock from '../components/CodeBlock'
import ThinkingCanvas from '../components/ThinkingCanvas'
import DebugPane from '../components/DebugPane'
import { useStore } from '../lib/store'
import {
  BugIcon,
  CanvasIcon,
  CheckIcon,
  ChevronDownIcon,
  FileIcon,
  PanelLeftIcon,
  PlayIcon,
  PlusIcon,
} from '../components/Icons'
import './workspace.css'

export default function WorkspaceApp() {
  const {
    problems,
    activeProblem,
    activeFileId,
    setActiveFileId,
    selectProblem,
    showCanvas,
    showDebug,
    setShowCanvas,
    setShowDebug,
    updateFileContent,
    toggleBreakpoint,
    updateStdin,
    runActiveProblem,
    addTestCase,
    updateCanvas,
    lastRun,
    saving,
    prefs,
  } = useStore()

  const [railOpen, setRailOpen] = useState(false)
  const [editingCode, setEditingCode] = useState(false)
  const [dockTab, setDockTab] = useState<'cases' | 'output' | 'stdin' | 'config'>('cases')
  const [dockOpen, setDockOpen] = useState(true)
  const [frameIndex, setFrameIndex] = useState(0)
  const [running, setRunning] = useState(false)
  const [mobilePane, setMobilePane] = useState<'code' | 'canvas' | 'debug' | 'problem'>('code')
  const [addingCase, setAddingCase] = useState(false)
  const [caseInput, setCaseInput] = useState('')
  const [caseExpect, setCaseExpect] = useState('')

  const activeFile = useMemo(
    () => activeProblem.files.find((f) => f.id === activeFileId) ?? activeProblem.files[0],
    [activeProblem.files, activeFileId],
  )

  useEffect(() => {
    setFrameIndex(Math.min(activeProblem.debugFrames.length - 1, 2))
    setEditingCode(false)
  }, [activeProblem.id, activeProblem.debugFrames.length])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        setRailOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const runCode = () => {
    setRunning(true)
    setDockOpen(true)
    setDockTab('output')
    window.setTimeout(() => {
      runActiveProblem()
      setRunning(false)
    }, 320)
  }

  const lines = activeFile.content.split('\n')
  const activeDebugLine = showDebug ? activeProblem.debugFrames[frameIndex]?.line : undefined
  const passedCount = activeProblem.cases.filter((c) => c.status === 'pass').length
  const hasCompanion = showCanvas || showDebug

  const saveNewCase = () => {
    if (!caseInput.trim() && !caseExpect.trim()) return
    addTestCase(activeProblem.id, `用例 ${activeProblem.cases.length + 1}`, caseInput, caseExpect)
    setCaseInput('')
    setCaseExpect('')
    setAddingCase(false)
  }

  return (
    <AppShell
      flush
      tools={
        <>
          <Select
            aria-label="切换题目"
            className="ws-prob-select"
            size="sm"
            value={activeProblem.id}
            onValueChange={(id) => selectProblem(id)}
            items={problems.map((p) => ({ value: p.id, label: `#${p.id} ${p.title}` }))}
          />
          <Button
            size="sm"
            className="ws-desktop-toggle"
            icon={<PanelLeftIcon size={14} />}
            tint={railOpen ? 'var(--accent)' : undefined}
            aria-pressed={railOpen}
            onClick={() => setRailOpen((v) => !v)}
          >
            题面
          </Button>
          <Button
            size="sm"
            className="ws-desktop-toggle"
            icon={<CanvasIcon size={14} />}
            tint={showCanvas ? 'var(--accent)' : undefined}
            aria-pressed={showCanvas}
            onClick={() => setShowCanvas(!showCanvas)}
          >
            画板
          </Button>
          <Button
            size="sm"
            className="ws-desktop-toggle"
            icon={<BugIcon size={14} />}
            tint={showDebug ? 'var(--accent)' : undefined}
            aria-pressed={showDebug}
            onClick={() => setShowDebug(!showDebug)}
          >
            调试
          </Button>
          <Button size="sm" variant="filled" icon={<PlayIcon size={13} />} loading={running} onClick={runCode}>
            运行
          </Button>
        </>
      }
    >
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
            { value: 'problem', label: '题面' },
          ]}
        />
      </div>

      <div
        className={`ws-grid${railOpen ? ' has-rail' : ''}${hasCompanion ? ' has-companion' : ''}`}
        style={{ '--editor-size': `${prefs.editorFontSize}px` } as React.CSSProperties}
      >
        {/* ----------------------------------------- Left problem & file rail */}
        <aside className={`ws-rail panel${railOpen ? ' is-open' : ''}${mobilePane === 'problem' ? ' is-mobile-show' : ''}`} aria-label="题目与文件">
          <div className="ws-rail-head">
            <span className="chip chip-outline mono">#{activeProblem.id}</span>
            <h2>{activeProblem.title}</h2>
            <span className="chip">{activeProblem.difficulty}</span>
          </div>

          <div className="ws-rail-body">
            <section className="ws-sec">
              <h3>题目描述</h3>
              <p>{activeProblem.statement}</p>
              <p className="muted">{activeProblem.constraintNote}</p>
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
              <h3>数据范围</h3>
              <ul className="ws-ranges">
                {activeProblem.ranges.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </section>
          </div>
        </aside>

        {/* -------------------------------------------- Main Code Editor Pane */}
        <section className={`ws-editor panel${mobilePane === 'code' ? ' is-mobile-show' : ''}`} aria-label="代码编辑器">
          <div className="ws-editor-head">
            <div className="ws-tabs" role="tablist" aria-label="工作区文件">
              {activeProblem.files.map((file) => (
                <button
                  key={file.id}
                  type="button"
                  role="tab"
                  aria-selected={file.id === activeFile.id}
                  className={`ws-tab${file.id === activeFile.id ? ' is-active' : ''}`}
                  onClick={() => {
                    setActiveFileId(file.id)
                    setEditingCode(false)
                  }}
                >
                  <FileIcon size={12} />
                  <span>{file.name}</span>
                </button>
              ))}
            </div>

            <div className="ws-editor-meta">
              <span className="chip chip-outline">{activeProblem.standard}</span>
              <span className={`ws-save${saving ? ' is-saving' : ''}`}>
                {saving ? '保存中…' : '已保存'}
              </span>
              <button
                type="button"
                className={`ws-edit-toggle${editingCode ? ' is-active' : ''}`}
                onClick={() => setEditingCode((v) => !v)}
              >
                {editingCode ? '完成' : '编辑'}
              </button>
            </div>
          </div>

          <div
            className="ws-code-area"
            onDoubleClick={() => {
              if (!editingCode) setEditingCode(true)
            }}
          >
            {editingCode ? (
              <textarea
                className="ws-textarea"
                aria-label={`编辑 ${activeFile.name}`}
                value={activeFile.content}
                onChange={(e) => updateFileContent(activeProblem.id, activeFile.id, e.target.value)}
                spellCheck={false}
                autoFocus
              />
            ) : (
              <CodeBlock
                lines={lines}
                active={activeDebugLine}
                breakpoints={activeProblem.breakpoints}
                onToggleBreakpoint={(line) => toggleBreakpoint(activeProblem.id, line)}
              />
            )}
          </div>

          <div className="ws-status-line">
            <span className="num">共 {lines.length} 行</span>
            <span>断点 {activeProblem.breakpoints.length} 个</span>
            {activeDebugLine && <span className="ws-debug-pos num">当前停在第 {activeDebugLine} 行</span>}
            <span className="ws-status-grow" />
            <span className="dot-status ok">
              {passedCount}/{activeProblem.cases.length} 用例通过
            </span>
          </div>

          <div className={`ws-dock${dockOpen ? ' is-open' : ''}`}>
            <div className="ws-dock-head">
              <div className="ws-dock-tabs" role="tablist" aria-label="运行与测试">
                {[
                  { id: 'cases', label: `用例 (${passedCount}/${activeProblem.cases.length})` },
                  { id: 'output', label: '输出' },
                  { id: 'stdin', label: '标准输入' },
                  { id: 'config', label: '编译' },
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
                          输入 {c.input} · 期望 {c.expect} · 输出 {c.actual}
                        </span>
                        <span className="num faint">{c.ms ? `${c.ms} ms` : '未运行'}</span>
                      </div>
                    ))}
                    {addingCase ? (
                      <div className="ws-case-add">
                        <input
                          value={caseInput}
                          onChange={(e) => setCaseInput(e.target.value)}
                          placeholder="输入"
                          aria-label="新用例输入"
                        />
                        <input
                          value={caseExpect}
                          onChange={(e) => setCaseExpect(e.target.value)}
                          placeholder="期望输出"
                          aria-label="新用例期望输出"
                        />
                        <Button size="sm" variant="filled" onClick={saveNewCase}>
                          确定
                        </Button>
                        <Button size="sm" onClick={() => setAddingCase(false)}>
                          取消
                        </Button>
                      </div>
                    ) : (
                      <button type="button" className="ws-add-case" onClick={() => setAddingCase(true)}>
                        <PlusIcon size={12} /> 添加测试用例
                      </button>
                    )}
                  </div>
                )}

                {dockTab === 'output' && (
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
                )}

                {dockTab === 'stdin' && (
                  <textarea
                    className="ws-stdin"
                    aria-label="标准输入"
                    value={activeProblem.stdin}
                    onChange={(e) => updateStdin(activeProblem.id, e.target.value)}
                    rows={4}
                    spellCheck={false}
                  />
                )}

                {dockTab === 'config' && (
                  <div className="ws-config">
                    <div>
                      <span className="muted">语言标准</span>
                      <b>{activeProblem.standard}</b>
                    </div>
                    <div>
                      <span className="muted">编译器</span>
                      <b>{activeProblem.compiler}</b>
                    </div>
                    <div>
                      <span className="muted">编译参数</span>
                      <code className="mono">{activeProblem.flags}</code>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* --------------------------------- Right Companion: Canvas + Debugger */}
        {(hasCompanion || mobilePane === 'canvas' || mobilePane === 'debug') && (
          <div
            className={`ws-companion${showCanvas && showDebug ? ' is-both' : ''}${mobilePane === 'canvas' || mobilePane === 'debug' ? ' is-mobile-show' : ''}`}
          >
            {(showCanvas || mobilePane === 'canvas') && (
              <div className={`ws-comp-slot${mobilePane === 'canvas' ? ' is-mobile-active' : ''}`}>
                <ThinkingCanvas
                  nodes={activeProblem.canvas.nodes}
                  edges={activeProblem.canvas.edges}
                  onChange={(nodes, edges) => updateCanvas(activeProblem.id, nodes, edges)}
                />
              </div>
            )}

            {(showDebug || mobilePane === 'debug') && (
              <div className={`ws-comp-slot${mobilePane === 'debug' ? ' is-mobile-active' : ''}`}>
                <DebugPane
                  frames={activeProblem.debugFrames}
                  frameIndex={frameIndex}
                  onFrameChange={setFrameIndex}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  )
}
