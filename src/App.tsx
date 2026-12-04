import { useEffect, useState } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import Dashboard from './pages/Dashboard'
import IdeApp from './pages/IdeApp'
import DebugApp from './pages/DebugApp'
import ProblemsApp from './pages/ProblemsApp'
import CanvasApp from './pages/CanvasApp'
import KnowledgeApp from './pages/KnowledgeApp'

function RouteTitle() {
  const { pathname } = useLocation()
  useEffect(() => {
    const map: Record<string, string> = {
      '/': '学习概览',
      '/ide': '代码实验室',
      '/debug': '调试观察',
      '/problems': '题目库',
      '/canvas': '思维画板',
      '/knowledge': '知识与统计',
    }
    const key = Object.keys(map).find((k) => (k === '/' ? pathname === '/' : pathname.startsWith(k)))
    document.title = `${map[key ?? '/']} · Workstation`
    document.querySelector('main')?.scrollTo({ top: 0 })
  }, [pathname])
  return null
}

export default function App() {
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])

  return (
    <>
      <div className="ambient" aria-hidden="true" />
      <RouteTitle />
      <div className={ready ? undefined : 'sr-only'}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/ide" element={<IdeApp />} />
          <Route path="/debug" element={<DebugApp />} />
          <Route path="/problems" element={<ProblemsApp />} />
          <Route path="/canvas" element={<CanvasApp />} />
          <Route path="/knowledge" element={<KnowledgeApp />} />
          <Route path="*" element={<Dashboard />} />
        </Routes>
      </div>
    </>
  )
}
