import { useEffect, useState } from 'react'
import { Button, Input, SegmentedControl } from 'glisse'
import type { DebugFrame } from '../lib/data'
import { CloseIcon, PauseIcon, PlayIcon, PlusIcon, RestartIcon, StepBackIcon, StepOverIcon } from './Icons'

export default function DebugPane({
  frames,
  frameIndex,
  onFrameChange,
}: {
  frames: DebugFrame[]
  frameIndex: number
  onFrameChange: (index: number) => void
}) {
  const [playing, setPlaying] = useState(false)
  const [tab, setTab] = useState('vars')
  const [watchInput, setWatchInput] = useState('')
  const [watches, setWatches] = useState<string[]>(['need', 'seen'])

  const safeIdx = Math.min(Math.max(0, frameIndex), Math.max(0, frames.length - 1))
  const frame = frames[safeIdx]

  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => {
      onFrameChange(safeIdx + 1 >= frames.length ? 0 : safeIdx + 1)
    }, 950)
    return () => window.clearInterval(timer)
  }, [playing, safeIdx, frames.length, onFrameChange])

  if (!frame) {
    return (
      <section className="dbg-pane panel" aria-label="单步调试">
        <div className="empty-box">
          <b>暂无调试帧</b>
          <p>点击顶部「运行」生成执行状态。</p>
        </div>
      </section>
    )
  }

  const evalWatch = (expr: string) => {
    const clean = expr.trim()
    const match = frame.vars.find((v) => v.name === clean || clean.includes(v.name))
    if (match) return match.value
    if (frame.ptr && clean === frame.ptr.name) return `${frame.ptr.addr} (${frame.ptr.deref})`
    return '当前帧未定义'
  }

  const addWatch = () => {
    const v = watchInput.trim()
    if (!v || watches.includes(v)) return
    setWatches((prev) => [...prev, v])
    setWatchInput('')
  }

  return (
    <section className="dbg-pane panel" aria-label="单步调试">
      <div className="dbg-bar">
        <div className="dbg-ctrls" role="group" aria-label="调试步进">
          <button
            type="button"
            className="dbg-ctrl is-primary"
            aria-label={playing ? '暂停执行' : '自动步进'}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <PauseIcon size={13} /> : <PlayIcon size={13} />}
          </button>
          <button
            type="button"
            className="dbg-ctrl"
            aria-label="上一步"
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
            aria-label="单步向下"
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
            aria-label="重置到起点"
            onClick={() => {
              setPlaying(false)
              onFrameChange(0)
            }}
          >
            <RestartIcon size={13} />
          </button>
        </div>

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
            ]}
          />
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
              <div className="dbg-sec-title">局部变量</div>
              <div className="dbg-vars">
                {frame.vars.map((v) => (
                  <div className={`dbg-var${v.changed ? ' is-changed' : ''}`} key={v.name}>
                    <span className="mono dbg-var-name">{v.name}</span>
                    <code className="dbg-var-val">{v.value}</code>
                    <span className="dbg-var-type">{v.type}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="dbg-section">
              <div className="dbg-sec-title">监视表达式</div>
              <div className="dbg-watch-input">
                <Input
                  size="sm"
                  aria-label="添加监视表达式"
                  placeholder="变量名或表达式"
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
          <div className="dbg-stack">
            {frame.stack.map((s, idx) => (
              <div className={`dbg-frame${s.active ? ' is-active' : ''}`} key={`${s.fn}-${idx}`}>
                <span className="dbg-frame-idx num">{idx}</span>
                <b className="mono">{s.fn}</b>
                <span className="mono muted">{s.at}</span>
              </div>
            ))}
          </div>
        )}

        {tab === 'mem' && (
          <div className="dbg-mem">
            {frame.ptr && (
              <div className="dbg-ptr">
                <span className="mono">{frame.ptr.name}</span>
                <span className="dbg-addr mono">{frame.ptr.addr}</span>
                <span className="muted">{frame.ptr.target}</span>
                <code className="dbg-deref">* = {frame.ptr.deref}</code>
              </div>
            )}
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
              <p className="dbg-empty-mem">当前步暂无堆分配记录。</p>
            )}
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
    </section>
  )
}
