import { Suspense, lazy, useEffect } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import AppShell from './components/AppShell'
import ErrorBoundary from './components/ErrorBoundary'
import { StoreProvider } from './lib/store'
import { useConfigStore } from './stores/useConfigStore'

const loadOverview = () => import('./pages/OverviewApp')
const loadWorkspaceList = () => import('./pages/WorkspaceListPage')
const loadWorkspace = () => import('./pages/WorkspaceApp')
const loadProblems = () => import('./pages/ProblemsApp')
const loadNotes = () => import('./pages/NotesApp')
const loadPlayground = () => import('./pages/PlaygroundApp')
const loadStats = () => import('./pages/StatsPage')
const loadSettings = () => import('./pages/SettingsPage')

const LandingApp = lazy(() => import('./pages/LandingApp'))
const OverviewApp = lazy(loadOverview)
const WorkspaceApp = lazy(loadWorkspace)
const WorkspaceListPage = lazy(loadWorkspaceList)
const ProblemsApp = lazy(loadProblems)
const NotesApp = lazy(loadNotes)
const PlaygroundApp = lazy(loadPlayground)
const StatsPage = lazy(loadStats)
const SettingsPage = lazy(loadSettings)

const ROUTE_TITLES: [string, (brand: string) => string][] = [
  ['/overview', (b) => `概览 · ${b}`],
  ['/workspace', (b) => `编码台 · ${b}`],
  ['/problems', (b) => `题库 · ${b}`],
  ['/lists', (b) => `题单 · ${b}`],
  ['/manage', (b) => `批量管理 · ${b}`],
  ['/notes', (b) => `知识库 · ${b}`],
  ['/templates', (b) => `代码模板 · ${b}`],
  ['/playground', (b) => `演草室 · ${b}`],
  ['/stats', (b) => `统计 · ${b}`],
  ['/settings', (b) => `设置 · ${b}`],
]

function AppRuntimeSync() {
  const { pathname } = useLocation()
  const brandName = useConfigStore((s) => s.config.brandName)
  const syncThemeFromSystem = useConfigStore((s) => s.syncThemeFromSystem)

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => syncThemeFromSystem()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [syncThemeFromSystem])

  useEffect(() => {
    const brand = brandName || 'fancode'
    const matched = ROUTE_TITLES.find(([prefix]) => pathname.startsWith(prefix))
    document.title = matched ? matched[1](brand) : `${brand} · 算法代码工作台`
    window.scrollTo(0, 0)
    document.querySelector('main')?.scrollTo({ top: 0 })
  }, [pathname, brandName])

  // 空闲预取高频轻量页面分包，消除切页首帧等待闪烁（跳过重依赖的编码台/演草室）
  useEffect(() => {
    if (typeof window === 'undefined') return
    const prefetch = () => {
      void loadOverview()
      void loadProblems()
      void loadNotes()
      void loadStats()
      void loadSettings()
      void loadWorkspaceList()
    }
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(prefetch, { timeout: 2500 })
      return () => window.cancelIdleCallback(id)
    }
    const timer = globalThis.setTimeout(prefetch, 1200)
    return () => globalThis.clearTimeout(timer)
  }, [])

  return null
}

function FullPageFallback() {
  return (
    <div
      aria-busy="true"
      className="flex min-h-dvh items-center justify-center bg-[var(--bg)] text-[length:var(--text-sm)] text-[var(--muted)]"
    >
      正在加载…
    </div>
  )
}

function ShellContentFallback() {
  return (
    <div
      aria-busy="true"
      className="flex min-h-[240px] flex-1 items-center justify-center text-[length:var(--text-sm)] text-[var(--muted)]"
    >
      正在加载…
    </div>
  )
}

function PersistentShellLayout() {
  const { pathname } = useLocation()
  const flush = /^\/workspace\/.+/.test(pathname) || pathname.startsWith('/playground')
  const narrow = pathname.startsWith('/settings')

  return (
    <AppShell flush={flush} narrow={narrow}>
      <ErrorBoundary compact>
        <Suspense fallback={<ShellContentFallback />}>
          <Outlet />
        </Suspense>
      </ErrorBoundary>
    </AppShell>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <AppRuntimeSync />
        <Routes>
          <Route
            path="/"
            element={
              <Suspense fallback={<FullPageFallback />}>
                <LandingApp />
              </Suspense>
            }
          />
          <Route element={<PersistentShellLayout />}>
            <Route path="/overview" element={<OverviewApp />} />
            <Route path="/workspace" element={<WorkspaceListPage />} />
            <Route path="/workspace/:id" element={<WorkspaceApp />} />
            <Route path="/problems" element={<ProblemsApp />} />
            <Route path="/problems/:slug" element={<ProblemsApp />} />
            <Route path="/lists" element={<ProblemsApp initialTab="lists" />} />
            <Route path="/lists/:name" element={<ProblemsApp initialTab="lists" />} />
            <Route path="/manage" element={<ProblemsApp initialTab="batch" />} />
            <Route path="/notes" element={<NotesApp />} />
            <Route path="/notes/:id" element={<NotesApp />} />
            <Route path="/templates" element={<NotesApp initialTab="templates" />} />
            <Route path="/playground" element={<PlaygroundApp />} />
            <Route path="/stats" element={<StatsPage />} />
            <Route path="/stats/review" element={<Navigate to="/stats" replace />} />
            <Route path="/stats/history" element={<StatsPage />} />
            <Route path="/stats/skills" element={<Navigate to="/stats" replace />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
          {/* Legacy redirects */}
          <Route path="/ide" element={<Navigate to="/workspace" replace />} />
          <Route path="/debug" element={<Navigate to="/workspace" replace />} />
          <Route path="/canvas" element={<Navigate to="/workspace" replace />} />
          <Route path="/knowledge" element={<Navigate to="/notes" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </StoreProvider>
    </ErrorBoundary>
  )
}
