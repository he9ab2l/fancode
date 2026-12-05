import { useCallback, useEffect, useRef, useState } from 'react'
import { Menu, Select } from './ui'
import Panel from './Panel'
import type { CanvasBoard, CanvasEdge, CanvasNode, CanvasStroke } from '../lib/data'
import { stampId } from '../lib/state-ops'
import {
  CopyIcon,
  EraserIcon,
  ExpandIcon,
  GroupIcon,
  HandIcon,
  LayersIcon,
  PenIcon,
  PlusIcon,
  PointerIcon,
  RedoIcon,
  ResetViewIcon,
  TrashIcon,
  UndoIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from './Icons'

type Tool = 'select' | 'hand' | 'pen' | 'eraser' | 'arrow' | 'line'

interface Snapshot {
  nodes: CanvasNode[]
  edges: CanvasEdge[]
  strokes: CanvasStroke[]
}

export default function ThinkingCanvas({
  boards,
  activeBoard,
  expanded,
  onToggleExpand,
  onSelectBoard,
  onCreateBoard,
  onDuplicateBoard,
  onDeleteBoard,
  onSaveSnapshot,
  onRestoreSnapshot,
  onUpdate,
}: {
  boards: CanvasBoard[]
  activeBoard: CanvasBoard
  expanded?: boolean
  onToggleExpand?: () => void
  onSelectBoard: (boardId: string) => void
  onCreateBoard: (name: string) => void
  onDuplicateBoard: (boardId: string) => void
  onDeleteBoard: (boardId: string) => void
  onSaveSnapshot: (boardId: string) => void
  onRestoreSnapshot: (boardId: string, idx: number) => void
  onUpdate: (patch: { nodes?: CanvasNode[]; edges?: CanvasEdge[]; strokes?: CanvasStroke[] }) => void
}) {
  const { nodes, edges, strokes } = activeBoard

  const [tool, setTool] = useState<Tool>('select')
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [showGrid, setShowGrid] = useState(true)
  const [selectedIds, setSelectedIds] = useState<string[]>(nodes[0]?.id ? [nodes[0].id] : [])
  const [connectFrom, setConnectFrom] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draftTitle, setDraftTitle] = useState('')
  const [draftBody, setDraftBody] = useState('')
  const [clipboard, setClipboard] = useState<CanvasNode[]>([])
  const [layersOpen, setLayersOpen] = useState(false)
  const [history, setHistory] = useState<Snapshot[]>([])
  const [redoStack, setRedoStack] = useState<Snapshot[]>([])
  const [liveStroke, setLiveStroke] = useState<{ x: number; y: number }[] | null>(null)

  const surfaceRef = useRef<HTMLDivElement>(null)
  const imgInputRef = useRef<HTMLInputElement>(null)
  const dragRef = useRef<{ ids: string[]; startClientX: number; startClientY: number; orig: Map<string, { x: number; y: number }>; snap: Snapshot } | null>(null)
  const panRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null)
  const drawRef = useRef<{ points: { x: number; y: number }[] } | null>(null)
  const stateRef = useRef<Snapshot>({ nodes, edges, strokes })
  stateRef.current = { nodes, edges, strokes }

  useEffect(() => {
    setSelectedIds(nodes[0]?.id ? [nodes[0].id] : [])
    setConnectFrom(null)
    setEditingId(null)
    setHistory([])
    setRedoStack([])
  }, [activeBoard.id])

  useEffect(() => {
    const el = surfaceRef.current
    const visible = nodes.filter((n) => !n.hidden)
    if (!el || !visible.length) return
    const minX = Math.min(...visible.map((n) => n.x))
    const minY = Math.min(...visible.map((n) => n.y))
    const maxX = Math.max(...visible.map((n) => n.x + n.w))
    const maxY = Math.max(...visible.map((n) => n.y + n.h))
    const pad = 20
    const fit = Math.max(
      0.8,
      Math.min(1, (el.clientWidth - pad * 2) / Math.max(maxX - minX, 1), (el.clientHeight - pad * 2) / Math.max(maxY - minY, 1)),
    )
    // Below 0.8 the node text stops being readable. Anchor oversized boards top-left
    // so the first node is fully visible instead of cropping both edges.
    const x = (maxX - minX) * fit > el.clientWidth - pad * 2 ? pad - minX * fit : (el.clientWidth - (maxX - minX) * fit) / 2 - minX * fit
    const y = (maxY - minY) * fit > el.clientHeight - pad * 2 ? pad - minY * fit : (el.clientHeight - (maxY - minY) * fit) / 2 - minY * fit
    const frame = requestAnimationFrame(() => {
      setZoom(fit)
      setPan({ x: Math.round(x), y: Math.round(y) })
    })
    return () => cancelAnimationFrame(frame)
    // Fit once per board; later edits must not move the user's view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeBoard.id])

  const commit = useCallback(
    (next: Partial<Snapshot>, recordHistory = true) => {
      if (recordHistory) {
        setHistory((h) => [...h.slice(-19), stateRef.current])
        setRedoStack([])
      }
      onUpdate(next)
    },
    [onUpdate],
  )

  const undo = useCallback(() => {
    setHistory((h) => {
      if (!h.length) return h
      const prev = h[h.length - 1]
      setRedoStack((r) => [...r, stateRef.current])
      onUpdate(prev)
      return h.slice(0, -1)
    })
  }, [onUpdate])

  const redo = useCallback(() => {
    setRedoStack((r) => {
      if (!r.length) return r
      const next = r[r.length - 1]
      setHistory((h) => [...h, stateRef.current])
      onUpdate(next)
      return r.slice(0, -1)
    })
  }, [onUpdate])

  const toWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = surfaceRef.current?.getBoundingClientRect()
      if (!rect) return { x: 0, y: 0 }
      return {
        x: Math.round((clientX - rect.left - pan.x) / zoom),
        y: Math.round((clientY - rect.top - pan.y) / zoom),
      }
    },
    [pan.x, pan.y, zoom],
  )

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (dragRef.current) {
        const d = dragRef.current
        const dx = (e.clientX - d.startClientX) / zoom
        const dy = (e.clientY - d.startClientY) / zoom
        const nextNodes = stateRef.current.nodes.map((n) => {
          const orig = d.orig.get(n.id)
          return orig ? { ...n, x: Math.round(orig.x + dx), y: Math.round(orig.y + dy) } : n
        })
        onUpdate({ nodes: nextNodes })
      } else if (panRef.current) {
        const p = panRef.current
        setPan({ x: p.px + (e.clientX - p.x), y: p.py + (e.clientY - p.y) })
      } else if (drawRef.current) {
        const pt = toWorld(e.clientX, e.clientY)
        drawRef.current.points.push(pt)
        setLiveStroke([...drawRef.current.points])
      }
    }

    const onUp = () => {
      if (dragRef.current) {
        const moved = JSON.stringify(dragRef.current.snap.nodes) !== JSON.stringify(stateRef.current.nodes)
        if (moved) {
          setHistory((h) => [...h.slice(-19), dragRef.current!.snap])
          setRedoStack([])
        }
      }
      if (drawRef.current && drawRef.current.points.length > 1) {
        const stroke: CanvasStroke = { id: `st-${Date.now()}`, points: drawRef.current.points }
        commit({ strokes: [...stateRef.current.strokes, stroke] })
      }
      dragRef.current = null
      panRef.current = null
      drawRef.current = null
      setLiveStroke(null)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [onUpdate, commit, toWorld, zoom])

  const startDrag = (e: React.PointerEvent, node: CanvasNode) => {
    if (editingId === node.id || tool === 'pen') return
    e.stopPropagation()

    if (tool === 'eraser') {
      commit({
        nodes: nodes.filter((n) => n.id !== node.id),
        edges: edges.filter((ed) => ed.from !== node.id && ed.to !== node.id),
      })
      setSelectedIds((prev) => prev.filter((id) => id !== node.id))
      return
    }

    if (tool === 'arrow' || tool === 'line') {
      if (!connectFrom) {
        setConnectFrom(node.id)
        setSelectedIds([node.id])
      } else if (connectFrom !== node.id) {
        const edge: CanvasEdge = {
          id: `e-${Date.now()}`,
          from: connectFrom,
          to: node.id,
          kind: tool === 'arrow' ? 'arrow' : 'line',
        }
        commit({ edges: [...edges, edge] })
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

    let nextSelected: string[]
    if (e.shiftKey) {
      nextSelected = selectedIds.includes(node.id)
        ? selectedIds.filter((id) => id !== node.id)
        : [...selectedIds, node.id]
    } else if (node.groupId) {
      nextSelected = nodes.filter((n) => n.groupId === node.groupId).map((n) => n.id)
    } else {
      nextSelected = selectedIds.includes(node.id) ? selectedIds : [node.id]
    }
    setSelectedIds(nextSelected)

    const orig = new Map<string, { x: number; y: number }>()
    for (const id of nextSelected) {
      const target = nodes.find((n) => n.id === id)
      if (target) orig.set(id, { x: target.x, y: target.y })
    }
    dragRef.current = {
      ids: nextSelected,
      startClientX: e.clientX,
      startClientY: e.clientY,
      orig,
      snap: stateRef.current,
    }
  }

  const startSurfacePointer = (e: React.PointerEvent) => {
    if (e.button !== 0 || editingId) return
    if (tool === 'pen') {
      const pt = toWorld(e.clientX, e.clientY)
      drawRef.current = { points: [pt] }
      setLiveStroke([pt])
      return
    }
    setSelectedIds([])
    setConnectFrom(null)
    panRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }
  }

  const addSingleNode = (kind: CanvasNode['kind']) => {
    const id = `n-${Date.now()}`
    const offset = (nodes.length % 5) * 20
    const tpl: Record<CanvasNode['kind'], { w: number; h: number; title: string; body: string; tone: CanvasNode['tone'] }> = {
      box: { w: 148, h: 60, title: '矩形节点', body: '双击编辑', tone: 'plain' },
      circle: { w: 108, h: 52, title: '圆形节点', body: 'val', tone: 'accent' },
      text: { w: 148, h: 42, title: '说明文字', body: '双击修改内容', tone: 'plain' },
      note: { w: 186, h: 68, title: '便签', body: '记录边界或思路', tone: 'warn' },
      cell: { w: 184, h: 64, title: '数组', body: '0 · 1 · 2 · 3', tone: 'accent' },
      image: { w: 180, h: 110, title: '截图占位', body: '图片资源', tone: 'plain' },
    }
    const created: CanvasNode = {
      id,
      x: Math.round((44 - pan.x) / zoom) + offset,
      y: Math.round((44 - pan.y) / zoom) + offset,
      kind,
      ...tpl[kind],
    }
    commit({ nodes: [...nodes, created] })
    setSelectedIds([id])
    setTool('select')
  }

  const insertPreset = (preset: 'flow' | 'mind' | 'array' | 'list' | 'tree' | 'graph' | 'stack') => {
    const base = Date.now()
    const bx = Math.round((32 - pan.x) / zoom)
    const by = Math.round((36 - pan.y) / zoom)
    let addN: CanvasNode[] = []
    let addE: CanvasEdge[] = []

    if (preset === 'flow') {
      addN = [
        { id: `f1-${base}`, x: bx, y: by, w: 120, h: 52, kind: 'box', title: '输入', body: '初始化', tone: 'plain' },
        { id: `f2-${base}`, x: bx + 170, y: by, w: 126, h: 52, kind: 'box', title: '条件判定', body: '判断分支', tone: 'accent' },
        { id: `f3-${base}`, x: bx + 346, y: by, w: 120, h: 52, kind: 'box', title: '输出', body: '返回答案', tone: 'ok' },
      ]
      addE = [
        { id: `fe1-${base}`, from: `f1-${base}`, to: `f2-${base}`, kind: 'arrow' },
        { id: `fe2-${base}`, from: `f2-${base}`, to: `f3-${base}`, kind: 'arrow', label: '满足' },
      ]
    } else if (preset === 'mind') {
      addN = [
        { id: `m0-${base}`, x: bx, y: by + 44, w: 132, h: 54, kind: 'box', title: '核心思路', body: '问题拆解', tone: 'accent' },
        { id: `m1-${base}`, x: bx + 188, y: by, w: 140, h: 48, kind: 'box', title: '边界条件', body: '空 / 单元素', tone: 'warn' },
        { id: `m2-${base}`, x: bx + 188, y: by + 84, w: 140, h: 48, kind: 'box', title: '复杂度', body: '时间与空间', tone: 'ok' },
      ]
      addE = [
        { id: `me1-${base}`, from: `m0-${base}`, to: `m1-${base}`, kind: 'line' },
        { id: `me2-${base}`, from: `m0-${base}`, to: `m2-${base}`, kind: 'line' },
      ]
    } else if (preset === 'array') {
      addN = [{ id: `a1-${base}`, x: bx, y: by, w: 210, h: 66, kind: 'cell', title: '数组结构 [0..4]', body: '2 · 7 · 11 · 15 · 19', tone: 'accent' }]
    } else if (preset === 'list') {
      addN = [
        { id: `l1-${base}`, x: bx, y: by, w: 96, h: 52, kind: 'box', title: 'Node(1)', body: 'head', tone: 'accent' },
        { id: `l2-${base}`, x: bx + 140, y: by, w: 96, h: 52, kind: 'box', title: 'Node(2)', body: 'next', tone: 'plain' },
        { id: `l3-${base}`, x: bx + 280, y: by, w: 96, h: 52, kind: 'box', title: 'nullptr', body: 'tail', tone: 'plain' },
      ]
      addE = [
        { id: `le1-${base}`, from: `l1-${base}`, to: `l2-${base}`, kind: 'arrow' },
        { id: `le2-${base}`, from: `l2-${base}`, to: `l3-${base}`, kind: 'arrow' },
      ]
    } else if (preset === 'tree') {
      addN = [
        { id: `t1-${base}`, x: bx + 110, y: by, w: 92, h: 48, kind: 'circle', title: 'Root(1)', body: '', tone: 'accent' },
        { id: `t2-${base}`, x: bx + 20, y: by + 88, w: 92, h: 48, kind: 'circle', title: 'Left(2)', body: '', tone: 'plain' },
        { id: `t3-${base}`, x: bx + 200, y: by + 88, w: 92, h: 48, kind: 'circle', title: 'Right(3)', body: '', tone: 'plain' },
      ]
      addE = [
        { id: `te1-${base}`, from: `t1-${base}`, to: `t2-${base}`, kind: 'line' },
        { id: `te2-${base}`, from: `t1-${base}`, to: `t3-${base}`, kind: 'line' },
      ]
    } else if (preset === 'graph') {
      addN = [
        { id: `g1-${base}`, x: bx, y: by + 30, w: 84, h: 46, kind: 'circle', title: 'V0', body: '', tone: 'accent' },
        { id: `g2-${base}`, x: bx + 140, y: by, w: 84, h: 46, kind: 'circle', title: 'V1', body: '', tone: 'plain' },
        { id: `g3-${base}`, x: bx + 140, y: by + 74, w: 84, h: 46, kind: 'circle', title: 'V2', body: '', tone: 'plain' },
      ]
      addE = [
        { id: `ge1-${base}`, from: `g1-${base}`, to: `g2-${base}`, kind: 'arrow' },
        { id: `ge2-${base}`, from: `g1-${base}`, to: `g3-${base}`, kind: 'arrow' },
        { id: `ge3-${base}`, from: `g2-${base}`, to: `g3-${base}`, kind: 'line' },
      ]
    } else {
      addN = [{ id: `sq-${base}`, x: bx, y: by, w: 180, h: 66, kind: 'cell', title: '栈 / 队列结构', body: 'front · a · b · rear', tone: 'ok' }]
    }

    commit({ nodes: [...nodes, ...addN], edges: [...edges, ...addE] })
    setSelectedIds(addN.map((n) => n.id))
    setTool('select')
  }

  const removeSelected = () => {
    if (!selectedIds.length) return
    const sel = new Set(selectedIds)
    commit({
      nodes: nodes.filter((n) => !sel.has(n.id)),
      edges: edges.filter((e) => !sel.has(e.from) && !sel.has(e.to)),
    })
    setSelectedIds([])
  }

  const copySelected = () => {
    const picked = nodes.filter((n) => selectedIds.includes(n.id))
    if (picked.length) setClipboard(picked)
  }

  const pasteClipboard = () => {
    if (!clipboard.length) return
    const now = Date.now()
    const clones = clipboard.map((n, idx) => ({
      ...n,
      id: `n-${now}-${idx}`,
      x: n.x + 24,
      y: n.y + 24,
      groupId: undefined,
    }))
    commit({ nodes: [...nodes, ...clones] })
    setSelectedIds(clones.map((c) => c.id))
  }

  const groupSelected = () => {
    if (selectedIds.length < 2) return
    const gid = `grp-${Date.now()}`
    commit({
      nodes: nodes.map((n) => (selectedIds.includes(n.id) ? { ...n, groupId: gid } : n)),
    })
  }

  const alignSelected = (axis: 'left' | 'top') => {
    if (selectedIds.length < 2) return
    const picked = nodes.filter((n) => selectedIds.includes(n.id))
    const targetVal = axis === 'left' ? Math.min(...picked.map((p) => p.x)) : Math.min(...picked.map((p) => p.y))
    commit({
      nodes: nodes.map((n) =>
        selectedIds.includes(n.id)
          ? { ...n, x: axis === 'left' ? targetVal : n.x, y: axis === 'top' ? targetVal : n.y }
          : n,
      ),
    })
  }

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, [contenteditable="true"]')) return
      const item = Array.from(event.clipboardData?.items ?? []).find((i) => i.type.startsWith('image/'))
      const file = item?.getAsFile()
      if (!file) return
      event.preventDefault()
      const reader = new FileReader()
      reader.onload = () => {
        const el = surfaceRef.current
        const id = stampId('img')
        const w = 220
        const h = 140
        const x = el ? Math.max(0, (el.clientWidth / 2 - pan.x) / zoom - w / 2) : 40
        const y = el ? Math.max(0, (el.clientHeight / 2 - pan.y) / zoom - h / 2) : 40
        const node: CanvasNode = {
          id,
          x,
          y,
          w,
          h,
          kind: 'image',
          title: '粘贴截图',
          body: '',
          imageUrl: String(reader.result),
        }
        commit({ nodes: [...stateRef.current.nodes, node] })
        setSelectedIds([id])
      }
      reader.readAsDataURL(file)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [commit, pan.x, pan.y, zoom])

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const id = stampId('img')
      const node: CanvasNode = {
        id,
        x: 40,
        y: 40,
        w: 220,
        h: 140,
        kind: 'image',
        title: file.name,
        body: '',
        imageUrl: String(reader.result),
      }
      commit({ nodes: [...stateRef.current.nodes, node] })
      setSelectedIds([id])
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const exportBoardSvg = () => {
    const rects = nodes
      .filter((n) => !n.hidden)
      .map(
        (n) =>
          `<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="${n.kind === 'circle' ? 26 : 8}" fill="#ffffff" stroke="#cbd5e1"/><text x="${n.x + 10}" y="${n.y + 22}" font-size="12" font-family="sans-serif" fill="#0d0e11">${n.title}</text><text x="${n.x + 10}" y="${n.y + 40}" font-size="11" font-family="monospace" fill="#5a5e69">${n.body}</text>`,
      )
      .join('')
    const paths = strokes
      .map((st) => {
        const d = st.points.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ')
        return `<path d="${d}" fill="none" stroke="#0066ff" stroke-width="2" stroke-linecap="round"/>`
      })
      .join('')
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="600" viewBox="0 0 960 600"><rect width="960" height="600" fill="#ffffff"/>${rects}${paths}</svg>`
    const blob = new Blob([svg], { type: 'image/svg+xml' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${activeBoard.name}.svg`
    a.click()
    URL.revokeObjectURL(url)
  }

  const openEdit = (node: CanvasNode) => {
    setEditingId(node.id)
    setDraftTitle(node.title)
    setDraftBody(node.body)
  }

  const saveEdit = () => {
    if (!editingId) return
    commit({
      nodes: nodes.map((n) => (n.id === editingId ? { ...n, title: draftTitle.trim() || n.title, body: draftBody } : n)),
    })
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
      commit({
        nodes: nodes.map((n) => (selectedIds.includes(n.id) ? { ...n, x: n.x + dx, y: n.y + dy } : n)),
      })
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

  const strokeToPath = (pts: { x: number; y: number }[]) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ')

  return (
    <Panel className="cv-pane" role="region" aria-label="思维画板">
      <input ref={imgInputRef} type="file" accept="image/*" aria-label="上传画板图片" className="sr-only" onChange={handleImageFile} />

      <div className="cv-bar">
        <Select
          aria-label="切换画板"
          size="sm"
          value={activeBoard.id}
          onValueChange={onSelectBoard}
          items={boards.map((b) => ({ value: b.id, label: b.name }))}
        />

        <div className="cv-group" role="group" aria-label="画板绘图工具">
          <button type="button" className={`cv-btn${tool === 'select' ? ' is-active' : ''}`} aria-label="选择工具" onClick={() => setTool('select')}>
            <PointerIcon size={13} />
          </button>
          <button type="button" className={`cv-btn${tool === 'hand' ? ' is-active' : ''}`} aria-label="平移画布" onClick={() => setTool('hand')}>
            <HandIcon size={13} />
          </button>
          <button type="button" className={`cv-btn${tool === 'pen' ? ' is-active' : ''}`} aria-label="自由手绘" onClick={() => setTool('pen')}>
            <PenIcon size={13} />
          </button>
          <button type="button" className={`cv-btn${tool === 'eraser' ? ' is-active' : ''}`} aria-label="橡皮擦" onClick={() => setTool('eraser')}>
            <EraserIcon size={13} />
          </button>
          <button
            type="button"
            className={`cv-textbtn${tool === 'arrow' ? ' is-active' : ''}`}
            onClick={() => {
              setTool(tool === 'arrow' ? 'select' : 'arrow')
              setConnectFrom(null)
            }}
          >
            箭头
          </button>
          <button
            type="button"
            className={`cv-textbtn${tool === 'line' ? ' is-active' : ''}`}
            onClick={() => {
              setTool(tool === 'line' ? 'select' : 'line')
              setConnectFrom(null)
            }}
          >
            连线
          </button>
        </div>

        <span className="cv-sep" aria-hidden="true" />

        <div className="cv-group" role="group" aria-label="图形与结构">
          <button type="button" className="cv-textbtn" onClick={() => addSingleNode('box')}>
            <PlusIcon size={11} /> 节点
          </button>
          <button type="button" className="cv-textbtn" onClick={() => addSingleNode('note')}>
            便签
          </button>
          <Menu
            aria-label="插入算法数据结构"
            icon={<span className="cv-menu-lbl">结构</span>}
            items={[
              { label: '数组结构', onSelect: () => insertPreset('array') },
              { label: '链表结构', onSelect: () => insertPreset('list') },
              { label: '二叉树', onSelect: () => insertPreset('tree') },
              { label: '图结构', onSelect: () => insertPreset('graph') },
              { label: '栈与队列', onSelect: () => insertPreset('stack') },
              'separator',
              { label: '流程图', onSelect: () => insertPreset('flow') },
              { label: '思维导图', onSelect: () => insertPreset('mind') },
              'separator',
              { label: '插入圆形', onSelect: () => addSingleNode('circle') },
              { label: '插入文字', onSelect: () => addSingleNode('text') },
              { label: '插入图片 / 截图', onSelect: () => imgInputRef.current?.click() },
            ]}
          />
        </div>

        <div className="cv-bar-end">
          <button type="button" className="cv-btn" aria-label="撤销" disabled={!history.length} onClick={undo}>
            <UndoIcon size={13} />
          </button>
          <button type="button" className="cv-btn" aria-label="重做" disabled={!redoStack.length} onClick={redo}>
            <RedoIcon size={13} />
          </button>
          <button type="button" className="cv-btn" aria-label="图层管理" onClick={() => setLayersOpen((v) => !v)}>
            <LayersIcon size={13} />
          </button>
          <Menu
            aria-label="画板管理"
            items={[
              { label: '新建画板', onSelect: () => onCreateBoard(`思路画板 ${boards.length + 1}`) },
              { label: '复制当前画板', onSelect: () => onDuplicateBoard(activeBoard.id) },
              { label: '保存历史快照', onSelect: () => onSaveSnapshot(activeBoard.id) },
              ...(activeBoard.historySnapshots.length
                ? [{ label: `恢复快照 (${activeBoard.historySnapshots[0].savedAt})`, onSelect: () => onRestoreSnapshot(activeBoard.id, 0) }]
                : []),
              'separator',
              { label: showGrid ? '隐藏点阵网格' : '显示点阵网格', onSelect: () => setShowGrid((v) => !v) },
              { label: '复制选中元素', onSelect: copySelected, disabled: !selectedIds.length },
              { label: '粘贴元素', onSelect: pasteClipboard, disabled: !clipboard.length },
              { label: '组合选中节点', onSelect: groupSelected, disabled: selectedIds.length < 2 },
              { label: '左对齐选中', onSelect: () => alignSelected('left'), disabled: selectedIds.length < 2 },
              { label: '顶对齐选中', onSelect: () => alignSelected('top'), disabled: selectedIds.length < 2 },
              'separator',
              { label: '导出 SVG 图片', onSelect: exportBoardSvg },
              { label: '删除画板', destructive: true, disabled: boards.length <= 1, onSelect: () => onDeleteBoard(activeBoard.id) },
            ]}
          />
          {onToggleExpand && (
            <button
              type="button"
              className={`cv-btn${expanded ? ' is-active' : ''}`}
              aria-label={expanded ? '还原画板' : '放大画板'}
              onClick={onToggleExpand}
            >
              <ExpandIcon size={13} />
            </button>
          )}
        </div>
      </div>

      <div
        ref={surfaceRef}
        className={`cv-surface${showGrid ? ' has-grid' : ''}${tool === 'hand' ? ' is-hand' : tool === 'pen' ? ' is-pen' : ''}`}
        onPointerDown={startSurfacePointer}
      >
        <div className="cv-world" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}>
          <svg className="cv-edges" width="1600" height="1000" aria-hidden="true">
            <defs>
              <marker id="fc-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor" />
              </marker>
            </defs>

            {edges.map((edge) => {
              const from = nodes.find((n) => n.id === edge.from && !n.hidden)
              const to = nodes.find((n) => n.id === edge.to && !n.hidden)
              if (!from || !to) return null
              const x1 = from.x + from.w
              const y1 = from.y + from.h / 2
              const x2 = to.x
              const y2 = to.y + to.h / 2
              const cx = Math.max(24, Math.abs(x2 - x1) * 0.42)
              const mx = (x1 + x2) / 2
              const my = (y1 + y2) / 2 - 8
              return (
                <g key={edge.id}>
                  <path
                    d={`M${x1} ${y1} C${x1 + cx} ${y1}, ${x2 - cx} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeDasharray={edge.kind === 'dashed' ? '4 3' : undefined}
                    markerEnd={edge.kind !== 'line' ? 'url(#fc-arrow)' : undefined}
                  />
                  {edge.label && (
                    <g>
                      <rect x={mx - 28} y={my - 11} width={56} height={16} rx={4} className="cv-edge-bg" />
                      <text x={mx} y={my} textAnchor="middle" className="cv-edge-label">
                        {edge.label}
                      </text>
                    </g>
                  )}
                </g>
              )
            })}

            {strokes.map((st) => (
              <path
                key={st.id}
                d={strokeToPath(st.points)}
                fill="none"
                stroke={st.color ?? 'var(--accent)'}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="cv-stroke"
                onClick={(e) => {
                  if (tool === 'eraser') {
                    e.stopPropagation()
                    commit({ strokes: strokes.filter((x) => x.id !== st.id) })
                  }
                }}
              />
            ))}

            {liveStroke && (
              <path
                d={strokeToPath(liveStroke)}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>

          {nodes
            .filter((n) => !n.hidden)
            .map((node) => {
              const isSelected = selectedIds.includes(node.id)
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
                  onFocus={() => setSelectedIds([node.id])}
                  onKeyDown={(e) => onNodeKeyDown(e, node)}
                  role="button"
                  tabIndex={0}
                  aria-label={`${node.title}，回车编辑，方向键微调，Delete 删除`}
                >
                  {isEditing ? (
                    <div className="cv-edit" onPointerDown={(e) => e.stopPropagation()}>
                      <input value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} aria-label="节点标题" autoFocus />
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
                  ) : node.kind === 'image' && node.imageUrl ? (
                    <img src={node.imageUrl} alt={node.title} className="cv-node-img" />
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
                  {node.groupId && <span className="cv-grp-tag" aria-hidden="true"><GroupIcon size={10} /></span>}
                </div>
              )
            })}

          {nodes.length === 0 && strokes.length === 0 && (
            <div className="cv-empty">
              <b>画板为空</b>
              <p>选择上方节点、手绘笔或「结构」预设开始推演。</p>
            </div>
          )}
        </div>

        {(tool === 'arrow' || tool === 'line') && (
          <div className="cv-mode-badge">{connectFrom ? '点击目标节点完成连接' : '点击起点节点'}</div>
        )}

        {layersOpen && (
          <Panel className="cv-layers" onPointerDown={(e) => e.stopPropagation()}>
            <div className="cv-layers-head">
              <b>图层 ({nodes.length})</b>
              <button type="button" onClick={() => setLayersOpen(false)}>关闭</button>
            </div>
            <div className="cv-layers-list">
              {nodes.map((n) => (
                <div className="cv-layer-row" key={n.id}>
                  <button
                    type="button"
                    className="truncate"
                    onClick={() => setSelectedIds([n.id])}
                  >
                    {n.title}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      commit({ nodes: nodes.map((x) => (x.id === n.id ? { ...x, hidden: !x.hidden } : x)) })
                    }
                  >
                    {n.hidden ? '显示' : '隐藏'}
                  </button>
                  <button
                    type="button"
                    aria-label={`删除 ${n.title}`}
                    onClick={() => commit({ nodes: nodes.filter((x) => x.id !== n.id) })}
                  >
                    <TrashIcon size={12} />
                  </button>
                </div>
              ))}
            </div>
          </Panel>
        )}

        {selectedIds.length > 0 && (
          <div className="cv-sel-bar" onPointerDown={(e) => e.stopPropagation()}>
            <span>已选 {selectedIds.length} 项</span>
            <button type="button" aria-label="复制选中" onClick={copySelected}>
              <CopyIcon size={12} />
            </button>
            {selectedIds.length > 1 && (
              <button type="button" aria-label="组合选中" onClick={groupSelected}>
                <GroupIcon size={12} />
              </button>
            )}
            <button type="button" aria-label="删除选中" onClick={removeSelected}>
              <TrashIcon size={12} />
            </button>
          </div>
        )}

        <div className="cv-zoom">
          <button type="button" aria-label="缩小画布" onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}>
            <ZoomOutIcon size={13} />
          </button>
          <button type="button" className="cv-zoom-val num" aria-label="重置缩放为 100%" onClick={() => setZoom(1)}>
            {Math.round(zoom * 100)}%
          </button>
          <button type="button" aria-label="放大画布" onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.1).toFixed(2))))}>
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
    </Panel>
  )
}
