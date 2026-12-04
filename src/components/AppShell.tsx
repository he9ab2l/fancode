import { forwardRef, useEffect, useMemo, useState, type AnchorHTMLAttributes, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Button, Glass, Menu, TabBar } from 'glisse'
import { useStore } from '../lib/store'
import CommandPalette from './CommandPalette'
import QuickCapture from './QuickCapture'
import PreferencesModal from './PreferencesModal'
import {
  CodeIcon,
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
  { value: 'notes', to: '/notes', label: '沉淀', icon: <NoteIcon /> },
]

export default function AppShell({
  tools,
  children,
  flush,
}: {
  tools?: ReactNode
  children: ReactNode
  flush?: boolean
}) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { resolvedTheme, updatePrefs } = useStore()
  const [palette, setPalette] = useState(false)
  const [capture, setCapture] = useState(false)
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
    return 'overview'
  }, [pathname])

  const toggleTheme = () => {
    updatePrefs({ themeMode: resolvedTheme === 'dark' ? 'light' : 'dark' })
  }

  return (
    <div className="app-frame">
      <a className="skip-link" href="#fancode-main">
        跳到内容
      </a>

      <header className="top-chrome">
        <Glass className="top-glass" variant="regular">
          <div className="top-left">
            <Link to="/" className="top-brand" aria-label="fancode 介绍页">
              <span className="top-mark" aria-hidden="true">
                <Mark size={16} />
              </span>
              <span className="top-wordmark">fancode</span>
            </Link>

            <nav className="top-nav" aria-label="主导航">
              {navItems.map((item) => {
                const isActive = activeTab === item.value
                return (
                  <Link
                    key={item.value}
                    to={item.to}
                    className={`top-nav-link${isActive ? ' is-active' : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    {item.label}
                  </Link>
                )
              })}
            </nav>
          </div>

          <div className="top-right">
            {tools && <div className="top-tools">{tools}</div>}

            <div className="top-actions">
              <Button
                size="sm"
                icon={<SearchIcon size={14} />}
                aria-label="搜索与命令"
                onClick={() => setPalette(true)}
              />
              <Button
                size="sm"
                icon={<PlusIcon size={14} />}
                aria-label="快速记录"
                onClick={() => setCapture(true)}
              />
              <Button
                size="sm"
                icon={resolvedTheme === 'dark' ? <SunIcon size={14} /> : <MoonIcon size={14} />}
                aria-label={resolvedTheme === 'dark' ? '切换到浅色' : '切换到深色'}
                onClick={toggleTheme}
              />
              <Button
                size="sm"
                icon={<SettingsIcon size={14} />}
                aria-label="偏好设置"
                onClick={() => setPrefsOpen(true)}
              />
            </div>

            <div className="top-mobile-more">
              <Menu
                aria-label="更多操作"
                icon={<MoreIcon size={16} />}
                align="end"
                items={[
                  { label: '搜索与命令 (⌘K)', icon: <SearchIcon size={14} />, onSelect: () => setPalette(true) },
                  { label: '快速记录 (⌘J)', icon: <PlusIcon size={14} />, onSelect: () => setCapture(true) },
                  {
                    label: resolvedTheme === 'dark' ? '切换到浅色' : '切换到深色',
                    icon: resolvedTheme === 'dark' ? <SunIcon size={14} /> : <MoonIcon size={14} />,
                    onSelect: toggleTheme,
                  },
                  { label: '偏好设置', icon: <SettingsIcon size={14} />, onSelect: () => setPrefsOpen(true) },
                  'separator',
                  { label: '查看介绍页', onSelect: () => navigate('/') },
                ]}
              />
            </div>
          </div>
        </Glass>
      </header>

      <main
        id="fancode-main"
        className={`app-main${flush ? ' is-flush' : ''}`}
        data-glisse-backdrop=""
        tabIndex={-1}
      >
        {children}
      </main>

      <div className="mobile-tabbar">
        <TabBar
          aria-label="移动导航"
          value={activeTab}
          link={TabLink}
          items={navItems.map((item) => ({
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
        onCapture={() => setCapture(true)}
        onOpenPrefs={() => setPrefsOpen(true)}
      />
      <QuickCapture open={capture} onOpenChange={setCapture} />
      <PreferencesModal open={prefsOpen} onOpenChange={setPrefsOpen} />
    </div>
  )
}
