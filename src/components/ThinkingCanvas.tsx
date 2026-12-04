import { useCallback, useEffect, useRef, useState } from 'react'
import type { CanvasEdge, CanvasNode } from '../lib/data'
import { HandIcon, PlusIcon, PointerIcon, ResetViewIcon, TrashIcon, UndoIcon, ZoomInIcon, ZoomOutIcon } from './Icons'

type Tool = 'select' | 'hand' | 'connect'

export default function ThinkingCanvas({
  nodes,
  edges,
  onChange,
}: {
  nodes: CanvasNode[]
  edges: CanvasEdge[]
  onChange: (nodes: CanvasNode[], edges: CanvasEdge[]) => void
}) {
  const [tool, setTool] = useState<Tool>('select')
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [selectedId, setSelectedId] = useState<string | null>(nodes[0]?.id ?? null)
  const [connectFrom, setConnectFrom] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draftTitle, setDraftTitle] = useState('')
  const [draftBody, setDraftBody] = useState('')
  const [history, setHistory] = useState<{ nodes: CanvasNode[]; edges: CanvasEdge[] }[]>([])

  const dragRef = useRef<{ id: string; dx: number; dy: number; snapshot: { nodes: CanvasNode[]; edges: CanvasEdge[] } } | null>(null)
  const panRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null)
  const nodesRef = useRef(nodes)
  const edgesRef = useRef(edges)
  nodesRef.current = nodes
  edgesRef.current = edges

  useEffect(() => {
    setSelectedId((prev) => (prev && nodes.some((n) => n.id === prev) ? prev : nodes[0]?.id ?? null))
    setConnectFrom(null)
    setEditingId(null)
  }, [nodes.length])

  const commit = useCallback(
    (nextNodes: CanvasNode[], nextEdges: CanvasEdge[], recordHistory = true) => {
      if (recordHistory) {
        setHistory((h) => [...h.slice(-19), { nodes: nodesRef.current, edges: edgesRef.current }])
      }
      onChange(nextNodes, nextEdges)
    },
    [onChange],
  )

  const undo = useCallback(() => {
    setHistory((h) => {
      if (!h.length) return h
      const prev = h[h.length - 1]
      onChange(prev.nodes, prev.edges)
      return h.slice(0, -1)
    })
  }, [onChange])

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (dragRef.current) {
        const d = dragRef.current
        const nextNodes = nodesRef.current.map((n) =>
          n.id === d.id
            ? {
                ...n,
                x: Math.round((e.clientX - d.dx - pan.x) / zoom),
                y: Math.round((e.clientY - d.dy - pan.y) / zoom),
              }
            : n,
        )
        onChange(nextNodes, edgesRef.current)
      } else if (panRef.current) {
        const p = panRef.current
        setPan({ x: p.px + (e.clientX - p.x), y: p.py + (e.clientY - p.y) })
      }
    }

    const onUp = () => {
      if (dragRef.current) {
        const snap = dragRef.current.snapshot
        const moved = JSON.stringify(snap.nodes) !== JSON.stringify(nodesRef.current)
        if (moved) {
          setHistory((h) => [...h.slice(-19), snap])
        }
      }
      dragRef.current = null
      panRef.current = null
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [onChange, pan.x, pan.y, zoom])

  const startDrag = (e: React.PointerEvent, node: CanvasNode) => {
    if (editingId === node.id) return
    e.stopPropagation()

    if (tool === 'connect') {
      if (!connectFrom) {
        setConnectFrom(node.id)
        setSelectedId(node.id)
      } else if (connectFrom !== node.id) {
        const edge: CanvasEdge = { id: `e-${Date.now()}`, from: connectFrom, to: node.id }
        commit(nodes, [...edges, edge])
        setConnectFrom(null)
        setTool('select')
      } else {
        setConnectFrom(null)
      }
      return
    }

    if (tool === 'hand') {
      panRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }
      return
    }

    setSelectedId(node.id)
    dragRef.current = {
      id: node.id,
      dx: e.clientX - (node.x * zoom + pan.x),
      dy: e.clientY - (node.y * zoom + pan.y),
      snapshot: { nodes, edges },
    }
  }

  const startPan = (e: React.PointerEvent) => {
    if (e.button !== 0 || editingId) return
    setSelectedId(null)
    setConnectFrom(null)
    panRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }
  }

  const addNode = (kind: CanvasNode['kind']) => {
    const id = `n-${Date.now()}`
    const offset = (nodes.length % 5) * 22
    const templates: Record<CanvasNode['kind'], { w: number; h: number; title: string; body: string; tone: CanvasNode['tone'] }> = {
      box: { w: 156, h: 62, title: '状态节点', body: '双击编辑', tone: 'plain' },
      cell: { w: 184, h: 66, title: '数组状态', body: '0 · 1 · 2 · 3', tone: 'accent' },
      note: { w: 196, h: 70, title: '边界提醒', body: '记录推导条件', tone: 'warn' },
      circle: { w: 112, h: 52, title: '树/图节点', body: 'val', tone: 'plain' },
    }
    const tpl = templates[kind]
    const node: CanvasNode = {
      id,
      x: Math.round((48 - pan.x) / zoom) + offset,
      y: Math.round((48 - pan.y) / zoom) + offset,
      kind,
      ...tpl,
    }
    commit([...nodes, node], edges)
    setSelectedId(id)
    setTool('select')
  }

  const removeSelected = () => {
    if (!selectedId) return
    commit(
      nodes.filter((n) => n.id !== selectedId),
      edges.filter((e) => e.from !== selectedId && e.to !== selectedId),
    )
    setSelectedId(null)
  }

  const openEdit = (node: CanvasNode) => {
    setEditingId(node.id)
    setDraftTitle(node.title)
    setDraftBody(node.body)
  }

  const saveEdit = () => {
    if (!editingId) return
    commit(
      nodes.map((n) => (n.id === editingId ? { ...n, title: draftTitle.trim() || n.title, body: draftBody } : n)),
      edges,
    )
    setEditingId(null)
  }

  const onNodeKeyDown = (e: React.KeyboardEvent, node: CanvasNode) => {
    if (editingId === node.id) return
    const step = e.shiftKey ? 16 : 4
    const delta: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    if (delta[e.key]) {
      e.preventDefault()
      const [dx, dy] = delta[e.key]
      commit(
        nodes.map((n) => (n.id === node.id ? { ...n, x: n.x + dx, y: n.y + dy } : n)),
        edges,
      )
      return
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      removeSelected()
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      openEdit(node)
    }
  }

  const selectedNode = nodes.find((n) => n.id === selectedId)

  return (
    <section className="cv-pane panel" aria-label="思维画板">
      <div className="cv-bar">
        <div className="cv-group" role="group" aria-label="画板工具">
          <button
            type="button"
            className={`cv-btn${tool === 'select' ? ' is-active' : ''}`}
            aria-label="选择与移动"
            aria-pressed={tool === 'select'}
            onClick={() => {
              setTool('select')
              setConnectFrom(null)
            }}
          >
            <PointerIcon size={13} />
          </button>
          <button
            type="button"
            className={`cv-btn${tool === 'hand' ? ' is-active' : ''}`}
            aria-label="拖拽平移画布"
            aria-pressed={tool === 'hand'}
            onClick={() => {
              setTool('hand')
              setConnectFrom(null)
            }}
          >
            <HandIcon size={13} />
          </button>
          <button
            type="button"
            className={`cv-textbtn${tool === 'connect' ? ' is-active' : ''}`}
            aria-pressed={tool === 'connect'}
            onClick={() => {
              setTool(tool === 'connect' ? 'select' : 'connect')
              setConnectFrom(null)
            }}
          >
            连线
          </button>
        </div>

        <span className="cv-sep" aria-hidden="true" />

        <div className="cv-group" role="group" aria-label="插入元素">
          <button type="button" className="cv-textbtn" onClick={() => addNode('box')}>
            <PlusIcon size={12} /> 节点
          </button>
          <button type="button" className="cv-textbtn" onClick={() => addNode('cell')}>
            <PlusIcon size={12} /> 数组
          </button>
          <button type="button" className="cv-textbtn" onClick={() => addNode('note')}>
            <PlusIcon size={12} /> 便签
          </button>
        </div>

        <div className="cv-bar-end">
          <button
            type="button"
            className="cv-btn"
            aria-label="撤销"
            disabled={!history.length}
            onClick={undo}
          >
            <UndoIcon size={13} />
          </button>
          {selectedNode && (
            <button
              type="button"
              className="cv-btn"
              aria-label={`删除 ${selectedNode.title}`}
              onClick={removeSelected}
            >
              <TrashIcon size={13} />
            </button>
          )}
        </div>
      </div>

      <div
        className={`cv-surface${tool === 'hand' ? ' is-hand' : ''}`}
        onPointerDown={startPan}
      >
        <div
          className="cv-world"
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
        >
          <svg className="cv-edges" width="1200" height="800" aria-hidden="true">
            {edges.map((edge) => {
              const from = nodes.find((n) => n.id === edge.from)
              const to = nodes.find((n) => n.id === edge.to)
              if (!from || !to) return null
              const x1 = from.x + from.w
              const y1 = from.y + from.h / 2
              const x2 = to.x
              const y2 = to.y + to.h / 2
              const cx = Math.max(28, Math.abs(x2 - x1) * 0.45)
              const mx = (x1 + x2) / 2
              const my = (y1 + y2) / 2 - 8
              return (
                <g key={edge.id}>
                  <path
                    d={`M${x1} ${y1} C${x1 + cx} ${y1}, ${x2 - cx} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                  />
                  <circle cx={x2} cy={y2} r="3" className="cv-edge-dot" />
                  {edge.label && (
                    <g>
                      <rect
                        x={mx - 30}
                        y={my - 11}
                        width={60}
                        height={16}
                        rx={4}
                        className="cv-edge-bg"
                      />
                      <text x={mx} y={my} textAnchor="middle" className="cv-edge-label">
                        {edge.label}
                      </text>
                    </g>
                  )}
                </g>
              )
            })}
          </svg>

          {nodes.map((node) => {
            const isSelected = selectedId === node.id
            const isSource = connectFrom === node.id
            const isEditing = editingId === node.id
            return (
              <div
                key={node.id}
                className={`cv-node k-${node.kind}${node.tone ? ` t-${node.tone}` : ''}${isSelected ? ' is-selected' : ''}${isSource ? ' is-linking' : ''}`}
                style={{ left: node.x, top: node.y, width: node.w, minHeight: node.h }}
                onPointerDown={(e) => startDrag(e, node)}
                onDoubleClick={(e) => {
                  e.stopPropagation()
                  openEdit(node)
                }}
                onFocus={() => setSelectedId(node.id)}
                onKeyDown={(e) => onNodeKeyDown(e, node)}
                role="button"
                tabIndex={0}
                aria-label={`${node.title}，回车编辑，方向键微调，Delete 删除`}
              >
                {isEditing ? (
                  <div className="cv-edit" onPointerDown={(e) => e.stopPropagation()}>
                    <input
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      aria-label="节点标题"
                      autoFocus
                    />
                    <input
                      value={draftBody}
                      onChange={(e) => setDraftBody(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveEdit()
                        if (e.key === 'Escape') setEditingId(null)
                      }}
                      aria-label="节点内容"
                    />
                    <div className="cv-edit-actions">
                      <button type="button" onClick={saveEdit}>
                        完成
                      </button>
                    </div>
                  </div>
                ) : node.kind === 'cell' ? (
                  <>
                    <span className="cv-node-title">{node.title}</span>
                    <div className="cv-cells">
                      {node.body.split('·').map((part, idx) => (
                        <span key={idx} className={idx === 0 ? 'is-on' : undefined}>
                          {part.trim()}
                        </span>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <b className="cv-node-title">{node.title}</b>
                    {node.body && <p>{node.body}</p>}
                  </>
                )}
              </div>
            )
          })}

          {nodes.length === 0 && (
            <div className="cv-empty">
              <b>画板为空</b>
              <p>从上方插入节点、数组或便签。</p>
            </div>
          )}
        </div>

        {tool === 'connect' && (
          <div className="cv-mode-badge">
            {connectFrom ? '点击目标节点完成连线' : '点击起点节点'}
          </div>
        )}

        <div className="cv-zoom">
          <button
            type="button"
            aria-label="缩小画布"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
          >
            <ZoomOutIcon size={13} />
          </button>
          <button
            type="button"
            className="cv-zoom-val num"
            aria-label="重置缩放为 100%"
            onClick={() => setZoom(1)}
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            aria-label="放大画布"
            onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.1).toFixed(2))))}
          >
            <ZoomInIcon size={13} />
          </button>
          <button
            type="button"
            aria-label="归位视图"
            onClick={() => {
              setZoom(1)
              setPan({ x: 0, y: 0 })
            }}
          >
            <ResetViewIcon size={13} />
          </button>
        </div>
      </div>
    </section>
  )
}
