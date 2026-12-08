import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Check, Download, GripVertical, RotateCcw, Server, Upload } from 'lucide-react'
import AppShell from '../components/AppShell'
import PageHeader from '../components/PageHeader'
import {
  Badge,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  SearchInput,
  SegmentedControl,
  Select,
  Switch,
  useSlidingIndicator,
} from '../components/ui'
import {
  ACCENT_PRESETS,
  type DefaultLandingRoute,
  type DensityMode,
  type RadiusScale,
  type ThemeMode,
} from '../core/config'
import { MODULE_REGISTRY, getModuleDef, type ModuleId } from '../core/modules'
import { useStore } from '../lib/store'
import { cn, formatShortcut } from '../lib/utils'
import { checkBackendHealth } from '../services/execution'
import { useConfigStore } from '../stores/useConfigStore'

const shortcuts = [
  { keys: formatShortcut('K'), desc: '命令面板' },
  { keys: formatShortcut('J'), desc: '快速新建' },
  { keys: formatShortcut('B'), desc: '切换左栏' },
  { keys: formatShortcut('S'), desc: '保存快照' },
  { keys: formatShortcut('Enter'), desc: '运行用例' },
]

const SECTIONS = [
  { id: 'appearance', label: '外观', keywords: '主题 浅色 深色 强调色 配色 圆角 密度 名称 入口 首页' },
  { id: 'modules', label: '功能模块', keywords: '模块 导航 排序 拖拽 开关 画板 调试 AI 模板 命令面板 导出 导入 配置' },
  { id: 'editor', label: '编辑器', keywords: '字号 行高 行号 代码折叠 Monaco' },
  { id: 'backend', label: '执行与 AI', keywords: '后端 编译 运行 API 地址 模型 Key OpenAI 离线' },
  { id: 'data', label: '备份与快捷键', keywords: '数据 备份 导出 导入 JSON 重置 快捷键' },
] as const

type SectionId = (typeof SECTIONS)[number]['id']

