import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Menu, Slider } from 'glisse'
import AppShell from '../components/AppShell'
import LinkButton from '../components/LinkButton'
import {
  Select,
  Hand,
  SquareShape,
  CircleShape,
  ArrowLine,
  TextIcon,
  Note,
  Tree,
  Layers,
  Plus,
  Undo,
  Redo,
  ZoomIn,
  ZoomOut,
  Maximize,
  Target,
  Group,
  Copy,
  Trash,
  Code,
  ArrowUpRight,
  ChevronRight,
  CloudCheck,
} from '../components/Icons'
import './canvas.css'

type Node = {
  id: number
  x: number
  y: number
  w: number
  h: number
  kind: 'box' | 'note' | 'cell' | 'label'
  title: string
  body?: string
  tone?: 'accent' | 'ok' | 'plain'
}

const initialNodes: Node[] = [
  { id: 1, x: 56, y: 62, w: 172, h: 62, kind: 'box', title: '输入数组', body: 'nums = [2, 7, 11, 15]', tone: 'plain' },
  { id: 2, x: 290, y: 62, w: 182, h: 62, kind: 'box', title: '哈希表', body: 'map<int,int> seen', tone: 'accent' },
  { id: 3, x: 534, y: 62, w: 148, h: 62, kind: 'box', title: '返回结果', body: '{0, 1}', tone: 'ok' },
  { id: 4, x: 290, y: 190, w: 248, h: 78, kind: 'note', title: '', body: '遍历时先查补数 need = target − nums[i]，存在即返回；否则把当前值存入表中。' },
  { id: 5, x: 56, y: 190, w: 190, h: 84, kind: 'cell', title: 'i = 0 → 1', body: '2 · 7 · 11 · 15' },
  { id: 6, x: 566, y: 196, w: 132, h: 62, kind: 'box', title: 'O(n)', body: '时间与空间', tone: 'plain' },
]

const tools = [
  { id: 'select', label: '选择', icon: <Select /> },
  { id: 'hand', label: '抓手', icon: <Hand /> },
  { id: 'rect', label: '矩形', icon: <SquareShape /> },
  { id: 'circle', label: '圆形', icon: <CircleShape /> },
  { id: 'arrow', label: '箭头', icon: <ArrowLine /> },
  { id: 'text', label: '文字', icon: <TextIcon /> },
  { id: 'note', label: '便签', icon: <Note /> },
]

const shapes = ['数组格子', '链表节点', '二叉树', '图节点', '栈结构', '队列', '流程图']

