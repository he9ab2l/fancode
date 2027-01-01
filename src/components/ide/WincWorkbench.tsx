import { useEffect, useRef, useState } from 'react'
import { ArrowLeftRight, Code2, FilePlus2, ListChecks, Play, RotateCcw, X } from 'lucide-react'
import { cn } from '../../lib/utils'
import { useConfigStore } from '../../stores/useConfigStore'
import { useIdeStore } from '../../stores/useIdeStore'
import { isTabRunnable, type IdeTab } from '../../types/ide'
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
  focused,
  canRun,
  running,
  onRun,
  onSwap,
  onClose,
}: {
  tab: IdeTab
  focused: boolean
  canRun: boolean
  running: boolean
  onRun: () => void
  onSwap: () => void
  onClose: () => void
}) {
  const { title } = useTabTitle(tab)
  return (
    <div
      className={cn(
        'flex h-[28px] shrink-0 items-center justify-between gap-2 border-b px-2.5 text-[11.5px]',
        focused
          ? 'border-b-[var(--accent)] bg-[var(--tab-active-bg)]'
          : 'border-b-[var(--border)] bg-[var(--card)]',
      )}
    >
      <span className={cn('truncate font-medium', focused ? 'text-[var(--ink)]' : 'text-[var(--muted)]')}>
        {title}
      </span>
      <div className="flex shrink-0 items-center gap-0.5">
        {canRun && (
          <button
            type="button"
            disabled={running}
            aria-label={`运行分栏 ${title}`}
            title="运行右侧分栏代码 (⌘↵)"
            onClick={onRun}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px] text-[var(--accent)] hover:bg-[var(--hover)] disabled:opacity-50 cursor-pointer"
          >
            <Play className="h-3 w-3 fill-current" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          aria-label="交换左右分栏"
          title="交换左右分栏"
          onClick={onSwap}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
        >
          <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="关闭分栏"
          title="关闭分栏"
          onClick={onClose}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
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
  const files = useIdeStore((s) => s.files)
  const problems = useIdeStore((s) => s.problems)
  const running = useIdeStore((s) => s.running)
  const setActiveTab = useIdeStore((s) => s.setActiveTab)
  const toggleSplitTab = useIdeStore((s) => s.toggleSplitTab)
  const runActiveCode = useIdeStore((s) => s.runActiveCode)
  const createFile = useIdeStore((s) => s.createFile)
  const setPaletteOpen = useIdeStore((s) => s.setPaletteOpen)
  const setSettingsOpen = useIdeStore((s) => s.setSettingsOpen)
  const setAiOpen = useIdeStore((s) => s.setAiOpen)
  const pendingUndo = useIdeStore((s) => s.pendingUndo)
  const undoLastDelete = useIdeStore((s) => s.undoLastDelete)
  const dismissUndo = useIdeStore((s) => s.dismissUndo)

  const [newProblemOpen, setNewProblemOpen] = useState(false)
  const [draggingSplit, setDraggingSplit] = useState(false)
  const [focusedPane, setFocusedPane] = useState<'primary' | 'split'>('primary')
  const focusedPaneRef = useRef<'primary' | 'split'>('primary')
  focusedPaneRef.current = focusedPane
  const newProblemOpenRef = useRef(false)
  newProblemOpenRef.current = newProblemOpen

  useEffect(() => {
    if (!splitTabId) {
      setFocusedPane('primary')
    }
  }, [splitTabId])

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
          const targetTabId =
            focusedPaneRef.current === 'split' && ide.splitTabId && ide.splitTabId !== ide.activeTabId
              ? ide.splitTabId
              : ide.activeTabId
          const targetTab = ide.openTabs.find((t) => t.id === targetTabId)
          if (targetTab && isTabRunnable(targetTab, ide.files, ide.problems)) {
            e.preventDefault()
            void ide.runActiveCode({ tabId: targetTab.id })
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
        document.body.style.userSelect = ''
        updateConfig({ sidebarWidth: finalW })
      }
      if (splitDragRef.current) {
        const finalRatio = splitDragRef.current.currentRatio
        splitDragRef.current = null
        document.body.style.userSelect = ''
        setDraggingSplit(false)
        updateConfig({ splitRatio: finalRatio })
      }
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    window.addEventListener('blur', onUp)
    return () => {
      document.body.style.userSelect = ''
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      window.removeEventListener('blur', onUp)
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

  const splitTabRunnable = isTabRunnable(splitTab, files, problems)

  return (
    <div className="flex min-h-dvh w-full flex-col bg-[var(--frame)] text-[var(--ink)] md:h-dvh md:overflow-hidden">
      <a
        href="#winc-main-workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-[6px] focus:border focus:border-[var(--control-border)] focus:bg-[var(--popup)] focus:px-3 focus:py-1.5 focus:text-[12px] focus:font-medium focus:text-[var(--ink)] focus:shadow-[var(--shadow-popup)]"
      >
        跳至主工作区
      </a>

      {/* Main 2-island desktop body: 6px outer margin, 6px gap; reflows vertically below 768px */}
      <div className="flex min-h-0 flex-1 flex-col gap-[6px] p-[6px] pb-0 md:flex-row md:gap-0">
        {!sidebarCollapsed && (
          <>
            <div ref={sidebarWrapRef} className="flex w-full shrink-0 md:h-full md:w-auto">
              <WincSidebar
                width={sidebarWidth}
                onOpenNewProblem={() => setNewProblemOpen(true)}
              />
            </div>
            {/* Quiet 6px draggable & keyboard-operable island gap with 24px pointer hit target */}
            <div
              role="separator"
              tabIndex={0}
              aria-orientation="vertical"
              aria-label="调整侧栏宽度"
              aria-valuemin={190}
              aria-valuemax={400}
              aria-valuenow={sidebarWidth}
              onMouseDown={(e) => {
                document.body.style.userSelect = 'none'
                sidebarDragRef.current = { startX: e.clientX, startW: sidebarWidth, currentW: sidebarWidth }
              }}
              onKeyDown={handleSidebarSeparatorKeyDown}
              className="group relative hidden w-[6px] shrink-0 cursor-col-resize items-center justify-center rounded-[3px] before:absolute before:inset-y-0 before:-inset-x-[9px] before:content-[''] focus-visible:outline-2 focus-visible:outline-[var(--accent)] md:flex"
            >
              <span className="h-8 w-[2px] rounded-full bg-transparent transition-colors group-hover:bg-[var(--accent)]/60 group-focus-visible:bg-[var(--accent)]" />
            </div>
          </>
        )}

        {/* Right Main Floating Island */}
        <main
          id="winc-main-workspace"
          tabIndex={-1}
          className="winc-island flex min-h-[360px] min-w-0 flex-1 flex-col overflow-hidden focus:outline-none md:min-h-0"
        >
          <WincTabBar />

          <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
            {/* Primary + optional Split Tab Area */}
            <div className="flex min-h-[280px] min-w-0 flex-1 flex-col overflow-hidden md:min-h-0">
              <div
                ref={panesContainerRef}
                className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row"
              >
                {activeTab ? (
                  <>
                    <div
                      ref={primaryPaneRef}
                      onFocusCapture={() => setFocusedPane('primary')}
                      onMouseDownCapture={() => setFocusedPane('primary')}
                      style={splitTab ? { flexBasis: `${(splitRatio * 100).toFixed(2)}%` } : undefined}
                      className={
                        splitTab
                          ? 'min-h-[240px] min-w-0 overflow-hidden border-b border-[var(--border)] md:min-h-0 md:shrink-0 md:grow-0 md:border-b-0'
                          : 'min-h-[240px] min-w-0 flex-1 overflow-hidden md:min-h-0'
                      }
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
                              document.body.style.userSelect = 'none'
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
                          className="group relative hidden w-[6px] shrink-0 cursor-col-resize items-center justify-center rounded-[3px] before:absolute before:inset-y-0 before:-inset-x-[9px] before:content-[''] focus-visible:outline-2 focus-visible:outline-[var(--accent)] md:flex"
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
                        <div
                          onFocusCapture={() => setFocusedPane('split')}
                          onMouseDownCapture={() => setFocusedPane('split')}
                          className="flex min-h-[240px] min-w-0 flex-1 flex-col overflow-hidden md:min-h-0"
                        >
                          <SplitPaneHeader
                            tab={splitTab}
                            focused={focusedPane === 'split'}
                            canRun={splitTabRunnable}
                            running={running}
                            onRun={() => void runActiveCode({ tabId: splitTab.id })}
                            onSwap={() => setActiveTab(splitTab.id)}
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
