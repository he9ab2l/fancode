import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  BarChart3,
  BookOpen,
  Code2,
  FileCode2,
  LayoutDashboard,
  ListTodo,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
} from 'lucide-react'
import { getOrderedNavModules, isModuleEnabled } from '../core/config'
import type { ModuleId } from '../core/modules'
import { useStore } from '../lib/store'
import { cn, formatShortcut } from '../lib/utils'
import { useConfigStore } from '../stores/useConfigStore'
import CommandPalette from './CommandPalette'
import QuickCapture from './QuickCapture'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  useSlidingIndicator,
} from './ui'

const MODULE_ICONS: Record<ModuleId, ReactNode> = {
  overview: <LayoutDashboard className="h-4 w-4 shrink-0" />,
  workspace: <Code2 className="h-4 w-4 shrink-0" />,
  problems: <ListTodo className="h-4 w-4 shrink-0" />,
  playground: <FileCode2 className="h-4 w-4 shrink-0" />,
  notes: <BookOpen className="h-4 w-4 shrink-0" />,
  stats: <BarChart3 className="h-4 w-4 shrink-0" />,
  settings: <Settings className="h-4 w-4 shrink-0" />,
  'tool-canvas': null,
  'tool-debug': null,
  'tool-ai': null,
  'tool-templates': null,
  'util-palette': null,
  'util-capture': null,
}

const ShellDepthContext = createContext(false)

export default function AppShell({
  children,
  flush = false,
}: {
  children: ReactNode
  flush?: boolean
}) {
  // 路由布局已经提供外壳时，页面内再包一层就只渲染内容，避免重复挂载导致切页闪烁
  const nested = useContext(ShellDepthContext)
  if (nested) return <>{children}</>

  return (
    <ShellDepthContext.Provider value={true}>
      <AppShellFrame flush={flush}>{children}</AppShellFrame>
    </ShellDepthContext.Provider>
  )
}

