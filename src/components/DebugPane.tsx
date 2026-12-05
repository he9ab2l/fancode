import { useEffect, useState } from 'react'
import { Button, Input, SegmentedControl, Switch } from 'glisse'
import type { DebugBreakpoint, DebugFrame } from '../lib/data'
import DataStructViz from './DataStructViz'
import Panel from './Panel'
import {
  ChevronDownIcon,
  ChevronRightIcon,
  CloseIcon,
  ExpandIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  RestartIcon,
  StepBackIcon,
  StepInIcon,
  StepOutIcon,
  StepOverIcon,
} from './Icons'

export default function DebugPane({
  frames,
  breakpoints,
  frameIndex,
  expanded,
  onToggleExpand,
  onFrameChange,
  onToggleBreakpointEnabled,
  onUpdateBreakpointCondition,
}: {
  frames: DebugFrame[]
  breakpoints: DebugBreakpoint[]
  frameIndex: number
  expanded?: boolean
  onToggleExpand?: () => void
  onFrameChange: (index: number) => void
  onToggleBreakpointEnabled: (line: number) => void
  onUpdateBreakpointCondition: (line: number, condition: string) => void
}) {
  const [playing, setPlaying] = useState(false)
  const [tab, setTab] = useState('vars')
  const [watchInput, setWatchInput] = useState('')
  const [watches, setWatches] = useState<string[]>(['target - nums[i]', 'seen', '&nums[0]'])
  const [openVars, setOpenVars] = useState<string[]>(['seen', 'nums'])
  const [selectedFrameStack, setSelectedFrameStack] = useState(0)
  const [speed, setSpeed] = useState(1)

  const safeIdx = Math.min(Math.max(0, frameIndex), Math.max(0, frames.length - 1))
  const frame = frames[safeIdx]

  useEffect(() => {
    setSelectedFrameStack(0)
  }, [safeIdx])

  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => {
      onFrameChange(safeIdx + 1 >= frames.length ? 0 : safeIdx + 1)
    }, 950 / speed)
    return () => window.clearInterval(timer)
  }, [playing, safeIdx, frames.length, onFrameChange, speed])

  if (!frame) {
    return (
      <Panel className="dbg-pane" role="region" aria-label="代码调试">
        <div className="empty-box">
          <b>暂无调试帧</b>
          <p>点击顶部「运行」或设置断点后进入步进。</p>
        </div>
      </Panel>
    )
  }

  const evalWatch = (expr: string) => {
    const clean = expr.trim()
    if (clean === 'target - nums[i]') {
      const needVar = frame.vars.find((v) => v.name === 'need')
      return needVar ? needVar.value : '7'
    }
    const direct = frame.vars.find((v) => v.name === clean)
    if (direct) return `${direct.value} (${direct.type})`
    if (frame.ptr && clean === frame.ptr.name) return `${frame.ptr.addr} -> ${frame.ptr.deref}`
    return '当前帧不可用'
  }

  const addWatch = () => {
    const v = watchInput.trim()
    if (!v || watches.includes(v)) return
    setWatches((prev) => [...prev, v])
    setWatchInput('')
  }

  const toggleVar = (name: string) => {
    setOpenVars((prev) => (prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]))
  }

  return (
    <Panel className="dbg-pane" role="region" aria-label="代码调试">
      <div className="dbg-bar">
        <div className="dbg-ctrls" role="group" aria-label="调试控制">
          <button
            type="button"
            className="dbg-ctrl is-primary"
            aria-label={playing ? '暂停执行' : '继续执行'}
            title={playing ? '暂停' : '继续'}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <PauseIcon size={13} /> : <PlayIcon size={13} />}
          </button>
          <button
            type="button"
            className="dbg-ctrl"
            aria-label="执行回退"
            title="回退"
            disabled={safeIdx === 0}
            onClick={() => {
              setPlaying(false)
              onFrameChange(Math.max(0, safeIdx - 1))
            }}
          >
            <StepBackIcon size={13} />
          </button>
          <button
            type="button"
            className="dbg-ctrl"
            aria-label="单步跳过"
            title="单步跳过"
            disabled={safeIdx >= frames.length - 1}
            onClick={() => {
              setPlaying(false)
              onFrameChange(Math.min(frames.length - 1, safeIdx + 1))
            }}
          >
            <StepOverIcon size={13} />
          </button>
          <button
            type="button"
            className="dbg-ctrl"
            aria-label="单步进入"
            title="单步进入"
            disabled={safeIdx >= frames.length - 1}
            onClick={() => {
              setPlaying(false)
              onFrameChange(Math.min(frames.length - 1, safeIdx + 1))
            }}
          >
            <StepInIcon size={13} />
          </button>
          <button
            type="button"
            className="dbg-ctrl"
            aria-label="单步跳出"
            title="单步跳出"
            disabled={safeIdx >= frames.length - 1}
            onClick={() => {
              setPlaying(false)
              onFrameChange(frames.length - 1)
            }}
          >
            <StepOutIcon size={13} />
          </button>
          <button
            type="button"
            className="dbg-ctrl"
            aria-label="重新开始"
            title="重置"
            onClick={() => {
              setPlaying(false)
              onFrameChange(0)
            }}
          >
            <RestartIcon size={13} />
          </button>
        </div>

        <button
          type="button"
          className="dbg-speed num"
          aria-label={`播放速度 ${speed} 倍，点击切换`}
          title={`播放速度 ${speed}×`}
          onClick={() => setSpeed((v) => (v === 0.5 ? 1 : v === 1 ? 2 : v === 2 ? 4 : 0.5))}
        >
          {speed}×
        </button>
        <span className="chip chip-accent num">
          L{frame.line} · {safeIdx + 1}/{frames.length}
        </span>

        <div className="dbg-bar-end">
          <SegmentedControl
            aria-label="调试检查视角"
            size="sm"
            value={tab}
            onValueChange={setTab}
            items={[
              { value: 'vars', label: '变量' },
              { value: 'stack', label: '调用栈' },
              { value: 'mem', label: '内存' },
              { value: 'viz', label: '结构' },
              { value: 'events', label: '断点' },
            ]}
          />
          {onToggleExpand && (
            <button
              type="button"
              className={`dbg-ctrl${expanded ? ' is-active' : ''}`}
              aria-label={expanded ? '还原调试面板' : '放大调试面板'}
              onClick={onToggleExpand}
            >
              <ExpandIcon size={13} />
            </button>
          )}
        </div>
      </div>

      <div className="dbg-step-banner">
        <b>{frame.label}</b>
        <span className="num muted">{frame.elapsed}</span>
      </div>
      <p className="dbg-step-detail">{frame.detail}</p>

      <div className="dbg-body">
        {tab === 'vars' && (
          <div className="dbg-split">
            <div className="dbg-section">
              <div className="dbg-sec-title">变量与作用域</div>
              <div className="dbg-vars">
                {frame.vars.map((v) => {
                  const hasKids = Array.isArray(v.children)
                  const isOpen = openVars.includes(v.name)
                  return (
                    <div className={`dbg-var-box${v.changed ? ' is-changed' : ''}`} key={v.name}>
                      <button
                        type="button"
                        className="dbg-var-btn"
                        onClick={() => hasKids && toggleVar(v.name)}
                        aria-expanded={hasKids ? isOpen : undefined}
                      >
                        <span className="dbg-caret">
                          {hasKids ? isOpen ? <ChevronDownIcon size={11} /> : <ChevronRightIcon size={11} /> : null}
                        </span>
                        <span className="mono dbg-var-name">{v.name}</span>
                        <span className="dbg-scope">{v.scope}</span>
                        <code className="dbg-var-val">{v.value}</code>
                      </button>
                      {hasKids && isOpen && (
                        <div className="dbg-var-kids">
                          {v.children!.length > 0 ? (
                            v.children!.map((c) => (
                              <div key={c.key}>
                                <span className="mono muted">{c.key}</span>
                                <code className="mono">{c.val}</code>
                              </div>
                            ))
                          ) : (
                            <span className="faint">空容器</span>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="dbg-section">
              <div className="dbg-sec-title">监视与表达式求值</div>
              <div className="dbg-watch-input">
                <Input
                  size="sm"
                  aria-label="添加监视表达式"
                  placeholder="表达式，例如 target - nums[i]"
                  value={watchInput}
                  onValueChange={setWatchInput}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') addWatch()
                  }}
                />
                <Button size="sm" icon={<PlusIcon size={13} />} aria-label="添加监视" onClick={addWatch} />
              </div>
              <div className="dbg-watches">
                {watches.map((w) => (
                  <div className="dbg-watch" key={w}>
                    <code className="dbg-watch-expr">{w}</code>
                    <code className="dbg-watch-val">{evalWatch(w)}</code>
                    <button
                      type="button"
                      aria-label={`移除 ${w}`}
                      onClick={() => setWatches((prev) => prev.filter((item) => item !== w))}
                    >
                      <CloseIcon size={11} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'stack' && (
          <div className="dbg-split">
            <div className="dbg-section">
              <div className="dbg-sec-title">函数调用栈</div>
              <div className="dbg-stack">
                {frame.stack.map((s, idx) => (
                  <button
                    type="button"
                    className={`dbg-frame${selectedFrameStack === idx ? ' is-active' : ''}`}
                    key={`${s.fn}-${idx}`}
                    onClick={() => setSelectedFrameStack(idx)}
                  >
                    <span className="dbg-frame-idx num">{idx}</span>
                    <div className="dbg-frame-info">
                      <b className="mono">
                        {s.fn} <em className="muted">{s.at}</em>
                      </b>
                      <span className="mono muted">参数: {s.params}{s.ret ? ` · 返回: ${s.ret}` : ''}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="dbg-section">
              <div className="dbg-sec-title">调用关系与递归追踪</div>
              <div className="dbg-callgraph">
                {frame.callGraph.map((c, idx) => (
                  <div className="dbg-cg-item" key={c.fn + idx}>
                    <div className={`dbg-cg-box${c.active ? ' is-active' : ''}`}>
                      <b className="mono">{c.fn}</b>
                      <span className="muted">{c.note}</span>
                    </div>
                    {idx < frame.callGraph.length - 1 && <span className="dbg-cg-arrow" aria-hidden="true">↓</span>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'mem' && (
          <div className="dbg-mem">
            {frame.ptr && (
              <div className="dbg-ptr">
                <span className="mono">{frame.ptr.name}</span>
                <span className="dbg-addr mono">{frame.ptr.addr}</span>
                <span className="muted">→ {frame.ptr.target}</span>
                <code className="dbg-deref">* = {frame.ptr.deref}</code>
              </div>
            )}

            <div className="dbg-sec-title">栈内存布局</div>
            <div className="dbg-stackmap">
              {frame.stackMap.map((b) => (
                <div className="dbg-stackcell" key={b.name} style={{ flex: Math.max(12, b.bytes) }}>
                  <b className="mono">{b.name}</b>
                  <span className="mono muted">{b.val}</span>
                </div>
              ))}
            </div>

            <div className="dbg-sec-title" style={{ marginTop: 6 }}>堆内存桶槽</div>
            {frame.heap ? (
              <div className="dbg-heap-box">
                <div className="dbg-heap-meta mono">
                  {frame.heap.addr} · {frame.heap.label}
                </div>
                <div className="dbg-heap-cells">
                  {frame.heap.cells.map((cell, idx) => (
                    <div className={`dbg-cell${frame.heap?.hot === idx ? ' is-hot' : ''}`} key={idx}>
                      <span className="mono">+{idx * 16}</span>
                      <code>{cell}</code>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="dbg-empty-mem">当前步无活跃堆分配。</p>
            )}
          </div>
        )}

        {tab === 'viz' && <DataStructViz viz={frame.viz} />}

        {tab === 'events' && (
          <div className="dbg-split">
            <div className="dbg-section">
              <div className="dbg-sec-title">执行事件记录</div>
              <div className="dbg-events">
                {frame.events.map((ev, idx) => (
                  <div className={`dbg-ev k-${ev.kind}`} key={idx}>
                    <span className="dbg-ev-tag">
                      {ev.kind === 'call' ? '调用' : ev.kind === 'assign' ? '赋值' : ev.kind === 'branch' ? '分支' : '返回'}
                    </span>
                    <span className="mono">{ev.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="dbg-section">
              <div className="dbg-sec-title">断点管理 ({breakpoints.length})</div>
              <div className="dbg-bps">
                {breakpoints.map((bp) => (
                  <div className="dbg-bp-row" key={bp.line}>
                    <span className="mono dbg-bp-ln">L{bp.line}</span>
                    <input
                      className="dbg-bp-cond mono"
                      value={bp.condition}
                      aria-label={`第 ${bp.line} 行断点条件`}
                      onChange={(e) => onUpdateBreakpointCondition(bp.line, e.target.value)}
                    />
                    <span className="faint num">{bp.hits}次</span>
                    <Switch
                      aria-label={`启用第 ${bp.line} 行断点`}
                      checked={bp.enabled}
                      onCheckedChange={() => onToggleBreakpointEnabled(bp.line)}
                    />
                  </div>
                ))}
                {breakpoints.length === 0 && <p className="faint">点击左侧代码行号左侧空白槽即可设置断点。</p>}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="dbg-timeline">
        <div className="dbg-ticks" role="group" aria-label="时间轴步进点">
          {frames.map((f, idx) => (
            <button
              key={f.id}
              type="button"
              className={`dbg-tick${idx === safeIdx ? ' is-active' : ''}${idx < safeIdx ? ' is-done' : ''}`}
              aria-label={`第 ${idx + 1} 步：${f.label}`}
              onClick={() => {
                setPlaying(false)
                onFrameChange(idx)
              }}
            >
              <i />
            </button>
          ))}
        </div>
        <input
          type="range"
          min={0}
          max={Math.max(0, frames.length - 1)}
          value={safeIdx}
          aria-label="拖动时间轴"
          onChange={(e) => {
            setPlaying(false)
            onFrameChange(Number(e.target.value))
          }}
        />
      </div>
    </Panel>
  )
}
