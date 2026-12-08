import { Link } from 'react-router-dom'
import { ArrowRight, Code2, Moon, Sun } from 'lucide-react'
import { Button } from '../components/ui'
import { useStore } from '../lib/store'
import { useConfigStore } from '../stores/useConfigStore'

const quickLinks = [
  { to: '/overview', label: '概览' },
  { to: '/problems', label: '题库' },
  { to: '/notes', label: '知识库' },
  { to: '/stats', label: '统计' },
]

export default function LandingApp() {
  const { activeProblem } = useStore()
  const { config, resolvedTheme, updateConfig } = useConfigStore()

  const primaryEntry =
    config.defaultRoute === '/workspace' ? `/workspace/${activeProblem.id}` : config.defaultRoute

  const toggleTheme = () => {
    updateConfig({ themeMode: resolvedTheme === 'dark' ? 'light' : 'dark' })
  }

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--ink)]">
      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--surface)]">
        <div className="mx-auto flex h-13 max-w-[960px] items-center justify-between px-5">
          <Link to="/" className="flex items-center gap-2 text-[var(--ink)] no-underline">
            <span className="flex h-6.5 w-6.5 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--ink)] text-[var(--bg)] shadow-[var(--shadow-btn)]">
              <Code2 className="h-3.5 w-3.5" />
            </span>
            <span className="text-[14px] font-semibold tracking-[-0.015em]">{config.brandName}</span>
          </Link>

          <div className="flex items-center gap-1">
            {quickLinks.map((item) => (
              <Button key={item.to} size="sm" variant="ghost" asChild className="hidden sm:inline-flex">
                <Link to={item.to}>{item.label}</Link>
              </Button>
            ))}
            <Button size="icon-sm" variant="ghost" aria-label="切换主题" onClick={toggleTheme}>
              {resolvedTheme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
            </Button>
            <Button size="sm" variant="ghost" asChild>
              <Link to="/settings">设置</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[960px] px-5 py-8 md:py-12">
        <section className="fc-view-enter flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.025em] text-[var(--ink)] md:text-[28px]">
            {config.brandName}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" asChild>
              <Link to={primaryEntry === `/workspace/${activeProblem.id}` ? '/overview' : primaryEntry}>
                概览
              </Link>
            </Button>
            <Button size="sm" variant="primary" asChild>
              <Link to={`/workspace/${activeProblem.id}`}>
                <span>进入编码台</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </section>

        <section
          className="fc-view-enter mt-6 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-card)]"
          style={{ animationDelay: '50ms' }}
        >
          <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-2.5 text-[12px]">
            <span className="flex items-center gap-2 font-mono text-[var(--ink)]">
              <span className="text-[var(--accent-ink)] num">{activeProblem.id}.</span>
              <span className="font-sans font-medium">{activeProblem.title}</span>
              <span className="text-[var(--faint)]">{activeProblem.standard}</span>
            </span>
            <Link
              to={`/workspace/${activeProblem.id}`}
              className="fc-press inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-2 py-1 text-[12px] font-medium text-[var(--accent-ink)] no-underline hover:bg-[var(--accent-soft)]"
            >
              <span>继续</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <pre className="overflow-x-auto bg-[var(--bg)]/70 p-5 font-mono text-[12.5px] leading-6 text-[var(--ink-2)]">
            {activeProblem.files[0]?.content.split('\n').slice(0, 14).join('\n')}
          </pre>
        </section>
      </main>
    </div>
  )
}
