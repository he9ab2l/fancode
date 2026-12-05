import {
  forwardRef,
  useEffect,
  useMemo,
  useState,
  type AnchorHTMLAttributes,
  type ReactNode,
} from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Button, Glass, Menu, TabBar } from 'glisse'
import { useStore } from '../lib/store'
import CommandPalette from './CommandPalette'
import QuickCapture from './QuickCapture'
import PreferencesModal from './PreferencesModal'
import {
  CanvasIcon,
  ChartIcon,
  CheckIcon,
  CodeIcon,
  FileIcon,
  LibraryIcon,
  Mark,
  MoonIcon,
  MoreIcon,
  NoteIcon,
  OverviewIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  SunIcon,
} from './Icons'

const TabLink = forwardRef<HTMLAnchorElement, AnchorHTMLAttributes<HTMLAnchorElement>>(
  function TabLink({ href = '/', ...rest }, ref) {
    return <Link ref={ref} to={href} {...rest} />
  },
)

const navItems = [
  { value: 'overview', to: '/overview', label: '概览', icon: <OverviewIcon /> },
  { value: 'workspace', to: '/workspace', label: '编码台', icon: <CodeIcon /> },
  { value: 'problems', to: '/problems', label: '题库', icon: <LibraryIcon /> },
  { value: 'playground', to: '/playground', label: '演草室', icon: <FileIcon /> },
  { value: 'notes', to: '/notes', label: '知识库', icon: <NoteIcon /> },
  { value: 'stats', to: '/stats', label: '统计', icon: <ChartIcon /> },
]

export default function AppShell({ children, flush }: { children: ReactNode; flush?: boolean }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { resolvedTheme, updatePrefs } = useStore()
  const [palette, setPalette] = useState(false)
  const [capture, setCapture] = useState(false)
  const [captureMode, setCaptureMode] = useState<'note' | 'task' | 'file' | 'board'>('note')
  const [prefsOpen, setPrefsOpen] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey
      if (meta && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette((v) => !v)
      }
      if (meta && e.key.toLowerCase() === 'j') {
        e.preventDefault()
        setCaptureMode('note')
        setCapture((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const activeTab = useMemo(() => {
    if (pathname.startsWith('/workspace')) return 'workspace'
    if (pathname.startsWith('/problems')) return 'problems'
    if (pathname.startsWith('/notes')) return 'notes'
    if (pathname.startsWith('/playground')) return 'playground'
    if (pathname.startsWith('/stats')) return 'stats'
    return 'overview'
  }, [pathname])

  const toggleTheme = () => {
    updatePrefs({ themeMode: resolvedTheme === 'dark' ? 'light' : 'dark' })
  }

  const openCaptureAs = (m: 'note' | 'task' | 'file' | 'board') => {
    setCaptureMode(m)
    setCapture(true)
  }

  const captureMenu = [
    {
      label: '快速记录笔记 (⌘J)',
      icon: <NoteIcon size={14} />,
      onSelect: () => openCaptureAs('note'),
    },
    { label: '新建学习任务', icon: <CheckIcon size={14} />, onSelect: () => openCaptureAs('task') },
    { label: '新建代码文件', icon: <FileIcon size={14} />, onSelect: () => openCaptureAs('file') },
    {
      label: '新建思维画板',
      icon: <CanvasIcon size={14} />,
      onSelect: () => openCaptureAs('board'),
    },
    {
      label: '导入或创建题目',
      icon: <LibraryIcon size={14} />,
      onSelect: () => navigate('/problems?import=1'),
    },
  ]

  return (
    <div className="app-frame">
      <div className="app-wash" data-glisse-backdrop="" aria-hidden="true" />
      <a className="skip-link" href="#fancode-main">
        跳到内容
      </a>

      <Glass className="rail" variant="regular" role="complementary" aria-label="主导航">
        <Link to="/" className="rail-brand" aria-label="fancode 介绍页">
          <span className="rail-mark" aria-hidden="true">
            <Mark size={15} />
          </span>
          <span className="rail-wordmark">fancode</span>
        </Link>

        <button
          type="button"
          className="rail-search"
          onClick={() => setPalette(true)}
          aria-label="全局搜索与命令"
        >
          <SearchIcon size={15} />
          <span>搜索</span>
          <kbd>⌘K</kbd>
        </button>

        <nav className="rail-nav" aria-label="页面">
          {navItems.map((item) => {
            const isActive = activeTab === item.value
            return (
              <Link
                key={item.value}
                to={item.to}
                className={`rail-link${isActive ? ' is-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            )
          })}
        </nav>

        <div className="rail-foot">
          <div className="rail-utils">
            <Menu
              aria-label="快速新建"
              title="快速新建"
              align="start"
              icon={<PlusIcon size={15} />}
              items={captureMenu}
            />
            <Button
              size="sm"
              icon={resolvedTheme === 'dark' ? <SunIcon size={15} /> : <MoonIcon size={15} />}
              aria-label={resolvedTheme === 'dark' ? '切换到浅色' : '切换到深色'}
              title={resolvedTheme === 'dark' ? '切换到浅色' : '切换到深色'}
              onClick={toggleTheme}
            />
            <Button
              size="sm"
              icon={<SettingsIcon size={15} />}
              aria-label="设置与备份"
              title="设置与备份"
              onClick={() => setPrefsOpen(true)}
            />
          </div>
        </div>
      </Glass>

      <Glass className="mobile-chrome" variant="regular" role="banner">
        <Link to="/" className="mobile-brand" aria-label="fancode 介绍页">
          <span className="rail-mark" aria-hidden="true">
            <Mark size={15} />
          </span>
          <span className="rail-wordmark">fancode</span>
        </Link>
        <div className="mobile-chrome-actions">
          <button
            type="button"
            className="mobile-icon-btn"
            aria-label="全局搜索与命令"
            onClick={() => setPalette(true)}
          >
            <SearchIcon size={16} />
          </button>
          <Menu
            aria-label="快速新建"
            icon={<PlusIcon size={16} />}
            align="end"
            items={captureMenu}
          />
          <Menu
            aria-label="更多操作"
            icon={<MoreIcon size={16} />}
            align="end"
            items={[
              {
                label: resolvedTheme === 'dark' ? '切换到浅色' : '切换到深色',
                icon: resolvedTheme === 'dark' ? <SunIcon size={14} /> : <MoonIcon size={14} />,
                onSelect: toggleTheme,
              },
              {
                label: '设置与备份恢复',
                icon: <SettingsIcon size={14} />,
                onSelect: () => setPrefsOpen(true),
              },
              'separator',
              { label: '查看介绍页', onSelect: () => navigate('/') },
            ]}
          />
        </div>
      </Glass>

      <main
        id="fancode-main"
        className={`app-main${flush ? ' is-flush' : ''}`}
        tabIndex={-1}
      >
        {children}
      </main>

      <div className="mobile-tabbar">
        <TabBar
          aria-label="移动导航"
          value={activeTab}
          link={TabLink}
          items={navItems
            .filter((item) => item.value !== 'playground')
            .map((item) => ({
              value: item.value,
              label: item.label,
              icon: item.icon,
              href: item.to,
            }))}
        />
      </div>

      <CommandPalette
        open={palette}
        onOpenChange={setPalette}
        onCapture={() => openCaptureAs('note')}
        onOpenPrefs={() => setPrefsOpen(true)}
      />
      <QuickCapture open={capture} onOpenChange={setCapture} initialMode={captureMode} />
      <PreferencesModal open={prefsOpen} onOpenChange={setPrefsOpen} />
    </div>
  )
}
