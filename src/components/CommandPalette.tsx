import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Modal, SearchField } from 'glisse'
import { stlLibrary } from '../lib/data'
import { useStore } from '../lib/store'
import {
  BugIcon,
  CanvasIcon,
  ClockIcon,
  CodeIcon,
  FileIcon,
  LibraryIcon,
  NoteIcon,
  OverviewIcon,
  PlayIcon,
  PlusIcon,
  SettingsIcon,
  SparkleIcon,
  StarIcon,
} from './Icons'

type PaletteGroup = '最近与收藏' | '页面' | '编码台操作' | '题目与文件' | '知识库与STL' | '操作历史'

type PaletteItem = {
  id: string
  label: string
  hint: string
  group: PaletteGroup
  icon: JSX.Element
  run: () => void
}

export default function CommandPalette({
  open,
  onOpenChange,
  onCapture,
  onOpenPrefs,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCapture: () => void
  onOpenPrefs: () => void
}) {
  const navigate = useNavigate()
  const {
    problems,
    notes,
    recentIds,
    actionHistory,
    selectProblem,
    setActiveFileId,
    setActiveBoard,
    setShowCanvas,
    setShowDebug,
    setShowAi,
    runActiveProblem,
    toggleTimer,
    timerRunning,
    showCanvas,
    showDebug,
    showAi,
  } = useStore()
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)

  useEffect(() => {
    if (open) {
      setQuery('')
      setCursor(0)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onOpenChange(false)
      }
    }
    window.addEventListener('keydown', onEsc, true)
    return () => window.removeEventListener('keydown', onEsc, true)
  }, [open, onOpenChange])

  const items = useMemo<PaletteItem[]>(() => {
    const go = (to: string) => () => {
      navigate(to)
      onOpenChange(false)
    }

    const favAndRecent: PaletteItem[] = [
      ...problems
        .filter((p) => p.starred || recentIds.slice(0, 3).includes(p.id))
        .slice(0, 4)
        .map((p) => ({
          id: `fav-${p.id}`,
          label: `#${p.id} ${p.title}`,
          hint: p.starred ? '已收藏' : '最近打开',
          group: '最近与收藏' as const,
          icon: p.starred ? <StarIcon filled size={14} /> : <ClockIcon size={14} />,
          run: () => {
            selectProblem(p.id)
            navigate('/workspace')
            onOpenChange(false)
          },
        })),
    ]

    const pages: PaletteItem[] = [
      { id: 'nav-overview', label: '概览仪表盘', hint: '/overview', group: '页面', icon: <OverviewIcon />, run: go('/overview') },
      { id: 'nav-workspace', label: '编码与画板工作台', hint: '/workspace', group: '页面', icon: <CodeIcon />, run: go('/workspace') },
      { id: 'nav-problems', label: '题目管理', hint: '/problems', group: '页面', icon: <LibraryIcon />, run: go('/problems') },
      { id: 'nav-notes', label: '知识库与统计', hint: '/notes', group: '页面', icon: <NoteIcon />, run: go('/notes') },
    ]

    const actions: PaletteItem[] = [
      {
        id: 'act-run',
        label: '运行当前题目用例',
        hint: '编码台',
        group: '编码台操作',
        icon: <PlayIcon />,
        run: () => {
          navigate('/workspace')
          runActiveProblem()
          onOpenChange(false)
        },
      },
      {
        id: 'act-canvas',
        label: showCanvas ? '隐藏思维画板' : '展开思维画板',
        hint: '画板',
        group: '编码台操作',
        icon: <CanvasIcon />,
        run: () => {
          navigate('/workspace')
          setShowCanvas(!showCanvas)
          onOpenChange(false)
        },
      },
      {
        id: 'act-debug',
        label: showDebug ? '关闭调试辅助' : '开启调试辅助',
        hint: '调试',
        group: '编码台操作',
        icon: <BugIcon />,
        run: () => {
          navigate('/workspace')
          setShowDebug(!showDebug)
          onOpenChange(false)
        },
      },
      {
        id: 'act-ai',
        label: showAi ? '关闭 AI 代码辅助' : '开启 AI 代码辅助',
        hint: 'AI',
        group: '编码台操作',
        icon: <SparkleIcon />,
        run: () => {
          navigate('/workspace')
          setShowAi(!showAi)
          onOpenChange(false)
        },
      },
      {
        id: 'act-timer',
        label: timerRunning ? '暂停专注计时' : '开始 25 分钟专注计时',
        hint: '计时',
        group: '编码台操作',
        icon: <ClockIcon />,
        run: () => {
          toggleTimer()
          onOpenChange(false)
        },
      },
      {
        id: 'act-capture',
        label: '快速创建（笔记 / 任务 / 文件 / 画板）',
        hint: '⌘J',
        group: '编码台操作',
        icon: <PlusIcon />,
        run: () => {
          onOpenChange(false)
          onCapture()
        },
      },
      {
        id: 'act-prefs',
        label: '设置、快捷键与 JSON 备份恢复',
        hint: '设置',
        group: '编码台操作',
        icon: <SettingsIcon />,
        run: () => {
          onOpenChange(false)
          onOpenPrefs()
        },
      },
    ]

    const probItems: PaletteItem[] = problems.flatMap((p) => [
      {
        id: `prob-${p.id}`,
        label: `#${p.id} ${p.title}`,
        hint: `${p.source} · ${p.difficulty}`,
        group: '题目与文件' as const,
        icon: <CodeIcon />,
        run: () => {
          selectProblem(p.id)
          navigate('/workspace')
          onOpenChange(false)
        },
      },
      ...p.files.map((f) => ({
        id: `file-${p.id}-${f.id}`,
        label: `${f.folder}/${f.name}`,
        hint: `#${p.id}`,
        group: '题目与文件' as const,
        icon: <FileIcon size={14} />,
        run: () => {
          selectProblem(p.id)
          setActiveFileId(f.id)
          navigate('/workspace')
          onOpenChange(false)
        },
      })),
      ...p.boards.map((b) => ({
        id: `board-${p.id}-${b.id}`,
        label: `画板 · ${b.name}`,
        hint: `#${p.id}`,
        group: '题目与文件' as const,
        icon: <CanvasIcon size={14} />,
        run: () => {
          selectProblem(p.id)
          setActiveBoard(p.id, b.id)
          setShowCanvas(true)
          navigate('/workspace')
          onOpenChange(false)
        },
      })),
    ])

    const knowledgeItems: PaletteItem[] = [
      ...notes.map((n) => ({
        id: `note-${n.id}`,
        label: n.title,
        hint: n.category,
        group: '知识库与STL' as const,
        icon: <NoteIcon />,
        run: go('/notes'),
      })),
      ...stlLibrary.map((s) => ({
        id: `stl-${s.id}`,
        label: `${s.name} ${s.header}`,
        hint: 'STL 文档',
        group: '知识库与STL' as const,
        icon: <LibraryIcon />,
        run: go('/notes'),
      })),
    ]

    const historyItems: PaletteItem[] = actionHistory.slice(0, 4).map((h) => ({
      id: `hist-${h.id}`,
      label: h.label,
      hint: h.at,
      group: '操作历史',
      icon: <ClockIcon size={14} />,
      run: go(h.route),
    }))

    return [...favAndRecent, ...pages, ...actions, ...probItems, ...knowledgeItems, ...historyItems]
  }, [
    problems,
    notes,
    recentIds,
    actionHistory,
    navigate,
    onOpenChange,
    onCapture,
    onOpenPrefs,
    selectProblem,
    setActiveFileId,
    setActiveBoard,
    setShowCanvas,
    setShowDebug,
    setShowAi,
    runActiveProblem,
    toggleTimer,
    timerRunning,
    showCanvas,
    showDebug,
    showAi,
  ])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items.slice(0, 18)
    return items.filter(
      (i) => i.label.toLowerCase().includes(q) || i.hint.toLowerCase().includes(q) || i.group.includes(q),
    )
  }, [items, query])

  useEffect(() => {
    setCursor(0)
  }, [query])

  const groups: PaletteGroup[] = ['最近与收藏', '页面', '编码台操作', '题目与文件', '知识库与STL', '操作历史']

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      onOpenChange(false)
      return
    }
    if (!filtered.length) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setCursor((c) => (c + 1) % filtered.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setCursor((c) => (c - 1 + filtered.length) % filtered.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      filtered[cursor]?.run()
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="全局搜索与命令"
      size="sm"
      closeButton={false}
      className="palette-modal"
    >
      <div className="palette" onKeyDown={handleKeyDown}>
        <SearchField
          aria-label="搜索题目、代码、画板、笔记或命令"
          placeholder="搜索题目、文件、画板、STL 或命令"
          autoFocus
          value={query}
          onValueChange={setQuery}
          trailing={
            <button type="button" className="palette-kbd" aria-label="关闭命令面板" onClick={() => onOpenChange(false)}>
              Esc
            </button>
          }
        />
        <div className="palette-list">
          {groups.map((group) => {
            const rows = filtered.filter((i) => i.group === group)
            if (!rows.length) return null
            return (
              <section key={group}>
                <h4>{group}</h4>
                {rows.map((item) => {
                  const idx = filtered.indexOf(item)
                  return (
                    <button
                      key={item.id}
                      className={`palette-row${idx === cursor ? ' is-selected' : ''}`}
                      onClick={item.run}
                      onMouseEnter={() => setCursor(idx)}
                      type="button"
                    >
                      <span className="palette-ico">{item.icon}</span>
                      <span className="palette-label">{item.label}</span>
                      <span className="palette-hint">{item.hint}</span>
                    </button>
                  )
                })}
              </section>
            )
          })}
          {filtered.length === 0 && (
            <div className="palette-empty">
              <b>没有匹配项</b>
              <p>试试输入题号、代码文件名、画板、STL 或操作名称。</p>
            </div>
          )}
        </div>
        <div className="palette-foot">
          <span>↑↓ 选择</span>
          <span>↵ 执行</span>
          <span>Esc 关闭</span>
        </div>
      </div>
    </Modal>
  )
}
