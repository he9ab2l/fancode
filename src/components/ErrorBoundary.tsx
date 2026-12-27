import { Component, type ErrorInfo, type ReactNode } from 'react'
import { RotateCcw } from 'lucide-react'
import { Button } from './ui'

interface ErrorBoundaryProps {
  children: ReactNode
  compact?: boolean
  title?: string
  description?: string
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
      message: error instanceof Error ? error.message : '页面渲染时发生未知异常',
    }
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('[ErrorBoundary]', error, info.componentStack)
    }
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' })
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }

    const title = this.props.title ?? (this.props.compact ? '组件加载失败' : '页面渲染出现异常')
    const description =
      this.props.description ?? '本地数据已保留。你可以重试加载当前区域，或刷新页面恢复。'

    if (this.props.compact) {
      return (
        <div
          role="alert"
          className="flex h-full min-h-[160px] flex-col items-center justify-center gap-3 p-5 text-center"
        >
          <div className="space-y-1">
            <p className="text-[length:var(--text-base)] font-medium text-[var(--ink)]">{title}</p>
            <p className="max-w-xs text-[length:var(--text-xs)] text-[var(--muted)]">{this.state.message || description}</p>
          </div>
          <Button size="sm" variant="outline" onClick={this.handleReset}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>重试</span>
          </Button>
        </div>
      )
    }

    return (
      <div
        role="alert"
        className="flex min-h-dvh flex-col items-center justify-center bg-[var(--bg)] px-6 py-12 text-center text-[var(--ink)]"
      >
        <div className="w-full max-w-md space-y-5">
          <div className="space-y-2">
            <h1 className="text-[length:var(--text-xl)] font-semibold tracking-[-0.02em] text-[var(--ink)]">{title}</h1>
            <p className="text-[length:var(--text-base)] leading-relaxed text-[var(--muted)]">{description}</p>
            {this.state.message && (
              <pre className="mt-3 overflow-x-auto rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-left font-mono text-[length:var(--text-xs)] text-[var(--bad)]">
                {this.state.message}
              </pre>
            )}
          </div>
          <div className="flex items-center justify-center gap-2.5">
            <Button size="md" variant="primary" onClick={this.handleReset}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>重试加载</span>
            </Button>
            <Button size="md" variant="outline" onClick={() => window.location.assign('/overview')}>
              返回概览
            </Button>
          </div>
        </div>
      </div>
    )
  }
}