function AppShellFrame({
  children,
  flush = false,
}: {
  children: ReactNode
  flush?: boolean
}) {
  const { pathname } = useLocation()
  const { activeProblem } = useStore()
  const { config, resolvedTheme, updateConfig } = useConfigStore()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [captureOpen, setCaptureOpen] = useState(false)
  const [navOpen, setNavOpen] = useState(false)

  const paletteEnabled = isModuleEnabled(config, 'util-palette')
  const captureEnabled = isModuleEnabled(config, 'util-capture')
  const navModules = getOrderedNavModules(config)
  const collapsed = config.sidebarCollapsed
  const sidebarWidth = Math.max(168, Math.min(300, config.sidebarWidth || 216))
  const COLLAPSED_W = 58
  const MIN_EXPANDED_W = 168
  const MAX_EXPANDED_W = 300

  const asideRef = useRef<HTMLElement>(null)
  const sidebarDrag = useRef<{
    x: number
    startWidth: number
    latest: number
    wasCollapsed: boolean
  } | null>(null)

  const navOrderSig = navModules.map((m) => m.id).join(',')
  const { containerRef: navRef, style: navIndicatorStyle } = useSlidingIndicator('vertical', [
    pathname,
    navOrderSig,
  ])

  const startSidebarDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    e.currentTarget.dataset.dragging = 'true'
    if (asideRef.current) asideRef.current.dataset.dragging = 'true'
    const startW = collapsed ? COLLAPSED_W : sidebarWidth
    sidebarDrag.current = {
      x: e.clientX,
      startWidth: startW,
      latest: startW,
      wasCollapsed: collapsed,
    }
  }

  // 全程 1:1 连续跟手（58px~300px），零阶段切换、零 React 重渲染；文字透明度随宽度连续淡入淡出
  const onSidebarDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = sidebarDrag.current
    if (!drag || !asideRef.current) return
    const next = Math.max(COLLAPSED_W, Math.min(MAX_EXPANDED_W, drag.startWidth + (e.clientX - drag.x)))
    drag.latest = next
    const labelOpacity = Math.max(0, Math.min(1, (next - 76) / 56))
    asideRef.current.style.width = `${next}px`
    asideRef.current.style.setProperty('--sb-label-opacity', labelOpacity.toFixed(3))
  }

  const endSidebarDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = sidebarDrag.current
    if (!drag) return
    delete e.currentTarget.dataset.dragging
    if (asideRef.current) delete asideRef.current.dataset.dragging
    sidebarDrag.current = null
    const threshold = drag.wasCollapsed ? 112 : 128
    if (drag.latest < threshold) {
      if (asideRef.current) {
        asideRef.current.style.width = `${COLLAPSED_W}px`
        asideRef.current.style.setProperty('--sb-label-opacity', '0')
      }
      updateConfig({ sidebarCollapsed: true })
    } else {
      const targetW = Math.round(Math.max(MIN_EXPANDED_W, Math.min(MAX_EXPANDED_W, drag.latest)))
      if (asideRef.current) {
        asideRef.current.style.width = `${targetW}px`
        asideRef.current.style.setProperty('--sb-label-opacity', '1')
      }
      updateConfig({ sidebarCollapsed: false, sidebarWidth: targetW })
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey
      if (meta && e.key.toLowerCase() === 'k' && paletteEnabled) {
        e.preventDefault()
        setPaletteOpen((v) => !v)
      }
      if (meta && e.key.toLowerCase() === 'j' && captureEnabled) {
        e.preventDefault()
        setCaptureOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [paletteEnabled, captureEnabled])

  const toggleTheme = () => {
    updateConfig({ themeMode: resolvedTheme === 'dark' ? 'light' : 'dark' })
  }

  const isRouteActive = (route: string) => {
    if (route === '/overview') return pathname === '/overview'
    return pathname.startsWith(route)
  }

  const getModuleHref = (id: ModuleId, fallbackRoute: string) => {
    if (id === 'workspace' && activeProblem?.id) {
      return `/workspace/${activeProblem.id}`
    }
    return fallbackRoute
  }

  return (
    <TooltipProvider delayDuration={300} skipDelayDuration={300}>
      <div className="flex h-dvh w-full overflow-hidden bg-[var(--bg)] text-[var(--ink)]">
        {/* Desktop Sidebar Rail (continuous 1:1 drag across 58px–300px, zero icon shift, zero DOM remount) */}
        <aside
          ref={asideRef}
          style={{
            width: collapsed ? COLLAPSED_W : sidebarWidth,
            ['--sb-label-opacity' as string]: collapsed ? '0' : '1',
          }}
          className="group/aside relative hidden shrink-0 bg-transparent transition-[width] duration-200 ease-[var(--ease-drawer)] data-[dragging=true]:transition-none lg:flex"
        >
          <div className="flex h-full w-full flex-col overflow-hidden pb-2">
            {/* Brand: 单一 DOM 节点，logo 恒定在 x=15px，零位移零重挂载 */}
            <div className="flex h-13 shrink-0 items-center px-[15px]">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link
                    to="/"
                    aria-label={collapsed ? '展开侧栏' : config.brandName}
                    onClick={(e) => {
                      if (collapsed) {
                        e.preventDefault()
                        updateConfig({ sidebarCollapsed: false })
                      }
                    }}
                    className="flex min-w-0 items-center gap-2.5 text-[var(--ink)] no-underline"
                  >
                    <span className="fc-press flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--ink)] text-[var(--bg)] shadow-[var(--shadow-btn)]">
                      <Code2 className="h-3.5 w-3.5" />
                    </span>
                    <span
                      style={{ opacity: 'var(--sb-label-opacity)' }}
                      className="truncate whitespace-nowrap text-[13.5px] font-semibold leading-tight tracking-[-0.015em] transition-opacity duration-150 group-data-[dragging=true]/aside:transition-none"
                    >
                      {config.brandName}
                    </span>
                  </Link>
                </TooltipTrigger>
                {collapsed && <TooltipContent side="right">展开侧栏（或向右拖拽边缘）</TooltipContent>}
              </Tooltip>
            </div>

            {/* 快捷入口：恒定纵向结构，收起/展开图标零 (X,Y) 位移，零 flex-direction 突变 */}
            {(paletteEnabled || captureEnabled) && (
              <div className="shrink-0 space-y-1.5 px-2.5 pb-2.5">
                {paletteEnabled && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => setPaletteOpen(true)}
                        aria-label="打开命令面板"
                        className="fc-press flex h-8 w-full items-center overflow-hidden rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] text-[12.5px] text-[var(--muted)] shadow-[0_1px_1px_rgba(9,9,11,0.025)] hover:border-[var(--line-2)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        <span className="flex h-8 w-[36px] shrink-0 items-center justify-center">
                          <Search className="h-3.5 w-3.5" />
                        </span>
                        <span
                          style={{ opacity: 'var(--sb-label-opacity)' }}
                          className="flex min-w-0 flex-1 items-center justify-between gap-2 whitespace-nowrap pr-2.5 transition-opacity duration-150 group-data-[dragging=true]/aside:transition-none"
                        >
                          <span className="truncate text-left">搜索</span>
                          <kbd className="shrink-0 font-mono text-[10.5px] text-[var(--faint)]">
                            {formatShortcut('K')}
                          </kbd>
                        </span>
                      </button>
                    </TooltipTrigger>
                    {collapsed && <TooltipContent side="right">搜索 {formatShortcut('K')}</TooltipContent>}
                  </Tooltip>
                )}
                {captureEnabled && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => setCaptureOpen(true)}
                        aria-label="快速新建"
                        className="fc-press flex h-8 w-full items-center overflow-hidden rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] text-[12.5px] text-[var(--muted)] shadow-[0_1px_1px_rgba(9,9,11,0.025)] hover:border-[var(--line-2)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        <span className="flex h-8 w-[36px] shrink-0 items-center justify-center text-[var(--ink-2)]">
                          <Plus className="h-3.5 w-3.5" />
                        </span>
                        <span
                          style={{ opacity: 'var(--sb-label-opacity)' }}
                          className="flex min-w-0 flex-1 items-center justify-between gap-2 whitespace-nowrap pr-2.5 transition-opacity duration-150 group-data-[dragging=true]/aside:transition-none"
                        >
                          <span className="truncate text-left">新建</span>
                          <kbd className="shrink-0 font-mono text-[10.5px] text-[var(--faint)]">
                            {formatShortcut('J')}
                          </kbd>
                        </span>
                      </button>
                    </TooltipTrigger>
                    {collapsed && <TooltipContent side="right">快速新建 {formatShortcut('J')}</TooltipContent>}
                  </Tooltip>
                )}
              </div>
            )}

            <nav
              ref={navRef as React.RefObject<HTMLElement>}
              aria-label="主导航"
              className="relative flex-1 space-y-0.5 overflow-y-auto overflow-x-hidden px-2.5 py-0.5"
            >
              <span
                aria-hidden="true"
                style={navIndicatorStyle}
                className="pointer-events-none absolute inset-x-2.5 top-0 rounded-[var(--radius-md)] bg-[var(--surface)] shadow-[var(--shadow-card)] ring-1 ring-[var(--line)]"
              />
              {navModules.map((mod) => {
                const route = mod.route ?? '/overview'
                const active = isRouteActive(route)
                return (
                  <Tooltip key={mod.id}>
                    <TooltipTrigger asChild>
                      <Link
                        to={getModuleHref(mod.id, route)}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'fc-press relative z-10 flex h-8.5 w-full items-center overflow-hidden rounded-[var(--radius-md)] text-[13px] no-underline',
                          active
                            ? 'font-medium text-[var(--ink)]'
                            : 'text-[var(--muted)] hover:bg-[var(--surface-2)]/70 hover:text-[var(--ink)]',
                        )}
                      >
                        <span
                          className={cn(
                            'flex h-8.5 w-[38px] shrink-0 items-center justify-center transition-colors duration-150',
                            active && 'text-[var(--accent)]',
                          )}
                        >
                          {MODULE_ICONS[mod.id]}
                        </span>
                        <span
                          style={{ opacity: 'var(--sb-label-opacity)' }}
                          className="truncate whitespace-nowrap pr-2.5 transition-opacity duration-150 group-data-[dragging=true]/aside:transition-none"
                        >
                          {mod.label}
                        </span>
                      </Link>
                    </TooltipTrigger>
                    {collapsed && <TooltipContent side="right">{mod.label}</TooltipContent>}
                  </Tooltip>
                )
              })}
            </nav>

            {/* 底部设置与主题：恒定纵向双行，图标零位移，零高度突变 */}
            <div className="mt-1 shrink-0 space-y-0.5 border-t border-[var(--line)] px-2.5 pt-2">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link
                    to="/settings"
                    aria-current={pathname.startsWith('/settings') ? 'page' : undefined}
                    aria-label="设置"
                    className={cn(
                      'fc-press flex h-8.5 w-full items-center overflow-hidden rounded-[var(--radius-md)] text-[12.5px] no-underline',
                      pathname.startsWith('/settings')
                        ? 'bg-[var(--surface)] font-medium text-[var(--ink)] shadow-[var(--shadow-card)] ring-1 ring-[var(--line)]'
                        : 'text-[var(--muted)] hover:bg-[var(--surface-2)]/80 hover:text-[var(--ink)]',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-8.5 w-[38px] shrink-0 items-center justify-center',
                        pathname.startsWith('/settings') && 'text-[var(--accent)]',
                      )}
                    >
                      <Settings className="h-3.5 w-3.5 shrink-0" />
                    </span>
                    <span
                      style={{ opacity: 'var(--sb-label-opacity)' }}
                      className="truncate whitespace-nowrap pr-2.5 transition-opacity duration-150 group-data-[dragging=true]/aside:transition-none"
                    >
                      设置
                    </span>
                  </Link>
                </TooltipTrigger>
                {collapsed && <TooltipContent side="right">设置</TooltipContent>}
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    aria-label="切换主题模式"
                    className="fc-press flex h-8.5 w-full items-center overflow-hidden rounded-[var(--radius-md)] text-[12.5px] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    <span className="flex h-8.5 w-[38px] shrink-0 items-center justify-center">
                      {resolvedTheme === 'dark' ? (
                        <Sun className="h-3.5 w-3.5" />
                      ) : (
                        <Moon className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <span
                      style={{ opacity: 'var(--sb-label-opacity)' }}
                      className="truncate whitespace-nowrap pr-2.5 transition-opacity duration-150 group-data-[dragging=true]/aside:transition-none"
                    >
                      {resolvedTheme === 'dark' ? '浅色' : '深色'}
                    </span>
                  </button>
                </TooltipTrigger>
                {collapsed && (
                  <TooltipContent side="right">
                    {resolvedTheme === 'dark' ? '切换浅色' : '切换深色'}
                  </TooltipContent>
                )}
              </Tooltip>
            </div>
          </div>

          {/* 左侧主导航栏右缘拖拽条：悬停/拖动/键盘聚焦仅点亮细指示条，不出现整条外框 */}
          <div
            role="separator"
            aria-label="拖动调整侧栏宽度"
            aria-orientation="vertical"
            tabIndex={0}
            onDoubleClick={() => updateConfig({ sidebarCollapsed: !collapsed })}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault()
                if (collapsed && e.key === 'ArrowRight') {
                  updateConfig({ sidebarCollapsed: false })
                  return
                }
                const next = sidebarWidth + (e.key === 'ArrowRight' ? 12 : -12)
                if (next < 120) updateConfig({ sidebarCollapsed: true })
                else updateConfig({ sidebarCollapsed: false, sidebarWidth: Math.min(MAX_EXPANDED_W, next) })
              }
            }}
            onPointerDown={startSidebarDrag}
            onPointerMove={onSidebarDrag}
            onPointerUp={endSidebarDrag}
            onPointerCancel={endSidebarDrag}
            className="group absolute inset-y-0 -right-1 z-20 flex w-2 cursor-col-resize select-none items-center justify-center outline-none focus:outline-none focus-visible:[&>span]:h-20 focus-visible:[&>span]:bg-[var(--ink)]"
          >
            <span className="h-10 w-[2px] rounded-full bg-transparent transition-[background-color,height] duration-150 group-hover:h-16 group-hover:bg-[var(--line-2)] group-data-[dragging=true]:h-24 group-data-[dragging=true]:bg-[var(--muted)]" />
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Compact Top Bar for narrow viewports (< lg)：导航收进抽屉，避免横向溢出 */}
          <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--surface)] px-3 pt-[env(safe-area-inset-top)] lg:hidden">
            <Link to="/" className="flex min-w-0 items-center gap-2 font-semibold text-[var(--ink)] no-underline">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--ink)] text-[var(--bg)]">
                <Code2 className="h-3.5 w-3.5" />
              </span>
              <span className="truncate text-[13.5px]">{config.brandName}</span>
            </Link>
            <div className="flex items-center gap-1">
              {paletteEnabled && (
                <button
                  type="button"
                  aria-label="打开命令面板"
                  onClick={() => setPaletteOpen(true)}
                  className="fc-press flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <Search className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                aria-label="切换主题模式"
                onClick={toggleTheme}
                className="fc-press flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
              >
                {resolvedTheme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                aria-label="打开导航菜单"
                aria-expanded={navOpen}
                onClick={() => setNavOpen(true)}
                className="fc-press flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
              >
                <Menu className="h-4 w-4" />
              </button>
            </div>
          </header>

          <main
            className={cn(
              'min-w-0 flex-1',
              flush
                ? 'flex flex-col overflow-hidden'
                : 'overflow-y-auto px-[var(--density-pad)] pb-[max(var(--density-pad),env(safe-area-inset-bottom))] pt-[var(--density-pad)] lg:border-l lg:border-[var(--line)] lg:px-[calc(var(--density-pad)+8px)]',
            )}
          >
            {flush ? (
              children
            ) : (
              <div key={pathname.split('/')[1] || 'root'} className="fc-view-enter mx-auto w-full max-w-[1400px] pb-8">
                {children}
              </div>
            )}
          </main>
        </div>

        <Dialog open={navOpen} onOpenChange={setNavOpen}>
          <DialogContent size="sm">
            <DialogHeader>
              <DialogTitle>导航</DialogTitle>
            </DialogHeader>
            <DialogBody className="space-y-0.5">
              {navModules.map((mod) => {
                const route = mod.route ?? '/overview'
                const active = isRouteActive(route)
                return (
                  <Link
                    key={mod.id}
                    to={getModuleHref(mod.id, route)}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setNavOpen(false)}
                    className={cn(
                      'flex h-9 items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 text-[13px] no-underline',
                      active
                        ? 'bg-[var(--surface-2)] font-medium text-[var(--ink)]'
                        : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]',
                    )}
                  >
                    <span className={cn(active && 'text-[var(--accent)]')}>{MODULE_ICONS[mod.id]}</span>
                    <span className="truncate">{mod.label}</span>
                  </Link>
                )
              })}
              <Link
                to="/settings"
                aria-current={pathname.startsWith('/settings') ? 'page' : undefined}
                onClick={() => setNavOpen(false)}
                className={cn(
                  'flex h-9 items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 text-[13px] no-underline',
                  pathname.startsWith('/settings')
                    ? 'bg-[var(--surface-2)] font-medium text-[var(--ink)]'
                    : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]',
                )}
              >
                <Settings className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">设置</span>
              </Link>
            </DialogBody>
          </DialogContent>
        </Dialog>

        {paletteEnabled && <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} onCapture={() => setCaptureOpen(true)} />}
        {captureEnabled && <QuickCapture open={captureOpen} onOpenChange={setCaptureOpen} />}
      </div>
    </TooltipProvider>
  )
}