export default function CanvasApp() {
  const [nodes, setNodes] = useState(initialNodes)
  const [tool, setTool] = useState('select')
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [selected, setSelected] = useState<number | null>(2)
  const [boards, setBoards] = useState(['两数之和 · 思路推演', '动态规划状态转移', '二叉树遍历'])
  const [board, setBoard] = useState(0)
  const drag = useRef<{ id: number; dx: number; dy: number } | null>(null)
  const panning = useRef<{ x: number; y: number; px: number; py: number } | null>(null)

  const onPointerMove = useCallback(
    (e: PointerEvent) => {
      if (drag.current) {
        const d = drag.current
        setNodes((v) =>
          v.map((n) =>
            n.id === d.id
              ? {
                  ...n,
                  x: Math.round((e.clientX - d.dx - pan.x) / zoom),
                  y: Math.round((e.clientY - d.dy - pan.y) / zoom),
                }
              : n,
          ),
        )
      } else if (panning.current) {
        const p = panning.current
        setPan({ x: p.px + (e.clientX - p.x), y: p.py + (e.clientY - p.y) })
      }
    },
    [pan.x, pan.y, zoom],
  )

  const onPointerUp = useCallback(() => {
    drag.current = null
    panning.current = null
  }, [])

  useEffect(() => {
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
    }
  }, [onPointerMove, onPointerUp])

  const startDrag = (e: React.PointerEvent, n: Node) => {
    if (tool === 'hand') return
    e.stopPropagation()
    setSelected(n.id)
    drag.current = {
      id: n.id,
      dx: e.clientX - (n.x * zoom + pan.x),
      dy: e.clientY - (n.y * zoom + pan.y),
    }
  }

  const startPan = (e: React.PointerEvent) => {
    if (e.button !== 0) return
    panning.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }
  }

  const addNode = () => {
    const id = Date.now()
    setNodes((v) => [
      ...v,
      {
        id,
        x: 96 + (v.length % 5) * 24,
        y: 320 + (v.length % 4) * 18,
        w: 172,
        h: 62,
        kind: 'box',
        title: '新节点',
        body: '双击编辑内容',
        tone: 'plain',
      },
    ])
    setSelected(id)
  }

  const addShape = (shape: string) => {
    const id = Date.now()
    setNodes((v) => [
      ...v,
      {
        id,
        x: 120 + (v.length % 4) * 28,
        y: 306 + (v.length % 3) * 24,
        w: 190,
        h: 62,
        kind: 'cell',
        title: shape,
        body: '4 · 7 · 11 · 15',
        tone: 'plain',
      },
    ])
    setSelected(id)
  }

  const zoomBy = (d: number) => setZoom((z) => Math.min(1.8, Math.max(0.45, +(z + d).toFixed(2))))

  /* every drag needs a single-pointer alternative: arrows nudge, Delete removes */
  const nudge = (e: React.KeyboardEvent, n: Node) => {
    const step = e.shiftKey ? 16 : 2
    const map: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    if (map[e.key]) {
      e.preventDefault()
      const [dx, dy] = map[e.key]
      setNodes((v) => v.map((x) => (x.id === n.id ? { ...x, x: x.x + dx, y: x.y + dy } : x)))
      return
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      setNodes((v) => v.filter((x) => x.id !== n.id))
      setSelected(null)
    }
  }

  const boxes = nodes.filter((n) => n.kind === 'box')
  const current = nodes.find((n) => n.id === selected)

  return (
    <AppShell
      title="思维画板"
      subtitle={`${boards[board]} · 自动保存中已开启`}
      flush
      tools={
        <>
          <span className="cv-save">
            <CloudCheck size={12} /> 已保存
          </span>
          <Button size="sm" icon={<Code />} onClick={() => {}}>
            关联工作区
          </Button>
          <LinkButton to="/problems" tone="filled" icon={<Target />}>
            关联题目
          </LinkButton>
        </>
      }
    >
      <div className="cv page">
        {/* --------------------------------------------------------- boards */}
        <aside className="cv-boards">
          <div className="cv-boards-head">
            <span className="eyebrow">画板</span>
            <Menu
              aria-label="画板操作"
              items={[
                { label: '新建画板', onSelect: () => setBoards((b) => [...b, '未命名画板']) },
                { label: '复制画板', onSelect: () => {} },
                'separator' as const,
                { label: '删除画板', destructive: true, onSelect: () => {} },
              ]}
              icon={<Plus size={14} />}
              align="end"
            />
          </div>

          <div className="cv-board-list">
            {boards.map((b, i) => (
              <button
                key={b + i}
                type="button"
                className={`cv-board${board === i ? ' is-active' : ''}`}
                onClick={() => setBoard(i)}
              >
                <span className="cv-board-thumb" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="cv-board-txt">
                  <b>{b}</b>
                  <em>{i === 0 ? '关联 #001 · 12 个元素' : `${8 + i * 3} 个元素`}</em>
                </span>
              </button>
            ))}
          </div>

          <div className="cv-boards-section">
            <span className="eyebrow">算法结构</span>
            <div className="cv-shapes">
              {shapes.map((s) => (
                <button key={s} type="button" className="cv-shape" onClick={() => addShape(s)}>
                  {s}
                  <Plus size={11} />
                </button>
              ))}
            </div>
          </div>

          <div className="cv-boards-foot">
            <div className="cv-kv">
              <span>元素</span>
              <b className="num">{nodes.length}</b>
            </div>
            <div className="cv-kv">
              <span>缩放</span>
              <b className="num">{Math.round(zoom * 100)}%</b>
            </div>
            <div className="cv-kv">
              <span>关联题目</span>
              <Link to="/problems" className="cv-kv-link">
                #001 两数之和 <ArrowUpRight size={10} />
              </Link>
            </div>
          </div>
        </aside>

        {/* ---------------------------------------------------------- canvas */}
        <section className="cv-stage" aria-label="画布">
          <div className="cv-toolbar">
            <div className="cv-tools" role="group" aria-label="绘图工具">
              {tools.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`cv-tool${tool === t.id ? ' is-active' : ''}`}
                  onClick={() => setTool(t.id)}
                  aria-label={t.label}
                  title={t.label}
                >
                  {t.icon}
                </button>
              ))}
            </div>
            <span className="cv-tool-sep" aria-hidden="true" />
            <div className="cv-tools" role="group" aria-label="编辑">
              <button className="cv-tool" type="button" aria-label="撤销" title="撤销">
                <Undo />
              </button>
              <button className="cv-tool" type="button" aria-label="重做" title="重做">
                <Redo />
              </button>
              <button className="cv-tool" type="button" aria-label="组合" title="组合">
                <Group />
              </button>
            </div>
            <span className="cv-tool-grow" />
            <span className="cv-hint">拖动移动元素 · 空白处拖动平移画布</span>
            <Button size="sm" icon={<Plus />} onClick={addNode}>
              添加
            </Button>
          </div>

          <div className={`cv-surface tool-${tool}`} onPointerDown={startPan}>
            <div className="cv-world" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}>
              <svg className="cv-edges" width="880" height="520" aria-hidden="true">
                {boxes.slice(0, 2).map((n, i) => {
                  const next = boxes[i + 1]
                  return (
                    <g key={n.id}>
                      <path
                        d={`M${n.x + n.w} ${n.y + n.h / 2} C${n.x + n.w + 30} ${n.y + n.h / 2}, ${next.x - 30} ${next.y + next.h / 2}, ${next.x} ${next.y + next.h / 2}`}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        strokeDasharray="4 3"
                        className="cv-edge"
                      />
                      <circle cx={next.x} cy={next.y + next.h / 2} r="2.4" className="cv-edge-dot" />
                    </g>
                  )
                })}
                <path
                  d="M380 124 C380 154, 380 166, 380 190"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeDasharray="4 3"
                  className="cv-edge"
                />
              </svg>

              {nodes.map((n) => (
                <div
                  key={n.id}
                  className={`cv-node k-${n.kind}${n.tone ? ` t-${n.tone}` : ''}${selected === n.id ? ' is-selected' : ''}`}
                  style={{ left: n.x, top: n.y, width: n.w, minHeight: n.h }}
                  onPointerDown={(e) => startDrag(e, n)}
                  onFocus={() => setSelected(n.id)}
                  onKeyDown={(e) => nudge(e, n)}
                  role="button"
                  tabIndex={0}
                  aria-label={`${n.title || n.body}。方向键微调位置，Delete 键删除`}
                >
                  {n.kind === 'cell' ? (
                    <>
                      <span className="cv-cell-label">{n.title}</span>
                      <div className="cv-cells">
                        {(n.body ?? '').split('·').map((c, i) => (
                          <span key={i} className={i === 0 ? 'is-on' : ''}>
                            {c.trim()}
                          </span>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      {n.title && <b>{n.title}</b>}
                      {n.body && <p>{n.body}</p>}
                    </>
                  )}
                  {selected === n.id && (
                    <span className="cv-handles" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                      <i />
                    </span>
                  )}
                </div>
              ))}

              <span className="cv-float-label" style={{ left: 290, top: 152 }}>
                先查后存，命中即返回
              </span>
            </div>

            <div className="cv-zoom">
              <button type="button" onClick={() => zoomBy(-0.1)} aria-label="缩小">
                <ZoomOut />
              </button>
              <button type="button" className="cv-zoom-val" onClick={() => setZoom(1)} aria-label="重置为 100%">
                {Math.round(zoom * 100)}%
              </button>
              <button type="button" onClick={() => zoomBy(0.1)} aria-label="放大">
                <ZoomIn />
              </button>
              <span className="cv-zoom-sep" aria-hidden="true" />
              <button
                type="button"
                onClick={() => {
                  setZoom(1)
                  setPan({ x: 0, y: 0 })
                }}
                aria-label="适应画布"
              >
                <Maximize />
              </button>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------- inspector */}
        <aside className="cv-side">
          <div className="cv-side-tabs" role="tablist" aria-label="属性面板">
            <button type="button" role="tab" aria-selected className="is-active">
              属性
            </button>
            <button type="button" role="tab" aria-selected={false}>
              图层
            </button>
          </div>

          <div className="cv-side-body">
            {current ? (
              <>
                <div className="cv-side-head">
                  <span className="eyebrow">选中元素</span>
                  <span className="chip chip-outline">{current.kind === 'note' ? '便签' : current.kind === 'cell' ? '结构' : '形状'}</span>
                </div>
                <div className="cv-fields">
                  <label>
                    <span>位置</span>
                    <div className="cv-field-row">
                      <input className="cv-input num" value={Math.round(current.x)} readOnly aria-label="X 坐标" />
                      <input className="cv-input num" value={Math.round(current.y)} readOnly aria-label="Y 坐标" />
                    </div>
                  </label>
                  <label>
                    <span>尺寸</span>
                    <div className="cv-field-row">
                      <input className="cv-input num" value={current.w} readOnly aria-label="宽度" />
                      <input className="cv-input num" value={current.h} readOnly aria-label="高度" />
                    </div>
                  </label>
                </div>

                <div className="cv-side-head" style={{ marginTop: 12 }}>
                  <span className="eyebrow">对齐</span>
                </div>
                <div className="cv-align">
                  {['左', '中', '右', '上', '下'].map((a) => (
                    <button key={a} type="button" className="cv-align-btn">
                      {a}
                    </button>
                  ))}
                </div>

                <div className="cv-side-head" style={{ marginTop: 12 }}>
                  <span className="eyebrow">操作</span>
                </div>
                <div className="cv-side-actions">
                  <Button size="sm" icon={<Copy />}>
                    复制
                  </Button>
                  <Button size="sm" icon={<Trash />} aria-label="删除元素" onClick={() => setNodes((v) => v.filter((n) => n.id !== current.id))} />
                </div>
              </>
            ) : (
              <div className="cv-empty">
                <Layers size={18} />
                <b>没有选中元素</b>
                <p>点击画布上的任意元素查看属性，或从左侧添加一个算法结构。</p>
              </div>
            )}

            <div className="cv-side-head" style={{ marginTop: 14 }}>
              <span className="eyebrow">画布</span>
            </div>
            <div className="cv-kv">
              <span>背景</span>
              <b>点阵</b>
            </div>
            <div className="cv-kv">
              <span>自动保存</span>
              <b className="cv-ok">开启</b>
            </div>

            <div className="cv-side-head" style={{ marginTop: 14 }}>
              <span className="eyebrow">缩放</span>
            </div>
            <Slider
              aria-label="画布缩放"
              min={45}
              max={180}
              step={5}
              value={Math.round(zoom * 100)}
              onValueChange={(v) => setZoom(v / 100)}
            />

            <div className="cv-side-head" style={{ marginTop: 14 }}>
              <span className="eyebrow">关联</span>
            </div>
            <Link to="/problems" className="cv-link">
              <Target size={13} />
              <span>
                <b>#001 两数之和</b>
                <em>算法题目</em>
              </span>
              <ChevronRight size={12} />
            </Link>
            <Link to="/ide" className="cv-link">
              <Code size={13} />
              <span>
                <b>two-sum 工作区</b>
                <em>代码工作区</em>
              </span>
              <ChevronRight size={12} />
            </Link>

            <div className="cv-side-head" style={{ marginTop: 14 }}>
              <span className="eyebrow">快捷键</span>
            </div>
            <div className="cv-keys">
              {[
                ['撤销', '⌘ Z'],
                ['重做', '⇧ ⌘ Z'],
                ['删除', 'Del'],
                ['多选', '⇧ 点击'],
                ['微调', '方向键'],
              ].map(([l, k]) => (
                <div className="cv-key" key={l}>
                  <span>{l}</span>
                  <kbd>{k}</kbd>
                </div>
              ))}
            </div>

            <div className="cv-side-tip">
              <Tree size={12} />
              <p>画板不依附任何题目。它只是一个可以随时打开、随手乱画的空间。</p>
            </div>
          </div>
        </aside>
      </div>
    </AppShell>
  )
}
