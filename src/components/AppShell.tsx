import { Suspense, createContext, lazy, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  BarChart3,
  BookOpen,
  Code2,
  FileCode2,
  LayoutDashboard,
  ListTodo,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Sun,
} from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { getOrderedNavModules, isModuleEnabled } from '../core/config'
import type { ModuleId } from '../core/modules'
import { useStoreSelector } from '../lib/store'
import { nextThemeMode } from '../lib/theme'
import { cn } from '../lib/utils'
import { useConfigStore } from '../stores/useConfigStore'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger, useSlidingIndicator } from './ui'

const CommandPalette = lazy(() => import('./CommandPalette'))
const QuickCapture = lazy(() => import('./QuickCapture'))

const ShellDepthContext = createContext(false)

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

function isModuleRouteActive(id: ModuleId, route: string, pathname: string): boolean {
  if (id === 'overview') return pathname === '/overview'
  if (id === 'problems') {
    return pathname.startsWith('/problems') || pathname.startsWith('/lists') || pathname.startsWith('/manage')
  }
  if (id === 'notes') {
    return pathname.startsWith('/notes') || pathname.startsWith('/templates')
  }
  return pathname.startsWith(route)
}

function SidebarTooltip({
  collapsed,
  label,
  children,
}: {
  collapsed: boolean
  label: string
  children: ReactNode
}) {
  if (!collapsed) return <>{children}</>
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  )
}

export default function AppShell({
  children,
  flush = false,
  narrow = false,
}: {
  children: ReactNode
  flush?: boolean
  narrow?: boolean
}) {
  const nested = useContext(ShellDepthContext)
  if (nested) {
    return <>{children}</>
  }

  return (
    <ShellDepthContext.Provider value={true}>
      <AppShellFrame flush={flush} narrow={narrow}>
        {children}
      </AppShellFrame>
    </ShellDepthContext.Provider>
  )
}

