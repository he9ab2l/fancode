import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Button } from './ui'

interface Props {
  children: ReactNode
  /** 变化时自动清空错误并重试渲染（路由切换用） */
  resetKey?: string
}

interface State {
  error: Error | null
}

/** 路由级错误边界：任何页面渲染抛错都给出可恢复界面，而不是整页空白 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[fancode] 页面渲染失败', error, info.componentStack)
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) {
      this.setState({ error: null })
    }
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <div className="w-full max-w-[420px] rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-5 text-center">
          <h1 className="text-[14px] font-semibold text-[var(--ink)]">这个页面没能加载出来</h1>
          <p className="mt-2 text-[12.5px] text-[var(--muted)]">
            可能是页面模块加载失败或渲染出错。刷新可以重试；本地数据保存在浏览器里，没有丢失。
          </p>
          <p className="mt-2 break-all font-mono text-[11px] text-[var(--faint)]">{this.state.error.message}</p>
          <div className="mt-4 flex items-center justify-center gap-2">
            <Button variant="ghost" asChild>
              <Link to="/overview">返回概览</Link>
            </Button>
            <Button variant="primary" onClick={() => window.location.reload()}>
              刷新页面
            </Button>
          </div>
        </div>
      </div>
    )
  }
}

/** 懒加载路由的占位骨架 */
export function RouteLoading() {
  return (
    <div className="space-y-3 p-6" role="status" aria-live="polite">
      <span className="sr-only">正在加载页面…</span>
      <div className="h-4 w-32 animate-pulse rounded-[var(--radius-sm)] bg-[var(--surface-2)]" />
      <div className="h-3 w-full max-w-[420px] animate-pulse rounded-[var(--radius-sm)] bg-[var(--surface-2)]" />
      <div className="h-3 w-full max-w-[320px] animate-pulse rounded-[var(--radius-sm)] bg-[var(--surface-2)]" />
      <div className="h-[220px] w-full animate-pulse rounded-[var(--radius-lg)] bg-[var(--surface-2)]" />
    </div>
  )
}
