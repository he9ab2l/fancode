import { Suspense, lazy, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import LandingApp from './pages/LandingApp'
import { StoreProvider } from './lib/store'
import { applyConfigToDom } from './core/config'
import { useConfigStore } from './stores/useConfigStore'

const OverviewApp = lazy(() => import('./pages/OverviewApp'))
const WorkspaceApp = lazy(() => import('./pages/WorkspaceApp'))
const WorkspaceListPage = lazy(() => import('./pages/WorkspaceListPage'))
const ProblemsApp = lazy(() => import('./pages/ProblemsApp'))
const NotesApp = lazy(() => import('./pages/NotesApp'))
const PlaygroundApp = lazy(() => import('./pages/PlaygroundApp'))
const StatsPage = lazy(() => import('./pages/StatsPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))

function AppRuntimeSync() {
  const { pathname } = useLocation()
  const config = useConfigStore((s) => s.config)
  const syncThemeFromSystem = useConfigStore((s) => s.syncThemeFromSystem)

  useEffect(() => {
    applyConfigToDom(config, false)
  }, [config])

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => syncThemeFromSystem()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [syncThemeFromSystem])

  useEffect(() => {
    const brand = config.brandName || 'fancode'
    const titles: Record<string, string> = {
      '/': `${brand} · 个人算法工作台`,
      '/overview': `概览 · ${brand}`,
      '/workspace': `工作空间 · ${brand}`,
      '/problems': `题库 · ${brand}`,
      '/lists': `题单 · ${brand}`,
      '/manage': `批量管理 · ${brand}`,
      '/notes': `知识库 · ${brand}`,
      '/templates': `代码模板 · ${brand}`,
      '/playground': `演草室 · ${brand}`,
      '/stats': `学习统计 · ${brand}`,
      '/settings': `设置与定制 · ${brand}`,
    }
    const matched = Object.keys(titles).find((k) => (k === '/' ? pathname === '/' : pathname.startsWith(k)))
    document.title = titles[matched ?? '/']
    window.scrollTo(0, 0)
    document.querySelector('main')?.scrollTo({ top: 0 })
  }, [pathname, config.brandName])

  return null
}

export default function App() {
  return (
    <StoreProvider>
      <AppRuntimeSync />
      <Suspense fallback={null}>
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
  )
}
