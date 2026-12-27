import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Command } from 'cmdk'
import Fuse from 'fuse.js'
import {
  BookOpen,
  Bug,
  Code2,
  Compass,
  PenTool,
  Play,
  Plus,
  Search,
  Settings,
  Sparkles,
  Star,
} from 'lucide-react'
import { getOrderedNavModules, isModuleEnabled } from '../core/config'
import { selectActiveProblem, useStoreShallow } from '../lib/store'
import { useConfigStore } from '../stores/useConfigStore'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui'

interface SearchEntry {
  id: string
  group: '导航' | '编码台' | '题目' | '知识库'
  title: string
  hint: string
  keywords: string[]
  run: () => void
  kind: 'nav' | 'action' | 'problem' | 'note' | 'star'
}

export default function CommandPalette({
  open,
  onOpenChange,
  onCapture,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCapture: () => void
}) {
  const navigate = useNavigate()
  const config = useConfigStore((s) => s.config)
  const {
    problems,
    notes,
    activeProblem,
    selectProblem,
    setShowCanvas,
    setShowDebug,
    setShowAi,
    runProblemWithBackend,
  } = useStoreShallow((s) => ({
    problems: s.problems,
    notes: s.notes,
    activeProblem: selectActiveProblem(s),
    selectProblem: s.selectProblem,
    setShowCanvas: s.setShowCanvas,
    setShowDebug: s.setShowDebug,
    setShowAi: s.setShowAi,
    runProblemWithBackend: s.runProblemWithBackend,
  }))
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (open) setQuery('')
  }, [open])

  const entries = useMemo<SearchEntry[]>(() => {
    const go = (to: string) => () => {
      navigate(to)
      onOpenChange(false)
    }

    const navEntries: SearchEntry[] = [
      ...getOrderedNavModules(config).map((mod) => ({
        id: `nav-${mod.id}`,
        group: '导航' as const,
        title: mod.label,
        hint: mod.route ?? '/overview',
        keywords: [mod.id, mod.description],
        kind: 'nav' as const,
        run: go(mod.id === 'workspace' ? `/workspace/${activeProblem.id}` : (mod.route ?? '/overview')),
      })),
      {
        id: 'nav-settings',
        group: '导航',
        title: '设置',
        hint: '/settings',
        keywords: ['config', 'theme', 'module', '外观', '开关'],
        kind: 'nav',
        run: go('/settings'),
      },
    ]

    const actionEntries: SearchEntry[] = [
      {
        id: 'act-run',
        group: '编码台',
        title: `运行 #${activeProblem.id} ${activeProblem.title}`,
        hint: '⌘Enter',
        keywords: ['run', 'execute', '编译'],
        kind: 'action',
        run: () => {
          void runProblemWithBackend(config.backend)
          navigate(`/workspace/${activeProblem.id}`)
          onOpenChange(false)
        },
      },
    ]

    if (isModuleEnabled(config, 'tool-canvas')) {
      actionEntries.push({
        id: 'act-canvas',
        group: '编码台',
        title: '打开推演画板',
        hint: 'Excalidraw',
        keywords: ['excalidraw', 'canvas', 'draw', '画板'],
        kind: 'action',
        run: () => {
          setShowCanvas(true)
          setShowDebug(false)
          setShowAi(false)
          navigate(`/workspace/${activeProblem.id}`)
          onOpenChange(false)
        },
      })
    }

    if (isModuleEnabled(config, 'tool-debug')) {
      actionEntries.push({
        id: 'act-debug',
        group: '编码台',
        title: '打开调试轨迹',
        hint: '步进 · 变量',
        keywords: ['debug', 'trace', 'step'],
        kind: 'action',
        run: () => {
          setShowDebug(true)
          setShowCanvas(false)
          setShowAi(false)
          navigate(`/workspace/${activeProblem.id}`)
          onOpenChange(false)
        },
      })
    }

    if (isModuleEnabled(config, 'tool-ai')) {
      actionEntries.push({
        id: 'act-ai',
        group: '编码台',
        title: '打开 AI 走查',
        hint: '走查 · 诊断',
        keywords: ['ai', 'walkthrough', 'explain'],
        kind: 'action',
        run: () => {
          setShowAi(true)
          setShowCanvas(false)
          setShowDebug(false)
          navigate(`/workspace/${activeProblem.id}`)
          onOpenChange(false)
        },
      })
    }

    if (isModuleEnabled(config, 'util-capture')) {
      actionEntries.push({
        id: 'act-capture',
        group: '编码台',
        title: '快速新建笔记、任务或文件',
        hint: '⌘J',
        keywords: ['new', 'create', 'capture'],
        kind: 'action',
        run: () => {
          onOpenChange(false)
          onCapture()
        },
      })
    }

    const problemEntries: SearchEntry[] = problems.map((p) => ({
      id: `prob-${p.id}`,
      group: '题目',
      title: `#${p.id} ${p.title}`,
      hint: `${p.difficulty} · ${p.status}`,
      keywords: [p.slug, p.source, ...p.tags],
      kind: p.starred ? 'star' : 'problem',
      run: () => {
        selectProblem(p.id)
        navigate(`/workspace/${p.id}`)
        onOpenChange(false)
      },
    }))

    const noteEntries: SearchEntry[] = isModuleEnabled(config, 'notes')
      ? notes.map((n) => ({
          id: `note-${n.id}`,
          group: '知识库',
          title: n.title,
          hint: n.category,
          keywords: [...n.tags, n.body.slice(0, 60)],
          kind: 'note',
          run: go(`/notes/${n.id}`),
        }))
      : []

    return [...actionEntries, ...navEntries, ...problemEntries, ...noteEntries]
  }, [
    config,
    problems,
    notes,
    activeProblem,
    navigate,
    onOpenChange,
    onCapture,
    selectProblem,
    setShowCanvas,
    setShowDebug,
    setShowAi,
    runProblemWithBackend,
  ])

  const fuse = useMemo(
    () =>
      new Fuse(entries, {
        keys: ['title', 'hint', 'keywords'],
        threshold: 0.36,
      }),
    [entries],
  )

  const filtered = useMemo(() => {
    const q = query.trim()
    if (!q) return entries.slice(0, 14)
    return fuse.search(q).map((r) => r.item).slice(0, 16)
  }, [entries, fuse, query])

  const groups = useMemo(() => {
    const map = new Map<SearchEntry['group'], SearchEntry[]>()
    for (const item of filtered) {
      const list = map.get(item.group) ?? []
      list.push(item)
      map.set(item.group, list)
    }
    return Array.from(map.entries())
  }, [filtered])

  const renderIcon = (item: SearchEntry) => {
    if (item.id === 'nav-settings') return <Settings className="h-3.5 w-3.5 text-[var(--muted)]" />
    if (item.id === 'act-run') return <Play className="h-3.5 w-3.5 text-[var(--accent-ink)]" />
    if (item.id === 'act-canvas') return <PenTool className="h-3.5 w-3.5 text-[var(--muted)]" />
    if (item.id === 'act-debug') return <Bug className="h-3.5 w-3.5 text-[var(--muted)]" />
    if (item.id === 'act-ai') return <Sparkles className="h-3.5 w-3.5 text-[var(--muted)]" />
    if (item.id === 'act-capture') return <Plus className="h-3.5 w-3.5 text-[var(--muted)]" />
    if (item.kind === 'star') return <Star className="h-3.5 w-3.5 text-[var(--warn)]" />
    if (item.kind === 'problem') return <Code2 className="h-3.5 w-3.5 text-[var(--muted)]" />
    if (item.kind === 'note') return <BookOpen className="h-3.5 w-3.5 text-[var(--muted)]" />
    return <Compass className="h-3.5 w-3.5 text-[var(--muted)]" />
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md" hideClose className="p-0">
        <DialogTitle className="sr-only">全局命令面板</DialogTitle>
        <DialogDescription className="sr-only">搜索页面、题目、笔记或执行快捷指令</DialogDescription>
        <Command shouldFilter={false} className="flex flex-col">
          <div className="flex items-center gap-2 border-b border-[var(--line)] px-4 py-3">
            <Search className="h-4 w-4 text-[var(--muted)]" />
            <Command.Input
              value={query}
              onValueChange={setQuery}
              placeholder="输入页面、题号、笔记或命令…"
              autoFocus
              className="w-full bg-transparent text-[length:var(--text-sm)] text-[var(--ink)] placeholder:text-[var(--faint)] focus:outline-none"
            />
            <kbd className="rounded-[var(--radius-xs)] border border-[var(--line)] px-1.5 py-0.5 font-mono text-[length:var(--text-micro)] text-[var(--faint)]">
              ESC
            </kbd>
          </div>
          <Command.List className="max-h-[360px] overflow-y-auto overscroll-contain p-2">
            {groups.length === 0 && (
              <div className="py-10 text-center text-[length:var(--text-sm)] text-[var(--muted)]">没有匹配的页面、题目或命令</div>
            )}
            {groups.map(([groupName, items]) => (
              <Command.Group
                key={groupName}
                heading={groupName}
                className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[length:var(--text-micro)] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-[var(--faint)]"
              >
                {items.map((item) => (
                  <Command.Item
                    key={item.id}
                    value={item.id}
                    onSelect={() => item.run()}
                    className="flex cursor-pointer items-center justify-between rounded-[var(--radius-md)] px-3 py-2 text-[length:var(--text-sm)] text-[var(--ink-2)] outline-none transition-colors duration-[var(--m-in)] data-[selected=true]:bg-[var(--surface-2)] data-[selected=true]:text-[var(--ink)]"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      {renderIcon(item)}
                      <span className="truncate">{item.title}</span>
                    </span>
                    <span className="ml-3 shrink-0 font-mono text-[length:var(--text-micro)] text-[var(--faint)]">{item.hint}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            ))}
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
