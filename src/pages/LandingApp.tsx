import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Code2, Monitor, Moon, Sun } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { Button } from '../components/ui'
import { selectActiveProblem, useStoreShallow } from '../lib/store'
import { nextThemeMode } from '../lib/theme'
import { cn } from '../lib/utils'
import { useConfigStore } from '../stores/useConfigStore'

const CAPABILITIES = [
  {
    name: '编码与多文件联编',
    detail: '内置 C / C++20 语法高亮、断点槽位、快捷键快照、并排 Diff，并支持本地多文件真实编译运行。',
    to: '/workspace',
    action: '打开编码台',
  },
  {
    name: '手绘推演画板',
    detail: '每道题独立绑定 Excalidraw 画板，随题目保存状态快照并按需回滚。',
    to: '/workspace',
    action: '进入画板',
  },
  {
    name: '单步轨迹与走查',
    detail: '沿执行帧观察变量、调用栈与断点暂停，可直连或经本地服务转发 OpenAI 兼容模型走查。',
    to: '/problems',
    action: '浏览题库',
  },
  {
    name: '笔记、模板与统计',
    detail: '支持 Markdown 与 KaTeX 数学公式、自定义算法模板、专注计时与目标进度汇总。',
    to: '/notes',
    action: '查看知识库',
  },
]

