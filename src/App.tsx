import { Suspense, lazy, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import LandingApp from './pages/LandingApp'
import { StoreProvider } from './lib/store'

const OverviewApp = lazy(() => import('./pages/OverviewApp'))
const WorkspaceApp = lazy(() => import('./pages/WorkspaceApp'))
const WorkspaceListPage = lazy(() => import('./pages/WorkspaceListPage'))
const ProblemsApp = lazy(() => import('./pages/ProblemsApp'))
const NotesApp = lazy(() => import('./pages/NotesApp'))
const PlaygroundApp = lazy(() => import('./pages/PlaygroundApp'))
const StatsPage = lazy(() => import('./pages/StatsPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))

function RouteMeta() {
  const { pathname } = useLocation()
  useEffect(() => {
    const titles: Record<string, string> = {
      '/': 'fancode · 个人算法工作台',
      '/overview': '概览 · fancode',
      '/workspace': '工作空间 · fancode',
      '/problems': '题库 · fancode',
      '/notes': '知识库 · fancode',
      '/playground': '演草室 · fancode',
      '/stats': '统计 · fancode',
      '/settings': '设置 · fancode',
    }
    const matched = Object.keys(titles).find((k) => (k === '/' ? pathname === '/' : pathname.startsWith(k)))
    document.title = titles[matched ?? '/']
    window.scrollTo(0, 0)
    document.querySelector('main')?.scrollTo({ top: 0 })
  }, [pathname])
  return null
}

export default function App() {
  return (
    <StoreProvider>
      <RouteMeta />
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<LandingApp />} />
          <Route path="/overview" element={<OverviewApp />} />
          <Route path="/workspace" element={<WorkspaceListPage />} />
          <Route path="/workspace/:id" element={<WorkspaceApp />} />
          <Route path="/problems" element={<ProblemsApp />} />
          <Route path="/notes" element={<NotesApp />} />
          <Route path="/playground" element={<PlaygroundApp />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          {/* Legacy route redirects so old bookmarks keep working */}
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
