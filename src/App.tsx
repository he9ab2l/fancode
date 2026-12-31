import { useEffect } from 'react'
import ErrorBoundary from './components/ErrorBoundary'
import { WincWorkbench } from './components/ide/WincWorkbench'
import { applyConfigToDocument } from './core/config'
import { useConfigStore } from './stores/useConfigStore'

export default function App() {
  const config = useConfigStore((s) => s.config)

  useEffect(() => {
    applyConfigToDocument(config)
  }, [config])

  return (
    <ErrorBoundary>
      <WincWorkbench />
    </ErrorBoundary>
  )
}
