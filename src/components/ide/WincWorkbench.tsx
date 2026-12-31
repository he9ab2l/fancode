import { useEffect, useRef, useState } from 'react'
import { Code2, FilePlus2, ListChecks, RotateCcw, X } from 'lucide-react'
import { cn } from '../../lib/utils'
import { useConfigStore } from '../../stores/useConfigStore'
import { useIdeStore } from '../../stores/useIdeStore'
import type { IdeTab } from '../../types/ide'
import { AiDrawer } from './AiDrawer'
import { CommandPaletteModal } from './CommandPaletteModal'
import { NewProblemModal } from './NewProblemModal'
import { RunnerDrawer } from './RunnerDrawer'
import { SettingsModal } from './SettingsModal'
import { TabPane } from './TabPane'
import { WincSidebar } from './WincSidebar'
import { WincStatusBar } from './WincStatusBar'
import { WincTabBar, useTabTitle } from './WincTabBar'

function SplitPaneHeader({
  tab,
  onClose,
}: {
  tab: IdeTab
  onClose: () => void
}) {
  const { title } = useTabTitle(tab)
  return (
    <div className="flex h-[28px] shrink-0 items-center justify-between border-b border-[var(--border)] bg-[var(--card)] px-2.5 text-[11.5px]">
      <span className="truncate font-medium text-[var(--muted)]">{title}</span>
      <button
        type="button"
        aria-label="关闭分栏"
        title="关闭分栏"
        onClick={onClose}
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

export function WincWorkbench() {
  const sidebarCollapsed = useConfigStore((s) => s.config.sidebarCollapsed)
  const sidebarWidth = useConfigStore((s) => s.config.sidebarWidth)
  const splitRatio = useConfigStore((s) => s.config.splitRatio)
  const updateConfig = useConfigStore((s) => s.updateConfig)

  const hydrate = useIdeStore((s) => s.hydrate)
  const openTabs = useIdeStore((s) => s.openTabs)
  const activeTabId = useIdeStore((s) => s.activeTabId)
  const splitTabId = useIdeStore((s) => s.splitTabId)
  const toggleSplitTab = useIdeStore((s) => s.toggleSplitTab)
  const createFile = useIdeStore((s) => s.createFile)
  const setPaletteOpen = useIdeStore((s) => s.setPaletteOpen)
  const setSettingsOpen = useIdeStore((s) => s.setSettingsOpen)
  const setAiOpen = useIdeStore((s) => s.setAiOpen)
  const pendingUndo = useIdeStore((s) => s.pendingUndo)
  const undoLastDelete = useIdeStore((s) => s.undoLastDelete)
  const dismissUndo = useIdeStore((s) => s.dismissUndo)

  const [newProblemOpen, setNewProblemOpen] = useState(false)
  const [draggingSplit, setDraggingSplit] = useState(false)
  const newProblemOpenRef = useRef(false)
  newProblemOpenRef.current = newProblemOpen

  const sidebarDragRef = useRef<{ startX: number; startW: number; currentW: number } | null>(null)
  const splitDragRef = useRef<{ containerLeft: number; containerWidth: number; currentRatio: number } | null>(null)
  const sidebarWrapRef = useRef<HTMLDivElement>(null)
  const primaryPaneRef = useRef<HTMLDivElement>(null)
  const panesContainerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    void hydrate()
  }, [hydrate])

  // Centralized Winc workbench keyboard shortcut dispatcher
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return
      const ide = useIdeStore.getState()
      const anyModalOpen = ide.paletteOpen || ide.settingsOpen || newProblemOpenRef.current
      const meta = e.metaKey || e.ctrlKey
      const key = e.key.toLowerCase()

      // Global meta shortcuts (strictly guard Shift & Alt so Ctrl+Shift+I / browser combos aren't hijacked)
      if (meta && !e.altKey && !e.shiftKey) {
        if (key === 'k') {
          if (ide.settingsOpen || newProblemOpenRef.current) return
          e.preventDefault()
          setPaletteOpen(!ide.paletteOpen)
          return
        }
        if (key === 'b') {
          if (anyModalOpen) return
          e.preventDefault()
          const cur = useConfigStore.getState().config.sidebarCollapsed
          updateConfig({ sidebarCollapsed: !cur })
          return
        }
        if (key === 'i') {
          if (anyModalOpen) return
          e.preventDefault()
          setAiOpen(!ide.aiOpen)
          return
        }
        if (key === ',') {
          if (ide.paletteOpen || newProblemOpenRef.current) return
          e.preventDefault()
          setSettingsOpen(!ide.settingsOpen)
          return
        }
        if (key === 's') {
          const alreadyHandled = e.defaultPrevented
          e.preventDefault()
          if (!alreadyHandled) {
            void ide.flushPersistNow()
          }
          return
        }
        if (e.key === 'Enter') {
          if (anyModalOpen || e.defaultPrevented || ide.running) return
          const active = ide.openTabs.find((t) => t.id === ide.activeTabId)
          if (active && (active.kind === 'file' || active.kind === 'problem')) {
            e.preventDefault()
            void ide.runActiveCode()
          }
          return
        }
      }

      // Alt-based tab management shortcuts (match physical e.code so macOS Option symbols work)
      if (e.altKey && !meta && !e.shiftKey && !anyModalOpen) {
        if (e.code === 'KeyW' || key === 'w') {
          if (ide.activeTabId) {
            e.preventDefault()
            ide.closeTab(ide.activeTabId)
          }
          return
        }
        if (e.code === 'BracketLeft' || e.code === 'BracketRight' || e.key === '[' || e.key === ']') {
          if (ide.openTabs.length > 1) {
            e.preventDefault()
            const curIdx = ide.openTabs.findIndex((t) => t.id === ide.activeTabId)
            const delta = e.code === 'BracketRight' || e.key === ']' ? 1 : -1
            const nextIdx =
              curIdx === -1
                ? 0
                : (curIdx + delta + ide.openTabs.length) % ide.openTabs.length
            ide.setActiveTab(ide.openTabs[nextIdx].id)
          }
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [setPaletteOpen, setSettingsOpen, setAiOpen, updateConfig])

  // Smooth zero-jank sidebar & split pane dragging (mutate DOM directly; persist once on mouseup)
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (sidebarDragRef.current) {
        const clamped = Math.min(400, Math.max(190, Math.round(sidebarDragRef.current.startW + (e.clientX - sidebarDragRef.current.startX))))
        sidebarDragRef.current.currentW = clamped
        const aside = sidebarWrapRef.current?.firstElementChild as HTMLElement | null
        if (aside) aside.style.width = `${clamped}px`
      }
      if (splitDragRef.current && splitDragRef.current.containerWidth > 0) {
        const raw = (e.clientX - splitDragRef.current.containerLeft) / splitDragRef.current.containerWidth
        const clamped = Math.min(0.75, Math.max(0.25, Number(raw.toFixed(3))))
        splitDragRef.current.currentRatio = clamped
        if (primaryPaneRef.current) {
          primaryPaneRef.current.style.flexBasis = `${(clamped * 100).toFixed(2)}%`
        }
      }
    }
    const onUp = () => {
      if (sidebarDragRef.current) {
        const finalW = sidebarDragRef.current.currentW
        sidebarDragRef.current = null
        updateConfig({ sidebarWidth: finalW })
      }
      if (splitDragRef.current) {
        const finalRatio = splitDragRef.current.currentRatio
        splitDragRef.current = null
        setDraggingSplit(false)
        updateConfig({ splitRatio: finalRatio })
      }
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [updateConfig])

  const handleSidebarSeparatorKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 32 : 12
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      updateConfig({ sidebarWidth: sidebarWidth - step })
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      updateConfig({ sidebarWidth: sidebarWidth + step })
    } else if (e.key === 'Home') {
      e.preventDefault()
      updateConfig({ sidebarWidth: 190 })
    } else if (e.key === 'End') {
      e.preventDefault()
      updateConfig({ sidebarWidth: 400 })
    } else if (e.key === 'Enter') {
      e.preventDefault()
      updateConfig({ sidebarWidth: 256 })
    }
  }

  const handleSplitSeparatorKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 0.1 : 0.05
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      updateConfig({ splitRatio: splitRatio - step })
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      updateConfig({ splitRatio: splitRatio + step })
    } else if (e.key === 'Home') {
      e.preventDefault()
      updateConfig({ splitRatio: 0.25 })
    } else if (e.key === 'End') {
      e.preventDefault()
      updateConfig({ splitRatio: 0.75 })
    } else if (e.key === 'Enter') {
      e.preventDefault()
      updateConfig({ splitRatio: 0.5 })
    }
  }

  const activeTab = openTabs.find((t) => t.id === activeTabId) ?? null
  const splitTab =
    splitTabId && splitTabId !== activeTabId
      ? (openTabs.find((t) => t.id === splitTabId) ?? null)
      : null

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-[var(--frame)] text-[var(--ink)]">
      {/* Main 2-island desktop body: 6px outer margin, 6px gap */}
      <div className="flex min-h-0 flex-1 p-[6px] pb-0">
        {!sidebarCollapsed && (
          <>
            <div ref={sidebarWrapRef} className="flex h-full shrink-0">
              <WincSidebar
                width={sidebarWidth}
                onOpenNewProblem={() => setNewProblemOpen(true)}
              />
            </div>
            {/* Quiet 6px draggable & keyboard-operable island gap */}
            <div
              role="separator"
              tabIndex={0}
              aria-orientation="vertical"
              aria-label="调整侧栏宽度"
              aria-valuemin={190}
              aria-valuemax={400}
              aria-valuenow={sidebarWidth}
              onMouseDown={(e) => {
                sidebarDragRef.current = { startX: e.clientX, startW: sidebarWidth, currentW: sidebarWidth }
              }}
              onKeyDown={handleSidebarSeparatorKeyDown}
              className="group flex w-[6px] shrink-0 cursor-col-resize items-center justify-center rounded-[3px] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
            >
              <span className="h-8 w-[2px] rounded-full bg-transparent transition-colors group-hover:bg-[var(--accent)]/60 group-focus-visible:bg-[var(--accent)]" />
            </div>
          </>
        )}

        {/* Right Main Floating Island */}
        <main className="winc-island flex min-w-0 flex-1 flex-col overflow-hidden">
          <WincTabBar />

          <div className="flex min-h-0 flex-1 overflow-hidden">
            {/* Primary + optional Split Tab Area */}
            <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
              <div ref={panesContainerRef} className="flex min-h-0 flex-1 overflow-hidden">
                {activeTab ? (
                  <>
                    <div
                      ref={primaryPaneRef}
                      style={splitTab ? { flexBasis: `${(splitRatio * 100).toFixed(2)}%` } : undefined}
                      className={splitTab ? 'min-w-0 shrink-0 grow-0 overflow-hidden' : 'min-w-0 flex-1 overflow-hidden'}
                    >
                      <TabPane tab={activeTab} inSplit={Boolean(splitTab)} />
                    </div>
                    {splitTab && (
                      <>
                        <div
                          role="separator"
                          tabIndex={0}
                          aria-orientation="vertical"
                          aria-label="调整分栏比例"
                          aria-valuemin={25}
                          aria-valuemax={75}
                          aria-valuenow={Math.round(splitRatio * 100)}
                          title="拖拽调整分栏比例，双击恢复 50/50"
                          onMouseDown={() => {
                            const rect = panesContainerRef.current?.getBoundingClientRect()
                            if (rect && rect.width > 0) {
                              splitDragRef.current = {
                                containerLeft: rect.left,
                                containerWidth: rect.width,
                                currentRatio: splitRatio,
                              }
                              setDraggingSplit(true)
                            }
                          }}
                          onDoubleClick={() => updateConfig({ splitRatio: 0.5 })}
                          onKeyDown={handleSplitSeparatorKeyDown}
                          className="group flex w-[6px] shrink-0 cursor-col-resize items-center justify-center rounded-[3px] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                        >
                          <span
                            className={cn(
                              'h-full w-[1px] transition-colors',
                              draggingSplit
                                ? 'bg-[var(--accent)]'
                                : 'bg-[var(--border)] group-hover:bg-[var(--accent)] group-focus-visible:bg-[var(--accent)]',
                            )}
                          />
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
                          <SplitPaneHeader
                            tab={splitTab}
                            onClose={() => toggleSplitTab(null)}
                          />
                          <div className="min-h-0 flex-1 overflow-hidden">
                            <TabPane tab={splitTab} inSplit />
                          </div>
                        </div>
                      </>
                    )}
                  </>
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[var(--group)] text-[var(--accent)]">
                      <Code2 className="h-5 w-5" />
                    </div>
                    <div className="space-y-1">
                      <h1 className="text-[14px] font-medium text-[var(--ink)]">fancode</h1>
                      <p className="text-[12px] text-[var(--muted)]">
                        按 <kbd className="rounded bg-[var(--group)] px-1.5 py-0.5 font-mono text-[11px]">⌘K</kbd> 快速打开文件、题目或笔记
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => createFile('untitled.cpp', 'algorithms')}
                        className="flex items-center gap-1.5 rounded-[6px] border border-[var(--control-border)] bg-[var(--group)] px-3 py-1.5 text-[12px] text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer"
                      >
                        <FilePlus2 className="h-3.5 w-3.5" />
                        <span>新建代码文件</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewProblemOpen(true)}
                        className="flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-fill)] px-3 py-1.5 text-[12px] font-medium text-[var(--on-accent)] hover:opacity-90 cursor-pointer"
                      >
                        <ListChecks className="h-3.5 w-3.5" />
                        <span>新建 / AI 建题</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* On-demand bottom runner drawer (collapsed by default) */}
              <RunnerDrawer />
            </div>

            {/* On-demand right AI drawer (collapsed by default) */}
            <AiDrawer />
          </div>
        </main>
      </div>

      {/* Quiet 26px Winc status bar */}
      <WincStatusBar />

      {/* Quiet Layer 3 undo toast for sidebar deletions */}
      {pendingUndo && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-9 right-4 z-40 flex items-center gap-2 rounded-[8px] border border-[var(--popup-border)] bg-[var(--popup)] px-3 py-1.5 text-[12px] text-[var(--ink)] shadow-[var(--shadow-popup)]"
        >
          <span>{pendingUndo.label}</span>
          <button
            type="button"
            onClick={undoLastDelete}
            className="flex min-h-[24px] items-center gap-1 rounded-[5px] bg-[var(--accent-soft)] px-2 text-[11.5px] font-medium text-[var(--accent)] hover:brightness-110 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>撤销</span>
          </button>
          <button
            type="button"
            aria-label="关闭撤销提示"
            onClick={dismissUndo}
            className="flex h-6 w-6 items-center justify-center rounded-[5px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Popups */}
      <CommandPaletteModal onOpenNewProblem={() => setNewProblemOpen(true)} />
      <SettingsModal />
      <NewProblemModal open={newProblemOpen} onClose={() => setNewProblemOpen(false)} />
    </div>
  )
}
