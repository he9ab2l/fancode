import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarTrigger,
  SidebarInset,
  Toolbar,
  ToolbarTitle,
} from 'glisse'
import { stats } from '../lib/data'
import {
  Mark,
  Dashboard,
  Code,
  Bug,
  Library,
  Canvas,
  Insight,
  Search,
  Sun,
  Moon,
  Plus,
  Settings,
  User,
  CloudCheck,
  Keyboard,
} from './Icons'
import CommandPalette from './CommandPalette'
import QuickCapture from './QuickCapture'
import { getTheme, setTheme, type Theme } from '../lib/theme'

const nav = [
  {
    label: '学习',
    items: [
      { to: '/', value: 'dashboard', label: '学习概览', icon: <Dashboard /> },
      { to: '/ide', value: 'ide', label: '代码实验室', icon: <Code /> },
      { to: '/debug', value: 'debug', label: '调试观察', icon: <Bug /> },
    ],
  },
  {
    label: '资料',
    items: [
      { to: '/problems', value: 'problems', label: '题目库', icon: <Library /> },
      { to: '/canvas', value: 'canvas', label: '思维画板', icon: <Canvas /> },
      { to: '/knowledge', value: 'knowledge', label: '知识与统计', icon: <Insight /> },
    ],
  },
]

type ShellProps = {
  title: string
  subtitle?: string
  tools?: ReactNode
  children: ReactNode
  flush?: boolean
}

export default function AppShell({ title, subtitle, tools, children, flush }: ShellProps) {
  const { pathname } = useLocation()
  const [theme, setThemeState] = useState<Theme>(getTheme())
  const [palette, setPalette] = useState(false)
  const [capture, setCapture] = useState(false)

  useEffect(() => {
    setTheme(theme)
  }, [theme])

  const toggleTheme = useCallback(() => {
    setThemeState((t) => (t === 'dark' ? 'light' : 'dark'))
  }, [])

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

  const activeValue = useMemo(() => {
    if (pathname.startsWith('/ide')) return 'ide'
    if (pathname.startsWith('/debug')) return 'debug'
    if (pathname.startsWith('/problems')) return 'problems'
    if (pathname.startsWith('/canvas')) return 'canvas'
    if (pathname.startsWith('/knowledge')) return 'knowledge'
    return 'dashboard'
  }, [pathname])

  return (
    <SidebarProvider defaultOpen>
      <a className="skip-link" href="#workstation-main">
        跳到主要内容
      </a>
      <Sidebar collapsible="icon" aria-label="工作站导航" defaultValue={activeValue}>
        <SidebarHeader>
          <div className="sb-brand">
            <span className="sb-mark" aria-hidden="true">
              <Mark size={19} />
            </span>
            <span className="sb-name">
              <b>Workstation</b>
              <i>算法学习工作站</i>
            </span>
            <SidebarTrigger className="sb-trigger" />
          </div>
        </SidebarHeader>

        <SidebarContent>
          {nav.map((group) => (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map((item) => (
                    <SidebarMenuItem key={item.value}>
                      <SidebarMenuButton
                        isActive={activeValue === item.value}
                        tooltip={item.label}
                        render={<Link to={item.to} />}
                      >
                        {item.icon}
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}

          <SidebarGroup>
            <SidebarGroupLabel>今天</SidebarGroupLabel>
            <SidebarGroupContent>
              <div className="sb-today">
                <div className="sb-today-row">
                  <span>专注时长</span>
                  <b className="num">
                    {Math.floor(stats.today / 60)}h {stats.today % 60}m
                  </b>
                </div>
                <div className="sb-meter" aria-hidden="true">
                  <i style={{ width: `${(stats.today / stats.todayGoal) * 100}%` }} />
                </div>
                <p>
                  今日目标 {Math.floor(stats.todayGoal / 60)}h {stats.todayGoal % 60}m，还差{' '}
                  {stats.todayGoal - stats.today} 分钟
                </p>
              </div>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter>
          <div className="sb-foot">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton tooltip="偏好设置" render={<Link to="/knowledge" />}>
                  <Settings />
                  <span>偏好设置</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
            <div className="sb-user">
              <span className="sb-avatar" aria-hidden="true">
                L
              </span>
              <span className="sb-user-txt">
                <b>Lin</b>
                <i>
                  <CloudCheck size={11} /> 全部已保存
                </i>
              </span>
              <User size={14} className="sb-user-ico" />
            </div>
          </div>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset>
        <div className="shell">
          <div className="shell-bar">
            <Toolbar
              aria-label={`${title}工具栏`}
              items={[
                <ToolbarTitle key="t" title={title} subtitle={subtitle} />,
                'spacer',
                tools,
                [
                  { label: '搜索与命令', icon: <Search />, onSelect: () => setPalette(true) },
                  { label: '快速记录', icon: <Plus />, onSelect: () => setCapture(true) },
                  {
                    label: theme === 'dark' ? '切换到浅色外观' : '切换到深色外观',
                    icon: theme === 'dark' ? <Sun /> : <Moon />,
                    onSelect: toggleTheme,
                  },
                ],
              ]}
            />
            <button className="shell-palette" onClick={() => setPalette(true)} type="button">
              <Search size={13} />
              <span>搜索题目、代码、笔记</span>
              <kbd>⌘K</kbd>
            </button>
          </div>

          <div className={`shell-main${flush ? ' is-flush' : ''}`} id="workstation-main" role="main" tabIndex={-1}>
            {children}
          </div>
        </div>
      </SidebarInset>

      <CommandPalette open={palette} onOpenChange={setPalette} onCapture={() => setCapture(true)} />
      <QuickCapture open={capture} onOpenChange={setCapture} />

      <div className="shell-hint" aria-hidden="true">
        <Keyboard size={12} /> ⌘K 命令 · ⌘B 侧栏 · ⌘J 快速记录
      </div>
    </SidebarProvider>
  )
}
