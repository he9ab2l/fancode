import { useEffect, useRef, useState } from 'react'
import { Code2, FilePlus2, ListChecks } from 'lucide-react'
import { useConfigStore } from '../../stores/useConfigStore'
import { useIdeStore } from '../../stores/useIdeStore'
import { AiDrawer } from './AiDrawer'
import { CommandPaletteModal } from './CommandPaletteModal'
import { NewProblemModal } from './NewProblemModal'
import { RunnerDrawer } from './RunnerDrawer'
import { SettingsModal } from './SettingsModal'
import { TabPane } from './TabPane'
import { WincSidebar } from './WincSidebar'
import { WincStatusBar } from './WincStatusBar'
import { WincTabBar } from './WincTabBar'

export function WincWorkbench() {
  const sidebarCollapsed = useConfigStore((s) => s.config.sidebarCollapsed)
  const sidebarWidth = useConfigStore((s) => s.config.sidebarWidth)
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

  const [newProblemOpen, setNewProblemOpen] = useState(false)
  const dragRef = useRef<{ startX: number; startW: number } | null>(null)

  useEffect(() => {
    void hydrate()
  }, [hydrate])

  // Global Winc-style keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey
      if (!meta) return
      const key = e.key.toLowerCase()
      if (key === 'k') {
        e.preventDefault()
        setPaletteOpen(!useIdeStore.getState().paletteOpen)
      } else if (key === 'b') {
        e.preventDefault()
        const cur = useConfigStore.getState().config.sidebarCollapsed
        updateConfig({ sidebarCollapsed: !cur })
      } else if (key === 'i') {
        e.preventDefault()
        setAiOpen(!useIdeStore.getState().aiOpen)
      } else if (key === ',') {
        e.preventDefault()
        setSettingsOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [setPaletteOpen, setSettingsOpen, setAiOpen, updateConfig])

  // Smooth sidebar resize via the 6px island gap
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragRef.current) return
      const next = dragRef.current.startW + (e.clientX - dragRef.current.startX)
      updateConfig({ sidebarWidth: next })
    }
    const onUp = () => {
      dragRef.current = null
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [updateConfig])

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
            <WincSidebar
              width={sidebarWidth}
              onOpenNewProblem={() => setNewProblemOpen(true)}
            />
            {/* Quiet 6px draggable island gap */}
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="调整侧栏宽度"
              onMouseDown={(e) => {
                dragRef.current = { startX: e.clientX, startW: sidebarWidth }
              }}
              className="w-[6px] shrink-0 cursor-col-resize"
            />
          </>
        )}

        {/* Right Main Floating Island */}
        <main className="winc-island flex min-w-0 flex-1 flex-col overflow-hidden">
          <WincTabBar />

          <div className="flex min-h-0 flex-1 overflow-hidden">
            {/* Primary + optional Split Tab Area */}
            <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
              <div className="flex min-h-0 flex-1 overflow-hidden">
                {activeTab ? (
                  <>
                    <div className={splitTab ? 'min-w-0 w-1/2 border-r border-[var(--border)]' : 'min-w-0 flex-1'}>
                      <TabPane tab={activeTab} />
                    </div>
                    {splitTab && (
                      <div className="relative min-w-0 w-1/2">
                        <button
                          type="button"
                          onClick={() => toggleSplitTab(null)}
                          className="absolute right-2 top-2 z-10 rounded-[5px] border border-[var(--border)] bg-[var(--popup)] px-1.5 py-0.5 text-[11px] text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                        >
                          关闭分栏
                        </button>
                        <TabPane tab={splitTab} />
                      </div>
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

      {/* Popups */}
      <CommandPaletteModal onOpenNewProblem={() => setNewProblemOpen(true)} />
      <SettingsModal />
      <NewProblemModal open={newProblemOpen} onClose={() => setNewProblemOpen(false)} />
    </div>
  )
}
