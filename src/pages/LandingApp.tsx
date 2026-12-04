import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, Glass, Modal, ModalBody, Sheet } from 'glisse'
import { useStore } from '../lib/store'
import { ArrowRightIcon, ChevronRightIcon, Mark, MoonIcon, SunIcon } from '../components/Icons'
import './landing.css'

const repoUrl = 'https://github.com/he9ab2l/fancode'

const navLinks = [
  { href: '#workspace-flow', label: '同屏工作流' },
  { href: '#surfaces', label: '界面结构' },
  { href: '#boundary', label: '原型边界' },
]

const workflowPoints = [
  {
    title: '代码、画板、调试与 AI 同屏联动',
    body: '右侧直接拖拽数据结构与手绘推演，配合条件断点、时间轴回退、9 类结构可视化与逐行 AI 解析，思路永不中断。',
  },
  {
    title: '多文件 IDE 与五标签运行底座',
    body: '内置文件树、快照版本恢复、语法补全与格式化，用例批测、标准输入、实时诊断与编译参数就地完成。',
  },
  {
    title: '题库、STL 知识库与学习管理闭环',
    body: '支持文本/Markdown/本地与批量导题，沉淀笔记、模板与 STL 手册，并用活跃日历、计划清单和四维统计追踪成长。',
  },
]

const surfaces = [
  {
    to: '/workspace',
    title: '编码台',
    caption: '多文件编辑、自由画板、调试时间轴与 AI 辅助同屏完成',
    shotLight: '/shots/workspace.webp',
    shotDark: '/shots/workspace-dark.webp',
  },
  {
    to: '/overview',
    title: '概览与计划',
    caption: '继续最近代码与画板，打卡计划清单、活跃日历与学习总结',
    shotLight: '/shots/overview.webp',
    shotDark: '/shots/overview-dark.webp',
  },
  {
    to: '/problems',
    title: '题库管理',
    caption: '自定义题单、星标编辑、多渠道导入与多解法版本对比',
    shotLight: '/shots/problems.webp',
    shotDark: '/shots/problems-dark.webp',
  },
  {
    to: '/notes',
    title: '知识库与统计',
    caption: '分类笔记、模板复用、STL 函数参考与四维学习数据分析',
    shotLight: '/shots/notes.webp',
    shotDark: '/shots/notes-dark.webp',
  },
]

const boundaries = [
  '云端真实 g++/clang 编译执行队列与沙盒资源隔离',
  '基于真实 LLDB/MI 的二进制指令级单步追踪服务',
  '跨设备账号实时同步（当前工作区完整保存于本地并支持 JSON 导出备份）',
]