export default function LandingApp() {
  const { problems, activeProblem, selectProblem } = useStoreShallow((s) => ({
    problems: s.problems,
    activeProblem: selectActiveProblem(s),
    selectProblem: s.selectProblem,
  }))
  const { brandName, defaultRoute, themeMode, resolvedTheme, updateConfig } = useConfigStore(
    useShallow((s) => ({
      brandName: s.config.brandName,
      defaultRoute: s.config.defaultRoute,
      themeMode: s.config.themeMode,
      resolvedTheme: s.resolvedTheme,
      updateConfig: s.updateConfig,
    })),
  )

  const featuredProblems = problems.slice(0, 4)
  const [previewId, setPreviewId] = useState(activeProblem.id)
  const previewProblem = featuredProblems.find((p) => p.id === previewId) ?? activeProblem
  const previewFile = previewProblem.files[0]
  const previewLines = (previewFile?.content ?? '').split('\n').slice(0, 14)

  const primaryEntry =
    defaultRoute === '/workspace' ? `/workspace/${activeProblem.id}` : defaultRoute

  const cycleTheme = () => {
    updateConfig({ themeMode: nextThemeMode(themeMode) })
  }

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--ink)]">
      {/* Seamless borderless navigation bar (ADS 8px Grid) */}
      <header className="mx-auto flex h-14 max-w-[1120px] items-center justify-between px-4 sm:px-8">
        <Link to="/" className="flex items-center gap-2 text-[var(--ink)] no-underline">
          <span className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--ink)] text-[var(--bg)]">
            <Code2 className="h-4 w-4" />
          </span>
          <span className="text-[length:var(--text-md)] font-semibold leading-6 tracking-[-0.025em]">{brandName}</span>
        </Link>

        <nav aria-label="快捷入口" className="flex items-center gap-1 sm:gap-2">
          <Link
            to="/overview"
            className="hidden rounded-[var(--radius-md)] px-3 py-1.5 text-[length:var(--text-sm)] text-[var(--muted)] transition-colors duration-[var(--m-in)] hover:text-[var(--ink)] no-underline sm:inline-block"
          >
            概览
          </Link>
          <Link
            to="/problems"
            className="hidden rounded-[var(--radius-md)] px-3 py-1.5 text-[length:var(--text-sm)] text-[var(--muted)] transition-colors duration-[var(--m-in)] hover:text-[var(--ink)] no-underline sm:inline-block"
          >
            题库
          </Link>
          <Link
            to="/settings"
            className="rounded-[var(--radius-md)] px-3 py-1.5 text-[length:var(--text-sm)] text-[var(--muted)] transition-colors duration-[var(--m-in)] hover:text-[var(--ink)] no-underline"
          >
            设置
          </Link>
          <Button size="icon-sm" variant="ghost" aria-label="切换主题" onClick={cycleTheme}>
            {themeMode === 'system' ? (
              <Monitor className="h-4 w-4" />
            ) : resolvedTheme === 'dark' ? (
              <Moon className="h-4 w-4" />
            ) : (
              <Sun className="h-4 w-4" />
            )}
          </Button>
          <Button size="sm" variant="primary" asChild className="ml-1">
            <Link to={primaryEntry}>进入工作台</Link>
          </Button>
        </nav>
      </header>

      <main className="fc-page-enter mx-auto max-w-[1120px] px-4 pb-20 pt-10 sm:px-8 sm:pt-16">
        {/* Direct, plain-language opening */}
        <section className="max-w-[640px]">
          <h1 className="text-[length:var(--text-display)] font-semibold leading-[1.12] tracking-[-0.035em] text-[var(--ink)]">
            面向 C / C++ 的个人算法工作台
          </h1>
          <p className="mt-4 text-[length:var(--text-base)] leading-7 text-[var(--muted)]">
            在同一界面里读题、编码、手绘推演、回放调试轨迹与整理公式笔记。所有数据默认保存在本地浏览器，可按需接入本地编译服务或兼容模型接口。
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Button size="md" variant="primary" asChild>
              <Link to={`/workspace/${activeProblem.id}`}>
                <span>继续练习 #{activeProblem.id}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Link
              to="/overview"
              className="text-[length:var(--text-sm)] font-medium text-[var(--ink-2)] transition-colors duration-[var(--m-in)] hover:text-[var(--ink)] no-underline"
            >
              前往学习概览
            </Link>
          </div>
        </section>

        {/* Interactive live workspace stage */}
        <section
          aria-label="题库源码预览"
          className="mt-12 overflow-hidden rounded-[var(--radius-xl)] border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-raised)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-2">
            <div
              role="tablist"
              aria-label="切换预览题目"
              className="fc-no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
            >
              {featuredProblems.map((p) => {
                const selected = p.id === previewProblem.id
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setPreviewId(p.id)}
                    className={cn(
                      'inline-flex h-8 shrink-0 items-center rounded-[var(--radius-sm)] px-3 text-[length:var(--text-xs)] transition-colors duration-[var(--m-in)] cursor-pointer sm:h-7',
                      selected
                        ? 'bg-[var(--surface-2)] font-medium text-[var(--ink)]'
                        : 'text-[var(--muted)] hover:text-[var(--ink)]',
                    )}
                  >
                    <span className="mr-1.5 font-mono text-[length:var(--text-micro)] text-[var(--faint)] num">#{p.id}</span>
                    <span>{p.title}</span>
                  </button>
                )
              })}
            </div>

            <Link
              to={`/workspace/${previewProblem.id}`}
              onClick={() => selectProblem(previewProblem.id)}
              className="text-[length:var(--text-xs)] font-medium text-[var(--accent-ink)] no-underline hover:underline"
            >
              在编码台打开
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div className="overflow-x-auto bg-[var(--surface)] px-5 py-4">
              <div className="mb-3 flex items-center justify-between font-mono text-[length:var(--text-xs)] text-[var(--faint)]">
                <span>
                  {previewFile ? (previewFile.folder ? `${previewFile.folder}/${previewFile.name}` : previewFile.name) : 'main.cpp'}
                </span>
                <span>
                  {previewProblem.standard} · {previewProblem.compiler}
                </span>
              </div>
              <pre className="m-0 font-mono text-[length:var(--text-xs)] leading-6 text-[var(--ink-2)]">
                {previewLines.map((line, i) => (
                  <div key={i} className="flex gap-4">
                    <span className="w-5 shrink-0 select-none text-right text-[length:var(--text-micro)] text-[var(--faint)] num">
                      {i + 1}
                    </span>
                    <span className="whitespace-pre">{line || ' '}</span>
                  </div>
                ))}
              </pre>
            </div>

            <div className="flex flex-col justify-between gap-6 border-t border-[var(--line)] bg-[var(--bg)]/60 p-5 lg:border-l lg:border-t-0">
              <div className="space-y-3">
                <div className="text-[length:var(--text-xs)] text-[var(--muted)]">
                  {previewProblem.source} · {previewProblem.difficulty} · {previewProblem.status}
                </div>
                <p className="text-[length:var(--text-sm)] leading-6 text-[var(--ink-2)]">
                  {previewProblem.ideaNote || previewProblem.statement}
                </p>
              </div>

              <div className="space-y-2 font-mono text-[length:var(--text-xs)] text-[var(--muted)] num">
                <div className="flex justify-between">
                  <span>时间复杂度</span>
                  <span className="text-[var(--ink)]">{previewProblem.timeComplexity}</span>
                </div>
                <div className="flex justify-between">
                  <span>空间复杂度</span>
                  <span className="text-[var(--ink)]">{previewProblem.spaceComplexity}</span>
                </div>
                <div className="flex justify-between">
                  <span>画板 / 调试帧</span>
                  <span className="text-[var(--ink)]">
                    {previewProblem.boards.length} 块 / {previewProblem.debugFrames.length} 帧
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Proximity-grouped capability overview */}
        <section aria-label="核心能力" className="mt-16 grid grid-cols-1 gap-x-12 gap-y-8 sm:grid-cols-2">
          {CAPABILITIES.map((item) => (
            <div key={item.name} className="space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-[length:var(--text-md)] font-semibold leading-6 tracking-[-0.015em] text-[var(--ink)]">
                  {item.name}
                </h2>
                <Link
                  to={item.to}
                  className="text-[length:var(--text-xs)] text-[var(--muted)] transition-colors duration-[var(--m-in)] hover:text-[var(--ink)] no-underline"
                >
                  {item.action}
                </Link>
              </div>
              <p className="text-[length:var(--text-sm)] leading-6 text-[var(--muted)]">{item.detail}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  )
}
