import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  BarChart3,
  BookOpen,
  Code2,
  FileCode2,
  LayoutDashboard,
  ListTodo,
  Menu,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Sun,
} from 'lucide-react'
import { getOrderedNavModules, isModuleEnabled } from '../core/config'
import type { ModuleId } from '../core/modules'
import { useStore } from '../lib/store'
import { cn } from '../lib/utils'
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

export default function AppShell({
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
    const next = config.themeMode === 'light' ? 'dark' : config.themeMode === 'dark' ? 'system' : 'light'
    updateConfig({ themeMode: next })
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
    <TooltipProvider delayDuration={250}>
      <div className="flex h-dvh w-full overflow-hidden bg-[var(--bg)] text-[var(--ink)]">
        {/* Desktop Sidebar Rail — sits softly on outer shell canvas without hard seam */}
        <aside
          className={cn(
            'hidden shrink-0 flex-col bg-transparent lg:flex',
            collapsed ? 'w-[56px]' : 'w-[212px]',
          )}
        >
          <div
            className={cn(
              'flex h-11 shrink-0 items-center',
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
                <span className="truncate text-[13.5px] font-semibold leading-tight tracking-[-0.01em]">
                  {config.brandName}
                </span>
              </Link>
            )}
            <button
              type="button"
              aria-label={collapsed ? '展开侧栏' : '收起侧栏'}
              title={collapsed ? '展开侧栏' : '收起侧栏'}
              onClick={() => updateConfig({ sidebarCollapsed: !collapsed })}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-3.5 w-3.5" />}
            </button>
          </div>

          {(paletteEnabled || captureEnabled) && (
            <div className={cn('flex flex-col gap-1 px-2 py-1.5', collapsed && 'items-center')}>
              {paletteEnabled && (
                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  aria-label="打开命令面板"
                  className={cn(
                    'flex h-8 items-center justify-between rounded-[var(--radius-md)] px-2.5 text-[12px] text-[var(--muted)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer',
                    collapsed && 'w-9 justify-center px-0',
                  )}
                >
                  <span className="flex items-center gap-2">
                    <Search className="h-3.5 w-3.5 shrink-0" />
                    {!collapsed && <span>搜索与命令</span>}
                  </span>
                  {!collapsed && <kbd className="font-mono text-[11px] text-[var(--faint)]">⌘K</kbd>}
                </button>
              )}
              {captureEnabled && (
                <button
                  type="button"
                  onClick={() => setCaptureOpen(true)}
                  aria-label="快速新建"
                  className={cn(
                    'flex h-8 items-center justify-between rounded-[var(--radius-md)] px-2.5 text-[12.5px] text-[var(--ink-2)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer',
                    collapsed && 'w-9 justify-center px-0',
                  )}
                >
                  <span className="flex items-center gap-2">
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    {!collapsed && <span>快速新建</span>}
                  </span>
                  {!collapsed && <kbd className="font-mono text-[11px] text-[var(--faint)]">⌘J</kbd>}
                </button>
              )}
            </div>
          )}

          <nav aria-label="主导航" className="flex-1 space-y-0.5 overflow-y-auto p-2">
            {navModules.map((mod) => {
              const route = mod.route ?? '/overview'
              const active = isRouteActive(route)
              const link = (
                <Link
                  key={mod.id}
                  to={getModuleHref(mod.id, route)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex h-8 items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 text-[13px] transition-colors no-underline',
                    collapsed && 'justify-center px-0',
                    active
                      ? 'bg-[var(--surface-2)] font-medium text-[var(--ink)]'
                      : 'text-[var(--muted)] hover:bg-[var(--surface-2)]/70 hover:text-[var(--ink)]',
                  )}
                >
                  <span className={cn(active && 'text-[var(--accent)]')}>{MODULE_ICONS[mod.id]}</span>
                  {!collapsed && <span className="truncate">{mod.label}</span>}
                </Link>
              )

              if (!collapsed) return link
              return (
                <Tooltip key={mod.id}>
                  <TooltipTrigger asChild>{link}</TooltipTrigger>
                  <TooltipContent side="right">{mod.label}</TooltipContent>
                </Tooltip>
              )
            })}
          </nav>

          <div className={cn('p-2 space-y-0.5', collapsed && 'flex flex-col items-center')}>
            <button
              type="button"
              onClick={cycleTheme}
              aria-label="切换主题模式"
              title={`外观：${config.themeMode === 'system' ? '跟随系统' : resolvedTheme === 'dark' ? '深色' : '浅色'}`}
              className={cn(
                'flex h-8 w-full items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 text-[12.5px] text-[var(--muted)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer',
                collapsed && 'w-9 justify-center px-0',
              )}
            >
              {config.themeMode === 'system' ? (
                <Monitor className="h-3.5 w-3.5 shrink-0" />
              ) : resolvedTheme === 'dark' ? (
                <Moon className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Sun className="h-3.5 w-3.5 shrink-0" />
              )}
              {!collapsed && (
                <span className="truncate">
                  {config.themeMode === 'system' ? '跟随系统' : resolvedTheme === 'dark' ? '深色模式' : '浅色模式'}
                </span>
              )}
            </button>

            <Link
              to="/settings"
              aria-current={pathname.startsWith('/settings') ? 'page' : undefined}
              className={cn(
                'flex h-8 w-full items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 text-[12.5px] transition-colors no-underline',
                collapsed && 'w-9 justify-center px-0',
                pathname.startsWith('/settings')
                  ? 'bg-[var(--surface-2)] font-medium text-[var(--ink)]'
                  : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]',
              )}
            >
              <Settings className={cn('h-3.5 w-3.5 shrink-0', pathname.startsWith('/settings') && 'text-[var(--accent)]')} />
              {!collapsed && <span className="truncate">设置与定制</span>}
            </Link>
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
            <button
              type="button"
              aria-label="打开导航菜单"
              aria-expanded={navOpen}
              onClick={() => setNavOpen(true)}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
          </header>

          <main
            className={cn(
              'min-w-0 flex-1',
              flush
                ? 'flex flex-col overflow-hidden'
                : 'overflow-y-auto bg-[var(--surface)] p-[var(--density-pad)] pb-[max(var(--density-pad),env(safe-area-inset-bottom))] md:px-[calc(var(--density-pad)+16px)] lg:my-2 lg:mr-2 lg:rounded-[12px] lg:border lg:border-[var(--line)]',
            )}
          >
            {flush ? children : <div className="mx-auto w-full max-w-[1120px]">{children}</div>}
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
                <span className="truncate">设置与定制</span>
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