function AppShellFrame({
  children,
  flush = false,
  narrow = false,
}: {
  children: ReactNode
  flush?: boolean
  narrow?: boolean
}) {
  const { pathname } = useLocation()
  const activeProblemId = useStoreSelector((s) => s.activeProblemId)
  const { config, resolvedTheme, updateConfig } = useConfigStore(
    useShallow((s) => ({
      config: s.config,
      resolvedTheme: s.resolvedTheme,
      updateConfig: s.updateConfig,
    })),
  )

  const [paletteOpen, setPaletteOpen] = useState(false)
  const [captureOpen, setCaptureOpen] = useState(false)

  const paletteEnabled = isModuleEnabled(config, 'util-palette')
  const captureEnabled = isModuleEnabled(config, 'util-capture')
  const navModules = useMemo(() => getOrderedNavModules(config), [config])
  const collapsed = config.sidebarCollapsed

  const navOrderSig = navModules.map((m) => m.id).join(',')
  const { containerRef: navIndicatorRef, style: navIndicatorStyle } = useSlidingIndicator('vertical', [
    pathname,
    navOrderSig,
    collapsed,
  ])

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

  const cycleTheme = () => {
    updateConfig({ themeMode: nextThemeMode(config.themeMode) })
  }

  const themeLabel =
    config.themeMode === 'system' ? '跟随系统' : resolvedTheme === 'dark' ? '深色模式' : '浅色模式'

  const themeIcon =
    config.themeMode === 'system' ? (
      <Monitor className="h-4 w-4 shrink-0" />
    ) : resolvedTheme === 'dark' ? (
      <Moon className="h-4 w-4 shrink-0" />
    ) : (
      <Sun className="h-4 w-4 shrink-0" />
    )

  const getModuleHref = (id: ModuleId, fallbackRoute: string) => {
    if (id === 'workspace' && activeProblemId) {
      return `/workspace/${activeProblemId}`
    }
    return fallbackRoute
  }

  return (
    <TooltipProvider delayDuration={220}>
      <div className="flex h-dvh w-full overflow-hidden bg-[var(--bg)] text-[var(--ink)]">
        {/* Desktop Sidebar Rail (ADS 8px Grid: 224px expanded / 56px collapsed) */}
        <aside
          aria-label="侧边导航栏"
          className={cn(
            'hidden shrink-0 flex-col bg-transparent transition-[width] duration-[var(--m-state)] ease-[var(--m-ease)] lg:flex',
            collapsed ? 'w-14' : 'w-56',
          )}
        >
          <div
            className={cn(
              'flex h-12 shrink-0 items-center',
              collapsed ? 'justify-center px-0' : 'justify-between px-3',
            )}
          >
            {!collapsed && (
              <Link
                to="/"
                className="flex min-w-0 items-center gap-2 text-[var(--ink)] no-underline"
                title={config.brandName}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--ink)] text-[var(--bg)]">
                  <Code2 className="h-3.5 w-3.5" />
                </span>
                <span className="truncate text-[length:var(--text-base)] font-semibold leading-5 tracking-[-0.02em]">
                  {config.brandName}
                </span>
              </Link>
            )}
            <SidebarTooltip collapsed={collapsed} label="展开侧栏">
              <button
                type="button"
                aria-label={collapsed ? '展开侧栏' : '收起侧栏'}
                title={collapsed ? '展开侧栏' : '收起侧栏'}
                onClick={() => updateConfig({ sidebarCollapsed: !collapsed })}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] text-[var(--muted)] transition-colors duration-[var(--m-in)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
              >
                {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              </button>
            </SidebarTooltip>
          </div>

          {(paletteEnabled || captureEnabled) && (
            <div className={cn('flex flex-col gap-1 px-2 py-1', collapsed && 'items-center')}>
              {paletteEnabled && (
                <SidebarTooltip collapsed={collapsed} label="搜索与命令 (⌘K)">
                  <button
                    type="button"
                    onClick={() => setPaletteOpen(true)}
                    aria-label="打开命令面板"
                    className={cn(
                      'flex h-8 items-center justify-between rounded-[var(--radius-md)] px-2.5 text-[length:var(--text-sm)] text-[var(--muted)] transition-colors duration-[var(--m-in)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer',
                      collapsed && 'w-9 justify-center px-0',
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <Search className="h-3.5 w-3.5 shrink-0" />
                      {!collapsed && <span>搜索与命令</span>}
                    </span>
                    {!collapsed && <kbd className="font-mono text-[length:var(--text-micro)] text-[var(--faint)]">⌘K</kbd>}
                  </button>
                </SidebarTooltip>
              )}
              {captureEnabled && (
                <SidebarTooltip collapsed={collapsed} label="快速新建 (⌘J)">
                  <button
                    type="button"
                    onClick={() => setCaptureOpen(true)}
                    aria-label="快速新建"
                    className={cn(
                      'flex h-8 items-center justify-between rounded-[var(--radius-md)] px-2.5 text-[length:var(--text-sm)] text-[var(--ink-2)] transition-colors duration-[var(--m-in)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer',
                      collapsed && 'w-9 justify-center px-0',
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <Plus className="h-3.5 w-3.5 shrink-0" />
                      {!collapsed && <span>快速新建</span>}
                    </span>
                    {!collapsed && <kbd className="font-mono text-[length:var(--text-micro)] text-[var(--faint)]">⌘J</kbd>}
                  </button>
                </SidebarTooltip>
              )}
            </div>
          )}

          <nav aria-label="主导航" className="flex-1 overflow-y-auto px-2 py-2">
            <div ref={navIndicatorRef} className="relative space-y-0.5">
              <span
                aria-hidden="true"
                style={navIndicatorStyle}
                className="pointer-events-none absolute inset-x-0 top-0 rounded-[var(--radius-md)] bg-[var(--surface-2)]"
              />
              {navModules.map((mod) => {
                const route = mod.route ?? '/overview'
                const active = isModuleRouteActive(mod.id, route, pathname)
                return (
                  <SidebarTooltip key={mod.id} collapsed={collapsed} label={mod.label}>
                    <Link
                      to={getModuleHref(mod.id, route)}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'relative z-[1] flex h-8 items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 text-[length:var(--text-sm)] transition-colors duration-[var(--m-in)] no-underline',
                        collapsed && 'justify-center px-0',
                        active
                          ? 'font-medium text-[var(--ink)]'
                          : 'text-[var(--muted)] hover:bg-[var(--surface-2)]/60 hover:text-[var(--ink)]',
                      )}
                    >
                      <span className={cn(active && 'text-[var(--accent-ink)]')}>{MODULE_ICONS[mod.id]}</span>
                      {!collapsed && <span className="truncate">{mod.label}</span>}
                    </Link>
                  </SidebarTooltip>
                )
              })}
            </div>
          </nav>

          <div className={cn('space-y-1 p-2', collapsed && 'flex flex-col items-center')}>
            <SidebarTooltip collapsed={collapsed} label={`外观：${themeLabel}`}>
              <button
                type="button"
                onClick={cycleTheme}
                aria-label="切换主题模式"
                title={`外观：${themeLabel}`}
                className={cn(
                  'flex h-8 w-full items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 text-[length:var(--text-sm)] text-[var(--muted)] transition-colors duration-[var(--m-in)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer',
                  collapsed && 'w-9 justify-center px-0',
                )}
              >
                {themeIcon}
                {!collapsed && <span className="truncate">{themeLabel}</span>}
              </button>
            </SidebarTooltip>

            <SidebarTooltip collapsed={collapsed} label="设置">
              <Link
                to="/settings"
                aria-current={pathname.startsWith('/settings') ? 'page' : undefined}
                className={cn(
                  'flex h-8 w-full items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 text-[length:var(--text-sm)] transition-colors duration-[var(--m-in)] no-underline',
                  collapsed && 'w-9 justify-center px-0',
                  pathname.startsWith('/settings')
                    ? 'bg-[var(--surface-2)] font-medium text-[var(--ink)]'
                    : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]',
                )}
              >
                <Settings
                  className={cn('h-4 w-4 shrink-0', pathname.startsWith('/settings') && 'text-[var(--accent-ink)]')}
                />
                {!collapsed && <span className="truncate">设置</span>}
              </Link>
            </SidebarTooltip>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Compact Top Bar for Mobile / Tablet (< lg) */}
          <header className="flex shrink-0 flex-col border-b border-[var(--line)] bg-[var(--surface)] pt-[env(safe-area-inset-top)] lg:hidden">
            <div className="flex h-12 items-center justify-between gap-2 px-4">
              <Link to="/" className="flex shrink-0 items-center gap-2 font-semibold text-[var(--ink)] no-underline">
                <span className="flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--ink)] text-[var(--bg)]">
                  <Code2 className="h-3.5 w-3.5" />
                </span>
                <span className="text-[length:var(--text-base)] tracking-[-0.02em]">{config.brandName}</span>
              </Link>

              <div className="flex items-center gap-1">
                {paletteEnabled && (
                  <button
                    type="button"
                    aria-label="打开命令面板"
                    onClick={() => setPaletteOpen(true)}
                    className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    <Search className="h-4 w-4" />
                  </button>
                )}
                {captureEnabled && (
                  <button
                    type="button"
                    aria-label="快速新建"
                    onClick={() => setCaptureOpen(true)}
                    className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label="切换主题模式"
                  onClick={cycleTheme}
                  className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
                >
                  {themeIcon}
                </button>
                <Link
                  to="/settings"
                  aria-label="设置"
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] hover:bg-[var(--surface-2)]',
                    pathname.startsWith('/settings') ? 'bg-[var(--surface-2)] text-[var(--ink)]' : 'text-[var(--muted)]',
                  )}
                >
                  <Settings className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <nav
              aria-label="移动端主导航"
              className="fc-no-scrollbar flex items-center gap-1 overflow-x-auto px-4 pb-2 whitespace-nowrap"
            >
              {navModules.map((mod) => {
                const route = mod.route ?? '/overview'
                const active = isModuleRouteActive(mod.id, route, pathname)
                return (
                  <Link
                    key={mod.id}
                    to={getModuleHref(mod.id, route)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'inline-flex h-8 shrink-0 items-center rounded-[var(--radius-sm)] px-3 text-[length:var(--text-xs)] transition-colors duration-[var(--m-in)] no-underline',
                      active ? 'bg-[var(--surface-2)] font-medium text-[var(--ink)]' : 'text-[var(--muted)] hover:text-[var(--ink)]',
                    )}
                  >
                    {mod.label}
                  </Link>
                )
              })}
            </nav>
          </header>

          <main
            className={cn(
              'min-w-0 flex-1',
              flush
                ? 'flex flex-col overflow-hidden'
                : 'fc-shell-main overflow-y-auto bg-[var(--surface)] lg:my-2 lg:mr-2 lg:rounded-[var(--radius-xl)] lg:border lg:border-[var(--line)]',
            )}
          >
            {flush ? (
              children
            ) : (
              <div className={cn('fc-page-enter', narrow ? 'fc-grid-narrow' : 'fc-grid-wide')}>{children}</div>
            )}
          </main>
        </div>

        {/* Lazy-mounted overlays: zero cost & zero store subscriptions until opened */}
        {paletteEnabled && paletteOpen && (
          <Suspense fallback={null}>
            <CommandPalette
              open={paletteOpen}
              onOpenChange={setPaletteOpen}
              onCapture={() => setCaptureOpen(true)}
            />
          </Suspense>
        )}
        {captureEnabled && captureOpen && (
          <Suspense fallback={null}>
            <QuickCapture open={captureOpen} onOpenChange={setCaptureOpen} />
          </Suspense>
        )}
      </div>
    </TooltipProvider>
  )
}
