import { Suspense, lazy, useEffect } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import AppShell from './components/AppShell'
import { ErrorBoundary, RouteLoading } from './components/ErrorBoundary'
import LandingApp from './pages/LandingApp'
import { StoreProvider } from './lib/store'
import { useConfigStore } from './stores/useConfigStore'

const OverviewApp = lazy(() => import('./pages/OverviewApp'))
const WorkspaceApp = lazy(() => import('./pages/WorkspaceApp'))
const WorkspaceListPage = lazy(() => import('./pages/WorkspaceListPage'))
const ProblemsApp = lazy(() => import('./pages/ProblemsApp'))
const NotesApp = lazy(() => import('./pages/NotesApp'))
const PlaygroundApp = lazy(() => import('./pages/PlaygroundApp'))
const StatsPage = lazy(() => import('./pages/StatsPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))

/** 首次渲染后空闲时预取其余页面 chunk，避免首次点导航时再出现加载空窗 */
const PREFETCH = [
  () => import('./pages/OverviewApp'),
  () => import('./pages/WorkspaceApp'),
  () => import('./pages/WorkspaceListPage'),
  () => import('./pages/ProblemsApp'),
  () => import('./pages/NotesApp'),
  () => import('./pages/PlaygroundApp'),
  () => import('./pages/StatsPage'),
  () => import('./pages/SettingsPage'),
]

function AppRuntimeSync() {
  const { pathname } = useLocation()
  const config = useConfigStore((s) => s.config)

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

  // 空闲预取只需在应用挂载时触发一次，不要在每次切路由时重复执行
  useEffect(() => {
    const ric =
      typeof window !== 'undefined' && 'requestIdleCallback' in window
        ? window.requestIdleCallback
        : (cb: () => void) => window.setTimeout(cb, 240)
    let cancelled = false
    const handle = ric(() => {
      if (cancelled) return
      PREFETCH.forEach((load) => void load().catch(() => {}))
    })
    return () => {
      cancelled = true
      if ('cancelIdleCallback' in window && typeof handle === 'number') {
        window.cancelIdleCallback(handle)
      }
    }
  }, [])

  return null
}

/**
 * 持久外壳：侧栏与主容器在路由切换时不再卸载重建，只替换内容区。
 * 工作台走 flush 布局（贴边三栏），其余页面走带内边距的文档布局。
 */
function ShellLayout() {
  const { pathname } = useLocation()
  const flush = pathname.startsWith('/workspace/')

  return (
    <AppShell flush={flush}>
      <ErrorBoundary resetKey={pathname}>
        <Suspense fallback={<RouteLoading />}>
          <Outlet />
        </Suspense>
      </ErrorBoundary>
    </AppShell>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <AppRuntimeSync />
      <Routes>
        <Route path="/" element={<LandingApp />} />
        <Route element={<ShellLayout />}>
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
          <Route path="/stats/records" element={<StatsPage />} />
          <Route path="/stats/review" element={<Navigate to="/stats/records" replace />} />
          <Route path="/stats/history" element={<Navigate to="/stats/records" replace />} />
          <Route path="/stats/skills" element={<Navigate to="/stats" replace />} />
          <Route path="/settings" element={<SettingsPage />} />
          {/* Legacy redirects */}
          <Route path="/ide" element={<Navigate to="/workspace" replace />} />
          <Route path="/debug" element={<Navigate to="/workspace" replace />} />
          <Route path="/canvas" element={<Navigate to="/workspace" replace />} />
          <Route path="/knowledge" element={<Navigate to="/notes" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </StoreProvider>
  )
}
