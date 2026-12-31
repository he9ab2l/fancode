import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Copy, History, Maximize2, Minimize2, Plus, Save, Trash2 } from 'lucide-react'
import { useConfigStore } from '../stores/useConfigStore'
import type { CanvasBoard } from '../types/domain'
import ErrorBoundary from './ErrorBoundary'
import { Button, ConfirmDialog, Input, Select } from './ui'

const isTestEnv = import.meta.env.MODE === 'test'

const EXCALIDRAW_UI_OPTIONS = {
  canvasActions: {
    loadScene: false,
    export: { saveFileToDisk: true },
    saveAsImage: true,
    toggleTheme: false,
  },
}

type ExcalidrawModule = typeof import('@excalidraw/excalidraw')

let excalidrawPromise: Promise<ExcalidrawModule> | null = null

function loadExcalidraw(): Promise<ExcalidrawModule> {
  if (!excalidrawPromise) {
    excalidrawPromise = Promise.all([
      import('@excalidraw/excalidraw'),
      import('@excalidraw/excalidraw/index.css'),
    ])
      .then(([mod]) => mod)
      .catch((err) => {
        excalidrawPromise = null
        throw err
      })
  }
  return excalidrawPromise
}

function seedBoardToElements(board: CanvasBoard, mod: ExcalidrawModule) {
  if (board.sceneData) {
    try {
      const parsed = JSON.parse(board.sceneData) as { elements?: unknown[] }
      if (Array.isArray(parsed.elements)) return parsed.elements
    } catch {
      // ignore corrupted sceneData and fall back to seed nodes
    }
  }
  if (!board.nodes.length) return []
  const skeletons = board.nodes.map((n) => ({
    type: n.kind === 'circle' ? ('ellipse' as const) : ('rectangle' as const),
    x: n.x,
    y: n.y,
    width: Math.max(n.w, 120),
    height: Math.max(n.h, 54),
    label: {
      text: n.body ? `${n.title}\n${n.body}` : n.title,
    },
  }))
  return mod.convertToExcalidrawElements(skeletons)
}

