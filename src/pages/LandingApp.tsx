import { Link } from 'react-router-dom'
import { ArrowRight, Code2, Monitor, Moon, Sun } from 'lucide-react'
import { Button } from '../components/ui'
import { useStore } from '../lib/store'
import { useConfigStore } from '../stores/useConfigStore'

const modulesSummary = [
  { label: '编码台', value: 'Monaco · C/C++ · DiffEditor' },
  { label: '思维画板', value: 'Excalidraw · 题目关联快照' },
  { label: '调试理解', value: '步进变量 · AI 逻辑走查' },
  { label: '可调定制', value: '模块开关 · 配色 · 密度 · API' },
]

export default function LandingApp() {
  const { activeProblem } = useStore()
  const { config, resolvedTheme, updateConfig } = useConfigStore()

  const primaryEntry =
    config.defaultRoute === '/workspace' ? `/workspace/${activeProblem.id}` : config.defaultRoute

  const cycleTheme = () => {
    const next = config.themeMode === 'light' ? 'dark' : config.themeMode === 'dark' ? 'system' : 'light'
    updateConfig({ themeMode: next })
  }

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--ink)]">
      <header className="border-b border-[var(--line)] bg-[var(--surface)]">
        <div className="mx-auto flex h-13 max-w-[1000px] items-center justify-between px-5">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--ink)] text-[var(--bg)]">
              <Code2 className="h-3.5 w-3.5" />
            </span>
            <span className="flex flex-col leading-tight">
              <span className="text-[14px] font-semibold tracking-[-0.01em]">{config.brandName}</span>
              {config.brandSubtitle && <span className="text-[11px] text-[var(--faint)]">{config.brandSubtitle}</span>}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <Button size="icon-sm" variant="ghost" aria-label="切换主题" onClick={cycleTheme}>
              {config.themeMode === 'system' ? (
                <Monitor className="h-4 w-4" />
              ) : resolvedTheme === 'dark' ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </Button>
            <Button size="sm" variant="ghost" asChild>
              <Link to="/settings">设置</Link>
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link to={primaryEntry}>
                <span>打开工作台</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1000px] px-5 py-12 md:py-16">
        <section className="max-w-xl space-y-4">
          <h1 className="text-[30px] font-semibold leading-[1.18] tracking-[-0.025em] text-[var(--ink)] md:text-[36px]">
            算法编码与推演工作台
          </h1>
          <p className="text-[14px] text-[var(--muted)]">
            读题、编码、画板、调试走查与笔记统计。
          </p>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Button size="md" variant="primary" asChild>
              <Link to={`/workspace/${activeProblem.id}`}>
                <span>进入编码台 (#{activeProblem.id})</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button size="md" variant="outline" asChild>
              <Link to="/overview">概览</Link>
            </Button>
            <Button size="md" variant="ghost" asChild>
              <Link to="/problems">题库</Link>
            </Button>
          </div>
        </section>

        <section className="mt-10 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)]">
          <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-2 text-[12px]">
            <span className="font-mono text-[var(--ink)]">
              #{activeProblem.id} {activeProblem.title} · {activeProblem.standard}
            </span>
            <Link to={`/workspace/${activeProblem.id}`} className="text-[12px] text-[var(--accent-ink)] no-underline hover:underline">
              打开 →
            </Link>
          </div>
          <pre className="overflow-x-auto bg-[var(--bg)] p-4 font-mono text-[12.5px] leading-6 text-[var(--ink-2)]">
            {activeProblem.files[0]?.content.split('\n').slice(0, 14).join('\n')}
          </pre>
        </section>

        <section className="mt-8 grid grid-cols-1 gap-px overflow-hidden rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--line)] sm:grid-cols-2">
          {modulesSummary.map((item) => (
            <div key={item.label} className="flex items-center justify-between bg-[var(--surface)] px-4 py-3 text-[13px]">
              <span className="font-medium text-[var(--ink)]">{item.label}</span>
              <span className="text-[12px] text-[var(--muted)]">{item.value}</span>
            </div>
          ))}
        </section>
      </main>
    </div>
  )
}
