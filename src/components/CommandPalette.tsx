import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Modal, SearchField } from 'glisse'
import { useStore } from '../lib/store'
import { BugIcon, CanvasIcon, CodeIcon, LibraryIcon, NoteIcon, OverviewIcon, PlayIcon, PlusIcon, SettingsIcon } from './Icons'

type PaletteItem = {
  id: string
  label: string
  hint: string
  group: '页面' | '编码台操作' | '题目' | '沉淀'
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
  const { problems, notes, selectProblem, setShowCanvas, setShowDebug, runActiveProblem, showCanvas, showDebug } = useStore()
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)

  useEffect(() => {
    if (open) {
      setQuery('')
      setCursor(0)
    }
  }, [open])

  const items = useMemo<PaletteItem[]>(() => {
    const go = (to: string) => () => {
      navigate(to)
      onOpenChange(false)
    }

    const base: PaletteItem[] = [
      { id: 'nav-workspace', label: '编码台', hint: '/workspace', group: '页面', icon: <CodeIcon />, run: go('/workspace') },
      { id: 'nav-overview', label: '概览', hint: '/overview', group: '页面', icon: <OverviewIcon />, run: go('/overview') },
      { id: 'nav-problems', label: '题库', hint: '/problems', group: '页面', icon: <LibraryIcon />, run: go('/problems') },
      { id: 'nav-notes', label: '沉淀', hint: '/notes', group: '页面', icon: <NoteIcon />, run: go('/notes') },
      {
        id: 'act-run',
        label: '运行当前代码',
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
        hint: '同屏',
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
        label: showDebug ? '关闭调试面板' : '开启调试面板',
        hint: '同屏',
        group: '编码台操作',
        icon: <BugIcon />,
        run: () => {
          navigate('/workspace')
          setShowDebug(!showDebug)
          onOpenChange(false)
        },
      },
      {
        id: 'act-capture',
        label: '快速记录',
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
        label: '偏好设置',
        hint: '外观与字号',
        group: '编码台操作',
        icon: <SettingsIcon />,
        run: () => {
          onOpenChange(false)
          onOpenPrefs()
        },
      },
    ]

    const probItems: PaletteItem[] = problems.map((p) => ({
      id: `prob-${p.id}`,
      label: `#${p.id} ${p.title}`,
      hint: p.files[0]?.name ?? p.difficulty,
      group: '题目',
      icon: <CodeIcon />,
      run: () => {
        selectProblem(p.id)
        navigate('/workspace')
        onOpenChange(false)
      },
    }))

    const noteItems: PaletteItem[] = notes.slice(0, 5).map((n) => ({
      id: `note-${n.id}`,
      label: n.title,
      hint: n.kind,
      group: '沉淀',
      icon: <NoteIcon />,
      run: go('/notes'),
    }))

    return [...base, ...probItems, ...noteItems]
  }, [problems, notes, navigate, onOpenChange, onCapture, onOpenPrefs, selectProblem, setShowCanvas, setShowDebug, runActiveProblem, showCanvas, showDebug])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (i) => i.label.toLowerCase().includes(q) || i.hint.toLowerCase().includes(q) || i.group.includes(q),
    )
  }, [items, query])

  useEffect(() => {
    setCursor(0)
  }, [query])

  const groups: PaletteItem['group'][] = ['页面', '编码台操作', '题目', '沉淀']

  const handleKeyDown = (e: React.KeyboardEvent) => {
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
      title="搜索与命令"
      size="sm"
      closeButton={false}
      className="palette-modal"
    >
      <div className="palette" onKeyDown={handleKeyDown}>
        <SearchField
          aria-label="搜索题目、命令或笔记"
          placeholder="输入题号、名称或命令"
          autoFocus
          value={query}
          onValueChange={setQuery}
          trailing={<kbd className="palette-kbd">Esc</kbd>}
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
              <p>试试输入题号、画板、调试或笔记关键词。</p>
            </div>
          )}
        </div>
        <div className="palette-foot">
          <span>↑↓ 选择</span>
          <span>↵ 打开</span>
          <span>Esc 关闭</span>
        </div>
      </div>
    </Modal>
  )
}
