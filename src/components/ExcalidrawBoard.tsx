import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { History, Maximize2, Minimize2, MoreHorizontal, Plus, Save, X } from 'lucide-react'
import type { CanvasBoard } from '../lib/data'
import { useConfigStore } from '../stores/useConfigStore'
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
  Select,
} from './ui'

const isTestEnv = import.meta.env.MODE === 'test'

type ExcalidrawModule = typeof import('@excalidraw/excalidraw')

let excalidrawPromise: Promise<ExcalidrawModule> | null = null

function loadExcalidraw(): Promise<ExcalidrawModule> {
  if (!excalidrawPromise) {
    excalidrawPromise = Promise.all([
      import('@excalidraw/excalidraw'),
      import('@excalidraw/excalidraw/index.css'),
    ]).then(([mod]) => mod)
  }
  return excalidrawPromise
}

function seedBoardToElements(board: CanvasBoard, mod: ExcalidrawModule) {
  if (board.sceneData) {
    try {
      const parsed = JSON.parse(board.sceneData) as { elements?: unknown[] }
      if (Array.isArray(parsed.elements)) return parsed.elements
    } catch {
      // ignore corrupted sceneData and fallback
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
  onClose,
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
  onClose?: () => void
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
  const apiRef = useRef<{ scrollToContent: (target?: unknown, opts?: Record<string, unknown>) => void } | null>(null)
  const fittedBoardIdRef = useRef<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [draftName, setDraftName] = useState('')
  const [showHistory, setShowHistory] = useState(false)
  const lastSerializedRef = useRef<string>(activeBoard.sceneData ?? '')
  const saveTimerRef = useRef<number | null>(null)

  useEffect(() => {
    if (isTestEnv) return
    let active = true
    void loadExcalidraw().then((mod) => {
      if (active) setExcalidrawMod(mod)
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    lastSerializedRef.current = activeBoard.sceneData ?? ''
  }, [activeBoard.id, activeBoard.sceneData])

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current)
    }
  }, [])

  const handleSceneChange = useCallback(
    (elements: readonly unknown[]) => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = window.setTimeout(() => {
        const serialized = JSON.stringify({ elements })
        if (serialized !== lastSerializedRef.current) {
          lastSerializedRef.current = serialized
          onUpdateScene(serialized)
        }
      }, 360)
    },
    [onUpdateScene],
  )

  const handleCreate = () => {
    onCreateBoard(draftName.trim() || `画板 ${boards.length + 1}`)
    setDraftName('')
    setCreating(false)
  }

  const ExcalidrawComp = excalidrawMod?.Excalidraw
  const initialElements = useMemo(
    () => (excalidrawMod ? seedBoardToElements(activeBoard, excalidrawMod) : []),
    [excalidrawMod, activeBoard.id, activeBoard.sceneData, activeBoard.nodes],
  )

  useEffect(() => {
    if (isTestEnv || !excalidrawMod || !initialElements.length) return
    if (fittedBoardIdRef.current === activeBoard.id) return
    const timer = window.setTimeout(() => {
      if (apiRef.current) {
        fittedBoardIdRef.current = activeBoard.id
        apiRef.current.scrollToContent(undefined, {
          fitToViewport: true,
          viewportZoomFactor: 0.76,
          animate: false,
        })
      }
    }, 90)
    return () => window.clearTimeout(timer)
  }, [activeBoard.id, excalidrawMod, initialElements.length])

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--surface)]">
      {/* Unified h-11 Header Toolbar */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-1.5 border-b border-[var(--line)] px-2.5">
        <div className="flex min-w-0 items-center gap-1">
          <Select
            aria-label="选择画板"
            size="xs"
            value={activeBoard.id}
            onValueChange={onSelectBoard}
            items={boards.map((b) => ({ value: b.id, label: b.name }))}
            className="max-w-[160px]"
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
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon-sm" variant="ghost" aria-label="更多画板操作" title="更多操作">
                <MoreHorizontal className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onSelect={() => onDuplicateBoard(activeBoard.id)}>复制当前画板</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => onSaveSnapshot(activeBoard.id)}>保存快照</DropdownMenuItem>
              {boards.length > 1 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem destructive onSelect={() => onDeleteBoard(activeBoard.id)}>
                    删除画板
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="保存画板快照"
            title="保存快照"
            onClick={() => onSaveSnapshot(activeBoard.id)}
          >
            <Save className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="xs"
            variant={showHistory ? 'secondary' : 'ghost'}
            onClick={() => setShowHistory((v) => !v)}
            title="历史快照"
          >
            <History className="h-3 w-3" />
            <span className="num">{activeBoard.historySnapshots.length}</span>
          </Button>
          {onToggleExpand && (
            <Button
              size="icon-sm"
              variant={expanded ? 'secondary' : 'ghost'}
              aria-label={expanded ? '还原画板大小' : '放大画板'}
              title={expanded ? '还原' : '全屏'}
              onClick={onToggleExpand}
            >
              {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </Button>
          )}
          {onClose && (
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="关闭画板"
              title="关闭"
              onClick={onClose}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      {creating && (
        <div className="fc-dock-enter flex items-center gap-1.5 border-b border-[var(--line)] bg-[var(--surface-2)]/70 px-2.5 py-2">
          <Input
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            placeholder="画板名称…"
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
        <div className="fc-dock-enter max-h-36 overflow-y-auto overscroll-contain border-b border-[var(--line)] bg-[var(--bg)] p-2">
          {activeBoard.historySnapshots.length === 0 ? (
            <p className="py-2 text-center text-[12px] text-[var(--muted)]">暂无快照</p>
          ) : (
            <div className="space-y-1">
              {activeBoard.historySnapshots.map((snap, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[12px]"
                >
                  <span className="num text-[var(--ink-2)]">#{idx + 1} · {snap.savedAt}</span>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => {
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
        {isTestEnv ? (
          <div className="flex h-full items-center justify-center text-xs text-[var(--muted)]">
            Excalidraw 画板 ({activeBoard.name})
          </div>
        ) : !ExcalidrawComp ? (
          <div className="flex h-full items-center justify-center text-xs text-[var(--muted)]">
            加载画板…
          </div>
        ) : (
          <ExcalidrawComp
            key={`${activeBoard.id}-${activeBoard.updatedAt === '已恢复' ? 'restored' : 'live'}`}
            excalidrawAPI={(api) => {
              apiRef.current = api as never
            }}
            theme={resolvedTheme}
            langCode="zh-CN"
            initialData={{
              elements: initialElements as never,
              appState: {
                viewBackgroundColor: resolvedTheme === 'dark' ? '#121216' : '#ffffff',
              },
            }}
            onChange={(elements) => handleSceneChange(elements)}
            UIOptions={{
              canvasActions: {
                loadScene: false,
                export: { saveFileToDisk: true },
                saveAsImage: true,
                toggleTheme: false,
              },
            }}
          />
        )}
      </div>
    </div>
  )
})

export default ExcalidrawBoard
