import { useCallback, useEffect, useRef, useState } from 'react'
import { Copy, History, Maximize2, Minimize2, Plus, Save, Trash2 } from 'lucide-react'
import type { CanvasBoard } from '../lib/data'
import { useConfigStore } from '../stores/useConfigStore'
import { Button, Input, Select } from './ui'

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

export default function ExcalidrawBoard({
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
      }, 320)
    },
    [onUpdateScene],
  )

  const handleCreate = () => {
    onCreateBoard(draftName.trim() || `画板 ${boards.length + 1}`)
    setDraftName('')
    setCreating(false)
  }

  const ExcalidrawComp = excalidrawMod?.Excalidraw
  const initialElements = excalidrawMod ? seedBoardToElements(activeBoard, excalidrawMod) : []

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
      {/* Compact Header Toolbar: h-9 (36px) to align across all workspace columns */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-1.5 border-b border-[var(--line)] px-2.5">
        <div className="flex items-center gap-1.5">
          <Select
            aria-label="选择画板"
            size="xs"
            value={activeBoard.id}
            onValueChange={onSelectBoard}
            items={boards.map((b) => ({ value: b.id, label: b.name }))}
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
            onClick={() => onDuplicateBoard(activeBoard.id)}
          >
            <Copy className="h-3.5 w-3.5" />
          </Button>
          {boards.length > 1 && (
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="删除画板"
              title="删除画板"
              onClick={() => onDeleteBoard(activeBoard.id)}
            >
              <Trash2 className="h-3.5 w-3.5 text-[var(--muted)] hover:text-[var(--bad)]" />
            </Button>
          )}
        </div>

        <div className="flex items-center gap-1">
          <Button
            size="xs"
            variant="ghost"
            onClick={() => onSaveSnapshot(activeBoard.id)}
            title="保存画板版本快照"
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
            <p className="py-2 text-center text-[12px] text-[var(--muted)]">暂无画板快照，点击右上角「快照」保存。</p>
          ) : (
            <div className="space-y-1">
              {activeBoard.historySnapshots.map((snap, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[12px]"
                >
                  <span className="num text-[var(--ink-2)]">快照 #{idx + 1} · {snap.savedAt}</span>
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
            加载 Excalidraw 画板…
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
                // 跟随主题，避免深色下切画板闪一块白板
                viewBackgroundColor: resolvedTheme === 'dark' ? '#111114' : '#ffffff',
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
}