const ExcalidrawBoard = memo(function ExcalidrawBoard({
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
  onUpdateScene,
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
  onUpdateScene: (sceneData: string) => void
}) {
  const resolvedTheme = useConfigStore((s) => s.resolvedTheme)
  const [excalidrawMod, setExcalidrawMod] = useState<ExcalidrawModule | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [retrySeed, setRetrySeed] = useState(0)
  const apiRef = useRef<{ scrollToContent: (target?: unknown, opts?: Record<string, unknown>) => void } | null>(null)
  const fittedKeyRef = useRef<string | null>(null)

  const [creating, setCreating] = useState(false)
  const [draftName, setDraftName] = useState('')
  const [showHistory, setShowHistory] = useState(false)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)

  const lastSerializedRef = useRef<string>(activeBoard.sceneData ?? '')
  const pendingSceneRef = useRef<string | null>(null)
  const saveTimerRef = useRef<number | null>(null)
  const onUpdateSceneRef = useRef(onUpdateScene)
  onUpdateSceneRef.current = onUpdateScene

  const boardMountKey = `${activeBoard.id}-${activeBoard.revision ?? 0}`

  useEffect(() => {
    if (isTestEnv) return
    let active = true
    setLoadError(null)
    void loadExcalidraw()
      .then((mod) => {
        if (active) setExcalidrawMod(mod)
      })
      .catch((err) => {
        if (active) setLoadError(err instanceof Error ? err.message : '画板加载失败')
      })
    return () => {
      active = false
    }
  }, [retrySeed])

  useEffect(() => {
    lastSerializedRef.current = activeBoard.sceneData ?? ''
    pendingSceneRef.current = null
  }, [boardMountKey])

  const flushPendingSave = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
    const pending = pendingSceneRef.current
    if (pending !== null && pending !== lastSerializedRef.current) {
      lastSerializedRef.current = pending
      pendingSceneRef.current = null
      onUpdateSceneRef.current(pending)
    }
  }, [])

  useEffect(() => {
    return () => {
      flushPendingSave()
    }
  }, [boardMountKey, flushPendingSave])

  const handleSceneChange = useCallback((elements: readonly unknown[]) => {
    const serialized = JSON.stringify({ elements })
    if (serialized === lastSerializedRef.current) return
    pendingSceneRef.current = serialized
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current)
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null
      if (pendingSceneRef.current && pendingSceneRef.current !== lastSerializedRef.current) {
        lastSerializedRef.current = pendingSceneRef.current
        const payload = pendingSceneRef.current
        pendingSceneRef.current = null
        onUpdateSceneRef.current(payload)
      }
    }, 320)
  }, [])

  const handleCreate = () => {
    onCreateBoard(draftName.trim() || `画板 ${boards.length + 1}`)
    setDraftName('')
    setCreating(false)
  }

  const ExcalidrawComp = excalidrawMod?.Excalidraw

  // 仅在切换画板或恢复快照（boardMountKey 变化）时解析初始场景，避免每次父组件重渲染重复 JSON.parse
  const initialElements = useMemo(() => {
    if (!excalidrawMod) return []
    return seedBoardToElements(activeBoard, excalidrawMod)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardMountKey, excalidrawMod])

  const initialData = useMemo(
    () => ({
      elements: initialElements as never,
      appState: {
        viewBackgroundColor: resolvedTheme === 'dark' ? '#121316' : '#ffffff',
      },
    }),
    [initialElements, resolvedTheme],
  )

  const handleExcalidrawAPI = useCallback((api: unknown) => {
    apiRef.current = api as never
  }, [])

  const boardSelectItems = useMemo(
    () => boards.map((b) => ({ value: b.id, label: b.name })),
    [boards],
  )

  useEffect(() => {
    if (isTestEnv || !excalidrawMod || !initialElements.length) return
    if (fittedKeyRef.current === boardMountKey) return
    const timer = window.setTimeout(() => {
      if (apiRef.current) {
        fittedKeyRef.current = boardMountKey
        apiRef.current.scrollToContent(undefined, {
          fitToViewport: true,
          viewportZoomFactor: 0.78,
          animate: false,
        })
      }
    }, 90)
    return () => window.clearTimeout(timer)
  }, [boardMountKey, excalidrawMod, initialElements.length])

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--surface)]">
      {/* Compact Header Toolbar */}
      <div className="flex h-9 shrink-0 items-center justify-between gap-1.5 border-b border-[var(--line)] px-2.5">
        <div className="flex items-center gap-1">
          <Select
            aria-label="选择画板"
            size="xs"
            value={activeBoard.id}
            onValueChange={(id) => {
              flushPendingSave()
              onSelectBoard(id)
            }}
            items={boardSelectItems}
          />
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="新建画板"
            title="新建画板"
            onClick={() => setCreating((v) => !v)}
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="复制当前画板"
            title="复制当前画板"
            onClick={() => {
              flushPendingSave()
              onDuplicateBoard(activeBoard.id)
            }}
          >
            <Copy className="h-3.5 w-3.5" />
          </Button>
          {boards.length > 1 && (
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="删除画板"
              title="删除画板"
              onClick={() => setConfirmDeleteOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5 text-[var(--muted)] hover:text-[var(--bad)]" />
            </Button>
          )}
        </div>

        <div className="flex items-center gap-1">
          <Button
            size="xs"
            variant="ghost"
            onClick={() => {
              flushPendingSave()
              onSaveSnapshot(activeBoard.id)
            }}
            title="保存画板快照"
          >
            <Save className="h-3 w-3" />
            <span>快照</span>
          </Button>
          <Button
            size="xs"
            variant={showHistory ? 'secondary' : 'ghost'}
            onClick={() => setShowHistory((v) => !v)}
            title="画板历史快照"
          >
            <History className="h-3 w-3" />
            <span className="num">{activeBoard.historySnapshots.length}</span>
          </Button>
          {onToggleExpand && (
            <Button
              size="icon-sm"
              variant={expanded ? 'secondary' : 'ghost'}
              aria-label={expanded ? '还原画板大小' : '放大画板'}
              onClick={onToggleExpand}
            >
              {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </Button>
          )}
        </div>
      </div>

      {creating && (
        <div className="flex items-center gap-1.5 border-b border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1.5">
          <Input
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            placeholder="新画板名称…"
            className="h-7 text-xs"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreate()
              if (e.key === 'Escape') setCreating(false)
            }}
          />
          <Button size="xs" variant="primary" onClick={handleCreate}>
            创建
          </Button>
        </div>
      )}

      {showHistory && (
        <div className="max-h-36 overflow-y-auto border-b border-[var(--line)] bg-[var(--bg)] p-2">
          {activeBoard.historySnapshots.length === 0 ? (
            <p className="py-2 text-center text-[length:var(--text-xs)] text-[var(--muted)]">暂无画板快照，点击「快照」保存当前进度。</p>
          ) : (
            <div className="space-y-1">
              {activeBoard.historySnapshots.map((snap, idx) => (
                <div
                  key={`${snap.savedAt}-${idx}`}
                  className="flex items-center justify-between rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[length:var(--text-xs)]"
                >
                  <span className="num text-[var(--ink-2)]">
                    快照 #{idx + 1} · {snap.savedAt}
                  </span>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      pendingSceneRef.current = null
                      onRestoreSnapshot(activeBoard.id, idx)
                      setShowHistory(false)
                    }}
                  >
                    恢复
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Excalidraw Canvas Surface */}
      <div className="fc-excalidraw relative min-h-0 flex-1">
        <ErrorBoundary compact title="画板渲染失败" description="Excalidraw 加载或渲染时遇到异常。">
          {isTestEnv ? (
            <div className="flex h-full items-center justify-center text-xs text-[var(--muted)]">
              Excalidraw 画板 ({activeBoard.name})
            </div>
          ) : loadError ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-4 text-center">
              <p className="text-[length:var(--text-xs)] text-[var(--muted)]">{loadError}</p>
              <Button size="xs" variant="outline" onClick={() => setRetrySeed((n) => n + 1)}>
                重新加载画板
              </Button>
            </div>
          ) : !ExcalidrawComp ? (
            <div className="flex h-full items-center justify-center text-[length:var(--text-xs)] text-[var(--muted)]">
              正在准备画板…
            </div>
          ) : (
            <ExcalidrawComp
              key={boardMountKey}
              excalidrawAPI={handleExcalidrawAPI}
              theme={resolvedTheme}
              langCode="zh-CN"
              initialData={initialData}
              onChange={handleSceneChange}
              UIOptions={EXCALIDRAW_UI_OPTIONS}
            />
          )}
        </ErrorBoundary>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title="删除画板"
        description={`确定删除画板「${activeBoard.name}」及其历史快照？此操作无法撤销。`}
        onConfirm={() => onDeleteBoard(activeBoard.id)}
      />
    </div>
  )
})

export default ExcalidrawBoard