export default function SettingsPage() {
  const { exportAllJson, importAllJson, resetDemo, updatePrefs } = useStore()
  const {
    config,
    resolvedTheme,
    updateConfig,
    updateBackend,
    updateAi,
    toggleModule,
    moveNavModule,
    reorderNavModule,
    resetConfig,
    exportConfigJson,
    importConfigJson,
  } = useConfigStore()

  const [query, setQuery] = useState('')
  const [activeSection, setActiveSection] = useState<SectionId>('appearance')
  const [draggedId, setDraggedId] = useState<ModuleId | null>(null)
  const [dragOverId, setDragOverId] = useState<ModuleId | null>(null)
  const [statusMsg, setStatusMsg] = useState('')
  const [healthText, setHealthText] = useState('')
  const [checkingHealth, setCheckingHealth] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [apiKeyDraft, setApiKeyDraft] = useState(config.ai.apiKey)

  useEffect(() => {
    setApiKeyDraft(config.ai.apiKey)
  }, [config.ai.apiKey])

  const dataFileRef = useRef<HTMLInputElement>(null)
  const cfgFileRef = useRef<HTMLInputElement>(null)

  const { containerRef: dirRef, style: dirIndicatorStyle } = useSlidingIndicator('vertical', [
    activeSection,
    Boolean(query.trim()),
  ])

  const navOrderList = config.navOrder.filter((id) => id !== 'settings')
  const toolModules = MODULE_REGISTRY.filter((m) => m.category !== 'nav')

  const q = query.trim().toLowerCase()
  const matchSection = (id: SectionId) => {
    if (!q) return true
    const sec = SECTIONS.find((s) => s.id === id)
    if (!sec) return true
    if (sec.label.toLowerCase().includes(q) || sec.keywords.toLowerCase().includes(q)) return true
    if (id === 'modules') {
      return MODULE_REGISTRY.some((m) => m.label.toLowerCase().includes(q))
    }
    return false
  }

  const jumpTo = (id: SectionId) => {
    setActiveSection(id)
    document.getElementById(`settings-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleExportAll = () => {
    const bundle = {
      data: JSON.parse(exportAllJson()),
      config: JSON.parse(exportConfigJson()),
    }
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `fancode-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setStatusMsg('已导出工作区数据与配置备份（不含 API Key）')
  }

  const handleImportAll = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      const parsed = JSON.parse(text) as { data?: unknown; config?: unknown; problems?: unknown }
      if (parsed.data) {
        const okData = importAllJson(JSON.stringify(parsed.data))
        if (parsed.config) importConfigJson(JSON.stringify(parsed.config))
        setStatusMsg(okData ? '已从备份恢复数据与配置' : '备份格式无效')
      } else {
        const ok = importAllJson(text)
        setStatusMsg(ok ? '已从备份恢复工作区数据' : '备份格式不匹配')
      }
    } catch {
      setStatusMsg('读取备份文件失败')
    }
    e.target.value = ''
  }

  const handleImportConfigOnly = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const ok = importConfigJson(await file.text())
    setStatusMsg(ok ? '已导入模块化配置方案' : '配置文件格式错误')
    e.target.value = ''
  }

  const testBackend = async () => {
    setCheckingHealth(true)
    const res = await checkBackendHealth(config.backend)
    setHealthText(res.statusText)
    setCheckingHealth(false)
  }

  const anyVisible = SECTIONS.some((s) => matchSection(s.id))

  return (
    <AppShell>
      <PageHeader
        title="设置"
        actions={
          <>
            <SearchInput
              value={query}
              onValueChange={setQuery}
              placeholder="搜索设置项…"
              className="w-full sm:w-56"
            />
            <Button size="sm" variant="ghost" onClick={resetConfig}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>恢复默认</span>
            </Button>
          </>
        }
      />

      {statusMsg && (
        <div className="mb-4 flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-[12.5px] text-[var(--ok)]">
          <span className="flex items-center gap-1.5">
            <Check className="h-3.5 w-3.5" />
            {statusMsg}
          </span>
          <button type="button" onClick={() => setStatusMsg('')} className="text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer">
            关闭
          </button>
        </div>
      )}

      {/* Full-width 2-column Settings Layout: Sticky Left Directory + Expansive Right Settings Flow */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[176px_minmax(0,1fr)] lg:items-start">
        {!q && (
          <nav
            ref={dirRef as React.RefObject<HTMLElement>}
            aria-label="设置分区"
            className="relative hidden space-y-0.5 lg:sticky lg:top-4 lg:block"
          >
            <span
              aria-hidden="true"
              style={dirIndicatorStyle}
              className="pointer-events-none absolute inset-x-0 top-0 rounded-[var(--radius-md)] bg-[var(--surface)] shadow-[var(--shadow-card)] ring-1 ring-[var(--line)]"
            />
            {SECTIONS.map((s) => {
              const active = activeSection === s.id
              return (
                <button
                  key={s.id}
                  type="button"
                  data-active={active ? 'true' : undefined}
                  onClick={() => jumpTo(s.id)}
                  className={cn(
                    'fc-press relative z-10 flex h-8.5 w-full items-center rounded-[var(--radius-md)] px-3 text-left text-[13px] cursor-pointer',
                    active ? 'font-medium text-[var(--ink)]' : 'text-[var(--muted)] hover:text-[var(--ink)]',
                  )}
                >
                  {s.label}
                </button>
              )
            })}
          </nav>
        )}

        <div className={cn('min-w-0 space-y-8 pb-10', q && 'lg:col-span-2')}>
          {!anyVisible && (
            <div className="py-16 text-center text-[13px] text-[var(--muted)]">没有匹配的设置项</div>
          )}

          {/* 1. Appearance & Branding */}
          {matchSection('appearance') && (
            <section id="settings-appearance" className="scroll-mt-4">
              <h2 className="mb-2 text-[13.5px] font-semibold text-[var(--ink)]">外观</h2>
              <div className="divide-y divide-[var(--line)] border-y border-[var(--line)] text-[13px]">
                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span className="font-medium text-[var(--ink)]">主题</span>
                  <SegmentedControl
                    aria-label="外观主题"
                    value={config.themeMode}
                    onValueChange={(v) => updateConfig({ themeMode: v as ThemeMode })}
                    items={[
                      { value: 'system', label: '跟随系统' },
                      { value: 'light', label: '浅色' },
                      { value: 'dark', label: '深色' },
                    ]}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span className="font-medium text-[var(--ink)]">强调色</span>
                  <div className="flex flex-wrap items-center gap-2">
                    {ACCENT_PRESETS.map((preset) => {
                      const active = config.accentPreset === preset.id
                      const swatch = resolvedTheme === 'dark' ? preset.dark : preset.light
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          title={preset.label}
                          aria-label={preset.label}
                          onClick={() => updateConfig({ accentPreset: preset.id })}
                          className={cn(
                            'flex h-6 w-6 items-center justify-center rounded-full border transition-transform cursor-pointer',
                            active
                              ? 'motion-safe:scale-110 border-[var(--ink)] ring-2 ring-[var(--accent)]/35'
                              : 'border-[var(--line-2)] motion-safe:hover:scale-105',
                          )}
                          style={{ background: swatch }}
                        >
                          {active && <Check className={cn('h-3 w-3', resolvedTheme === 'dark' && preset.id === 'graphite' ? 'text-black' : 'text-white')} />}
                        </button>
                      )
                    })}
                    <label className="ml-1 flex items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--line)] px-2 py-1 text-[12px] cursor-pointer">
                      <input
                        type="color"
                        aria-label="自定义强调色"
                        value={config.customAccentHex}
                        onChange={(e) => updateConfig({ accentPreset: 'custom', customAccentHex: e.target.value })}
                        className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                      />
                      <span className="font-mono text-[11px] text-[var(--muted)]">
                        {config.accentPreset === 'custom' ? config.customAccentHex : '自定义'}
                      </span>
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span className="font-medium text-[var(--ink)]">圆角</span>
                  <SegmentedControl
                    aria-label="圆角风格"
                    value={config.radius}
                    onValueChange={(v) => updateConfig({ radius: v as RadiusScale })}
                    items={[
                      { value: 'sharp', label: '6px' },
                      { value: 'balanced', label: '10px' },
                      { value: 'soft', label: '14px' },
                    ]}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span className="font-medium text-[var(--ink)]">密度</span>
                  <SegmentedControl
                    aria-label="信息密度"
                    value={config.density}
                    onValueChange={(v) => updateConfig({ density: v as DensityMode })}
                    items={[
                      { value: 'compact', label: '紧凑' },
                      { value: 'comfortable', label: '舒适' },
                    ]}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span className="font-medium text-[var(--ink)]">名称与入口</span>
                  <div className="flex items-center gap-2">
                    <Input
                      value={config.brandName}
                      aria-label="工作台名称"
                      onChange={(e) => updateConfig({ brandName: e.target.value })}
                      className="w-32"
                    />
                    <Select
                      aria-label="首页主按钮目标页"
                      value={config.defaultRoute}
                      onValueChange={(v) => updateConfig({ defaultRoute: v as DefaultLandingRoute })}
                      items={[
                        { value: '/overview', label: '概览' },
                        { value: '/workspace', label: '编码台' },
                        { value: '/problems', label: '题库' },
                      ]}
                    />
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* 2. Modular Feature Toggles & Drag + Arrow Nav Reorder */}
          {matchSection('modules') && (
            <section id="settings-modules" className="scroll-mt-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[13.5px] font-semibold text-[var(--ink)]">功能模块</h2>
                <div className="flex gap-1.5">
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      const blob = new Blob([exportConfigJson()], { type: 'application/json' })
                      const url = URL.createObjectURL(blob)
                      const a = document.createElement('a')
                      a.href = url
                      a.download = 'fancode-modules-config.json'
                      a.click()
                      URL.revokeObjectURL(url)
                    }}
                  >
                    导出配置
                  </Button>
                  <Button size="xs" variant="outline" onClick={() => cfgFileRef.current?.click()}>
                    导入配置
                  </Button>
                </div>
              </div>

              <div className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
                <div className="py-2 text-[11.5px] font-medium text-[var(--faint)]">导航顺序</div>
                {navOrderList.map((id, idx) => {
                  const def = getModuleDef(id)
                  if (!def) return null
                  const enabled = def.locked ? true : (config.enabledModules[id] ?? def.defaultEnabled)
                  const isDragging = draggedId === id
                  const isDragOver = dragOverId === id && draggedId !== id
                  return (
                    <div
                      key={id}
                      draggable
                      onDragStart={(e) => {
                        setDraggedId(id)
                        e.dataTransfer.effectAllowed = 'move'
                        e.dataTransfer.setData('text/plain', id)
                      }}
                      onDragOver={(e) => {
                        e.preventDefault()
                        e.dataTransfer.dropEffect = 'move'
                        if (dragOverId !== id) setDragOverId(id)
                      }}
                      onDragLeave={() => {
                        if (dragOverId === id) setDragOverId(null)
                      }}
                      onDrop={(e) => {
                        e.preventDefault()
                        if (draggedId && draggedId !== id) {
                          reorderNavModule(draggedId, id)
                        }
                        setDraggedId(null)
                        setDragOverId(null)
                      }}
                      onDragEnd={() => {
                        setDraggedId(null)
                        setDragOverId(null)
                      }}
                      className={cn(
                        'flex items-center justify-between gap-3 py-2.5 text-[13px] transition-colors',
                        isDragging && 'opacity-45',
                        isDragOver && 'border-t-2 border-t-[var(--accent)] bg-[var(--accent-soft)]/50',
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          aria-hidden="true"
                          title="上下拖动排序"
                          className="cursor-grab text-[var(--faint)] hover:text-[var(--ink)] active:cursor-grabbing"
                        >
                          <GripVertical className="h-3.5 w-3.5" />
                        </span>
                        <span className="font-medium text-[var(--ink)]">{def.label}</span>
                        {def.locked && <Badge tone="outline">必选</Badge>}
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`上移 ${def.label}`}
                          disabled={idx === 0}
                          onClick={() => moveNavModule(id, 'up')}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`下移 ${def.label}`}
                          disabled={idx === navOrderList.length - 1}
                          onClick={() => moveNavModule(id, 'down')}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                        <Switch
                          aria-label={`启用 ${def.label}`}
                          checked={enabled}
                          disabled={def.locked}
                          onCheckedChange={(v) => toggleModule(id, v)}
                        />
                      </div>
                    </div>
                  )
                })}

                <div className="py-2 text-[11.5px] font-medium text-[var(--faint)]">工具与效率</div>
                {toolModules.map((def) => {
                  const enabled = config.enabledModules[def.id] ?? def.defaultEnabled
                  return (
                    <div key={def.id} className="flex items-center justify-between gap-3 py-2.5 text-[13px]">
                      <span className="font-medium text-[var(--ink)]">{def.label}</span>
                      <Switch
                        aria-label={`启用 ${def.label}`}
                        checked={enabled}
                        onCheckedChange={(v) => toggleModule(def.id as ModuleId, v)}
                      />
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {/* 3. Monaco Editor */}
          {matchSection('editor') && (
            <section id="settings-editor" className="scroll-mt-4">
              <h2 className="mb-2 text-[13.5px] font-semibold text-[var(--ink)]">编辑器</h2>
              <div className="divide-y divide-[var(--line)] border-y border-[var(--line)] text-[13px]">
                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span>代码字号</span>
                  <SegmentedControl
                    aria-label="代码字号"
                    value={String(config.codeFontSize)}
                    onValueChange={(v) => {
                      const sz = Number(v) as 12 | 13 | 14 | 15
                      updateConfig({ codeFontSize: sz })
                      if (sz === 12 || sz === 13 || sz === 14) updatePrefs({ editorFontSize: sz })
                    }}
                    items={[
                      { value: '12', label: '12px' },
                      { value: '13', label: '13px' },
                      { value: '14', label: '14px' },
                      { value: '15', label: '15px' },
                    ]}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span>代码行高</span>
                  <SegmentedControl
                    aria-label="代码行高"
                    value={String(config.codeLineHeight)}
                    onValueChange={(v) => updateConfig({ codeLineHeight: Number(v) as 1.5 | 1.6 | 1.75 })}
                    items={[
                      { value: '1.5', label: '1.5' },
                      { value: '1.6', label: '1.6' },
                      { value: '1.75', label: '1.75' },
                    ]}
                  />
                </div>

                <div className="flex items-center justify-between py-3">
                  <span>行号</span>
                  <Switch
                    aria-label="显示编辑器行号"
                    checked={config.showLineNumbers}
                    onCheckedChange={(v) => updateConfig({ showLineNumbers: v })}
                  />
                </div>

                <div className="flex items-center justify-between py-3">
                  <span>代码折叠</span>
                  <Switch
                    aria-label="启用代码折叠"
                    checked={config.codeFolding}
                    onCheckedChange={(v) => updateConfig({ codeFolding: v })}
                  />
                </div>
              </div>
            </section>
          )}

          {/* 4. Backend & AI Adapter Settings */}
          {matchSection('backend') && (
            <section id="settings-backend" className="scroll-mt-4">
              <h2 className="mb-2 text-[13.5px] font-semibold text-[var(--ink)]">后端执行与 AI 接口</h2>
              <div className="divide-y divide-[var(--line)] border-y border-[var(--line)] text-[13px]">
                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span className="font-medium text-[var(--ink)]">编译运行</span>
                  <SegmentedControl
                    aria-label="编译运行模式"
                    value={config.backend.mode}
                    onValueChange={(v) => updateBackend({ mode: v as 'local-browser' | 'api-server' })}
                    items={[
                      { value: 'local-browser', label: '本地静态预检' },
                      { value: 'api-server', label: '后端 API' },
                    ]}
                  />
                </div>

                {config.backend.mode === 'api-server' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <span className="text-[var(--ink-2)]">API 地址</span>
                    <div className="flex items-center gap-2">
                      <Input
                        value={config.backend.apiBaseUrl}
                        onChange={(e) => updateBackend({ apiBaseUrl: e.target.value })}
                        placeholder="http://127.0.0.1:3456"
                        className="w-full font-mono text-xs sm:w-60"
                      />
                      <Button size="sm" variant="outline" loading={checkingHealth} onClick={testBackend}>
                        <Server className="h-3.5 w-3.5" />
                        <span>测试</span>
                      </Button>
                    </div>
                  </div>
                )}
                {healthText && <div className="py-2 text-[12px] text-[var(--muted)]">{healthText}</div>}

                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span className="font-medium text-[var(--ink)]">AI 接口</span>
                  <SegmentedControl
                    aria-label="AI 模式"
                    value={config.ai.provider}
                    onValueChange={(v) => updateAi({ provider: v as 'offline-heuristic' | 'openai-compatible' })}
                    items={[
                      { value: 'offline-heuristic', label: '离线规则' },
                      { value: 'openai-compatible', label: 'OpenAI 兼容' },
                    ]}
                  />
                </div>

                {config.ai.provider === 'openai-compatible' && (
                  <div className="grid grid-cols-1 gap-2.5 py-3 sm:grid-cols-3">
                    <Input
                      aria-label="AI Base URL"
                      value={config.ai.baseUrl}
                      onChange={(e) => updateAi({ baseUrl: e.target.value })}
                      placeholder="Base URL"
                      className="font-mono text-xs"
                    />
                    <Input
                      aria-label="AI 模型名"
                      value={config.ai.model}
                      onChange={(e) => updateAi({ model: e.target.value })}
                      placeholder="模型名（如 deepseek-chat）"
                      className="font-mono text-xs"
                    />
                    <Input
                      aria-label="AI API Key"
                      autoComplete="off"
                      type="password"
                      value={apiKeyDraft}
                      onChange={(e) => setApiKeyDraft(e.target.value)}
                      onBlur={() => {
                        if (apiKeyDraft !== config.ai.apiKey) updateAi({ apiKey: apiKeyDraft })
                      }}
                      placeholder="API Key（仅存本机）"
                      className="font-mono text-xs"
                    />
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 5. Data & Shortcuts */}
          {matchSection('data') && (
            <section id="settings-data" className="grid scroll-mt-4 grid-cols-1 gap-8 border-t border-[var(--line)] pt-6 lg:grid-cols-2">
              <div className="space-y-3">
                <h2 className="text-[13.5px] font-semibold text-[var(--ink)]">数据备份</h2>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={handleExportAll}>
                    <Download className="h-3.5 w-3.5" />
                    <span>导出 JSON</span>
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => dataFileRef.current?.click()}>
                    <Upload className="h-3.5 w-3.5" />
                    <span>从 JSON 恢复</span>
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => setConfirmReset(true)}>
                    重置示例数据
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="text-[13.5px] font-semibold text-[var(--ink)]">快捷键</h2>
                <div className="divide-y divide-[var(--line)] text-[12.5px]">
                  {shortcuts.map((s) => (
                    <div key={s.keys} className="flex items-center justify-between py-2">
                      <span className="text-[var(--ink-2)]">{s.desc}</span>
                      <kbd className="rounded border border-[var(--line)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--muted)]">
                        {s.keys}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>
      </div>

      <input ref={dataFileRef} type="file" accept=".json" className="sr-only" onChange={handleImportAll} />
      <input ref={cfgFileRef} type="file" accept=".json" className="sr-only" onChange={handleImportConfigOnly} />

      <Dialog open={confirmReset} onOpenChange={setConfirmReset}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>确认重置示例数据</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <p className="text-[13px] text-[var(--ink-2)]">
              将清空本地所有自行添加的题目、源码修改、画板和笔记，恢复到初始示例状态。确定继续吗？
            </p>
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirmReset(false)}>取消</Button>
            <Button
              variant="danger"
              onClick={() => {
                resetDemo()
                setConfirmReset(false)
                setStatusMsg('已重置为初始示例数据')
              }}
            >
              确认重置
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  )
}