export default function LandingApp() {
  const navigate = useNavigate()
  const { resolvedTheme, updatePrefs } = useStore()
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [previewMode, setPreviewMode] = useState<'light' | 'dark'>('light')
  const [zoomShot, setZoomShot] = useState<(typeof surfaces)[number] | null>(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const toggleTheme = () => {
    updatePrefs({ themeMode: resolvedTheme === 'dark' ? 'light' : 'dark' })
  }

  return (
    <div className="ld-page">
      <a className="skip-link" href="#ld-main">
        跳到内容
      </a>

      <header className={`ld-nav${scrolled ? ' is-scrolled' : ''}`}>
        <div className="ld-wrap">
          <Glass className="ld-nav-glass" variant="regular">
            <a className="ld-brand" href="#top">
              <span className="ld-mark" aria-hidden="true">
                <Mark size={16} />
              </span>
              <span>fancode</span>
            </a>

            <nav className="ld-links" aria-label="页面章节">
              {navLinks.map((item) => (
                <a key={item.href} href={item.href}>
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="ld-nav-actions">
              <Button
                size="sm"
                icon={resolvedTheme === 'dark' ? <SunIcon size={14} /> : <MoonIcon size={14} />}
                aria-label={resolvedTheme === 'dark' ? '切换到浅色' : '切换到深色'}
                onClick={toggleTheme}
              />
              <Button size="sm" variant="filled" onClick={() => navigate('/workspace')}>
                进入编码台
              </Button>
              <Button
                className="ld-menu-btn"
                size="sm"
                icon={<MenuGlyph />}
                aria-label="打开导航"
                onClick={() => setMenuOpen(true)}
              />
            </div>
          </Glass>
        </div>
      </header>

      <main id="ld-main" data-glisse-backdrop="">
        {/* ------------------------------------------------------------ Hero */}
        <section id="top" className="ld-hero ld-wrap">
          <div className="ld-hero-copy">
            <h1>写代码、画思路、单步调试，在同一屏完成</h1>
            <p className="ld-lead">
              为个人算法练习设计的极简工作台。从读题、画图推演到断点调试与知识沉淀，一条清晰动线收口在同一处。
            </p>
            <div className="ld-hero-actions">
              <Link to="/workspace" className="lnkbtn is-filled is-lg">
                <span>进入编码台</span>
                <ArrowRightIcon size={15} />
              </Link>
              <Link to="/overview" className="lnkbtn is-lg">
                <span>查看概览</span>
              </Link>
            </div>
            <dl className="ld-facts">
              <div>
                <dt>架构</dt>
                <dd>同屏三栏联动</dd>
              </div>
              <div>
                <dt>外观</dt>
                <dd>浅色 / 深色双外观</dd>
              </div>
              <div>
                <dt>交互</dt>
                <dd>纯前端即时响应</dd>
              </div>
            </dl>
          </div>

          <div className="ld-hero-stage" data-glisse-backdrop="">
            <figure className="ld-frame">
              <img
                src={resolvedTheme === 'dark' ? '/shots/workspace-dark.webp' : '/shots/workspace.webp'}
                width={1440}
                height={900}
                alt="fancode 编码台：代码编辑、思维画板与单步调试同屏展示"
                fetchPriority="high"
              />
            </figure>
            <Glass className="ld-float-pill" variant="regular">
              <span className="mono">⌘K 搜索命令</span>
              <span className="mono">⌘J 快速记录</span>
              <span className="mono">⌘B 切换题面</span>
            </Glass>
          </div>
        </section>

        {/* --------------------------------------------------- Unified Flow */}
        <section id="workspace-flow" className="ld-section ld-wrap">
          <div className="ld-split">
            <div className="ld-split-side">
              <h2>思路与代码不再分开</h2>
              <div className="ld-toggle" role="group" aria-label="界面外观预览">
                <button
                  type="button"
                  aria-pressed={previewMode === 'light'}
                  onClick={() => setPreviewMode('light')}
                >
                  浅色外观
                </button>
                <button
                  type="button"
                  aria-pressed={previewMode === 'dark'}
                  onClick={() => setPreviewMode('dark')}
                >
                  深色外观
                </button>
              </div>
              <ul className="ld-points">
                {workflowPoints.map((pt) => (
                  <li key={pt.title}>
                    <strong>{pt.title}</strong>
                    <p>{pt.body}</p>
                  </li>
                ))}
              </ul>
            </div>

            <figure className="ld-frame" data-glisse-backdrop="">
              <img
                src={previewMode === 'dark' ? '/shots/workspace-dark.webp' : '/shots/workspace.webp'}
                width={1440}
                height={900}
                alt={`编码台${previewMode === 'dark' ? '深色' : '浅色'}外观`}
                loading="lazy"
              />
            </figure>
          </div>
        </section>

        {/* -------------------------------------------------------- Surfaces */}
        <section id="surfaces" className="ld-section ld-wrap">
          <div className="ld-sec-head">
            <h2>四个页面，一条动线</h2>
            <Link to="/workspace" className="ld-text-link">
              立即试用 <ChevronRightIcon size={14} />
            </Link>
          </div>

          <div className="ld-grid">
            {surfaces.map((item) => (
              <article className="ld-card" key={item.to}>
                <button
                  type="button"
                  className="ld-card-shot"
                  aria-label={`放大预览${item.title}`}
                  onClick={() => setZoomShot(item)}
                >
                  <img
                    src={resolvedTheme === 'dark' ? item.shotDark : item.shotLight}
                    width={1440}
                    height={900}
                    alt={`${item.title}界面截图`}
                    loading="lazy"
                  />
                </button>
                <div className="ld-card-foot">
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.caption}</p>
                  </div>
                  <Link to={item.to} className="lnkbtn is-sm">
                    打开
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* -------------------------------------------------------- Boundary */}
        <section id="boundary" className="ld-boundary">
          <div className="ld-wrap ld-boundary-grid">
            <div>
              <h2>纯前端原型，不假装有后端</h2>
              <p className="ld-boundary-desc">
                界面布局、状态流转、断点交互、画板拖拽、题库筛选与键盘快捷键均已完整运行在本地浏览器，接入真实编译与调试服务时只需替换数据层。
              </p>
            </div>
            <div>
              <h3 className="ld-boundary-sub">当前留白项</h3>
              <ul className="ld-boundary-list">
                {boundaries.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </main>

      <footer className="ld-footer ld-wrap">
        <span>fancode · 个人算法工作台</span>
        <div className="ld-footer-links">
          <Link to="/workspace">编码台</Link>
          <Link to="/overview">概览</Link>
          <Link to="/problems">题库</Link>
          <Link to="/notes">沉淀</Link>
          <a href={repoUrl} target="_blank" rel="noreferrer">
            GitHub
          </a>
        </div>
      </footer>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen} title="fancode" closeButton fullWidth aria-label="页面导航">
        <nav className="ld-sheet-nav" aria-label="页面导航">
          {navLinks.map((item) => (
            <a key={item.href} href={item.href} onClick={() => setMenuOpen(false)}>
              {item.label}
              <ChevronRightIcon size={15} />
            </a>
          ))}
          <Link to="/workspace" onClick={() => setMenuOpen(false)}>
            进入编码台
            <ChevronRightIcon size={15} />
          </Link>
        </nav>
      </Sheet>

      <Modal
        open={zoomShot !== null}
        onOpenChange={(open) => {
          if (!open) setZoomShot(null)
        }}
        title={zoomShot?.title}
        size="lg"
        closeButton
      >
        <ModalBody>
          {zoomShot && (
            <>
              <figure className="ld-frame">
                <img
                  src={resolvedTheme === 'dark' ? zoomShot.shotDark : zoomShot.shotLight}
                  width={1440}
                  height={900}
                  alt={zoomShot.title}
                />
              </figure>
              <div className="ld-modal-bar">
                <p>{zoomShot.caption}</p>
                <Button
                  variant="filled"
                  size="sm"
                  onClick={() => {
                    const target = zoomShot.to
                    setZoomShot(null)
                    navigate(target)
                  }}
                >
                  打开页面
                </Button>
              </div>
            </>
          )}
        </ModalBody>
      </Modal>
    </div>
  )
}

function MenuGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="M3 6h12M3 12h12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}
