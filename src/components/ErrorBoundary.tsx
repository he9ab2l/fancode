import { Component, type ErrorInfo, type ReactNode } from 'react'
import { RotateCcw } from 'lucide-react'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
  message: string
}

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : '界面渲染时发生未知异常',
    }
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('[ErrorBoundary]', error, info.componentStack)
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <div
        role="alert"
        className="flex h-dvh w-full flex-col items-center justify-center bg-[var(--frame)] p-6 text-center text-[var(--ink)]"
      >
        <div className="winc-island w-full max-w-md space-y-4 p-6">
          <h1 className="text-[15px] font-semibold text-[var(--ink)]">界面渲染出现异常</h1>
          <p className="text-[12.5px] text-[var(--muted)]">
            本地数据已保存在 IndexedDB 中，可点击重试恢复工作台。
          </p>
          {this.state.message && (
            <pre className="overflow-x-auto rounded-[6px] bg-[var(--group)] p-2.5 text-left font-mono text-[11.5px] text-[var(--bad)]">
              {this.state.message}
            </pre>
          )}
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-fill)] px-3 py-1.5 text-[12px] font-medium text-[var(--on-accent)] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>重试加载</span>
          </button>
        </div>
      </div>
    )
  }
}
