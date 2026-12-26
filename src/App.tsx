import { Suspense, lazy, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import ErrorBoundary from './components/ErrorBoundary'
import { StoreProvider } from './lib/store'
import { useConfigStore } from './stores/useConfigStore'

const LandingApp = lazy(() => import('./pages/LandingApp'))
const OverviewApp = lazy(() => import('./pages/OverviewApp'))
const WorkspaceApp = lazy(() => import('./pages/WorkspaceApp'))
const WorkspaceListPage = lazy(() => import('./pages/WorkspaceListPage'))
const ProblemsApp = lazy(() => import('./pages/ProblemsApp'))
const NotesApp = lazy(() => import('./pages/NotesApp'))
const PlaygroundApp = lazy(() => import('./pages/PlaygroundApp'))
const StatsPage = lazy(() => import('./pages/StatsPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))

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

  return null
}

function RouteFallback() {
  return (
    <div
      aria-busy="true"
      className="flex min-h-dvh items-center justify-center bg-[var(--bg)] text-[13px] text-[var(--muted)]"
    >
      正在加载…
    </div>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <AppRuntimeSync />
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<LandingApp />} />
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
            <Route path="/stats/review" element={<StatsPage />} />
            <Route path="/stats/history" element={<StatsPage />} />
            <Route path="/stats/skills" element={<Navigate to="/stats" replace />} />
            <Route path="/settings" element={<SettingsPage />} />
            {/* Legacy redirects */}
            <Route path="/ide" element={<Navigate to="/workspace" replace />} />
            <Route path="/debug" element={<Navigate to="/workspace" replace />} />
            <Route path="/canvas" element={<Navigate to="/workspace" replace />} />
            <Route path="/knowledge" element={<Navigate to="/notes" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </StoreProvider>
    </ErrorBoundary>
  )
}
