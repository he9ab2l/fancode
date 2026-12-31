import { useRef, useState } from 'react'
import { AlertCircle, ArrowDown, ArrowUp, Check, Download, RotateCcw, Server, Upload } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import AppShell from '../components/AppShell'
import PageHeader from '../components/PageHeader'
import {
  Badge,
  Button,
  ConfirmDialog,
  Input,
  SegmentedControl,
  Select,
  Switch,
} from '../components/ui'
import {
  ACCENT_PRESETS,
  type DefaultLandingRoute,
  type DensityMode,
  type RadiusScale,
} from '../core/config'
import { MODULE_REGISTRY, getModuleDef, type ModuleId } from '../core/modules'
import { useStoreShallow } from '../lib/store'
import type { ThemeMode } from '../lib/theme'
import { cn } from '../lib/utils'
import { checkBackendHealth } from '../services/execution'
import { useConfigStore } from '../stores/useConfigStore'

const SHORTCUTS = [
  { keys: '⌘ / Ctrl + K', desc: '打开全局命令面板（搜索页面、题目与笔记）' },
  { keys: '⌘ / Ctrl + J', desc: '快速新建笔记、学习任务、源码文件或画板' },
  { keys: '⌘ / Ctrl + B', desc: '展开或收起编码台左侧栏' },
  { keys: '⌘ / Ctrl + S', desc: '保存当前源码快照' },
  { keys: '⌘ / Ctrl + Enter', desc: '运行当前题目用例或演草室草稿' },
]

function SettingRow({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 py-2">
      <div className="min-w-0">
        <div className="text-[length:var(--text-sm)] font-medium text-[var(--ink)]">{title}</div>
        {description && <p className="mt-1 text-[length:var(--text-xs)] text-[var(--muted)]">{description}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

export default function SettingsPage() {
  const { exportAllJson, importAllJson, resetDemo } = useStoreShallow((s) => ({
    exportAllJson: s.exportAllJson,
    importAllJson: s.importAllJson,
    resetDemo: s.resetDemo,
  }))

  const {
    config,
    resolvedTheme,
    updateConfig,
    updateBackend,
    updateAi,
    toggleModule,
    moveNavModule,
    resetConfig,
    exportConfigJson,
    importConfigJson,
  } = useConfigStore(
    useShallow((s) => ({
      config: s.config,
      resolvedTheme: s.resolvedTheme,
      updateConfig: s.updateConfig,
      updateBackend: s.updateBackend,
      updateAi: s.updateAi,
      toggleModule: s.toggleModule,
      moveNavModule: s.moveNavModule,
      resetConfig: s.resetConfig,
      exportConfigJson: s.exportConfigJson,
      importConfigJson: s.importConfigJson,
    })),
  )

  const [notice, setNotice] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null)
  const [health, setHealth] = useState<{ ok: boolean; text: string } | null>(null)
  const [checkingHealth, setCheckingHealth] = useState(false)
  const [confirmResetData, setConfirmResetData] = useState(false)
  const [confirmResetConfig, setConfirmResetConfig] = useState(false)
  const dataFileRef = useRef<HTMLInputElement>(null)
  const cfgFileRef = useRef<HTMLInputElement>(null)

  const navOrderList = config.navOrder.filter((id) => id !== 'settings')
  const toolModules = MODULE_REGISTRY.filter((m) => m.category !== 'nav')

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
    setNotice({ text: '已导出题库数据与界面配置（不包含 API Key）', tone: 'ok' })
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
        setNotice(
          okData
            ? { text: '已从备份恢复数据与配置', tone: 'ok' }
            : { text: '备份文件内容无效，未做修改', tone: 'err' },
        )
      } else {
        const ok = importAllJson(text)
        setNotice(
          ok
            ? { text: '已从备份恢复工作区数据', tone: 'ok' }
            : { text: '文件格式不匹配，请确认是 fancode 导出的 JSON', tone: 'err' },
        )
      }
    } catch {
      setNotice({ text: '读取备份文件失败，请确认文件为有效 JSON', tone: 'err' })
    }
    e.target.value = ''
  }

  const handleImportConfigOnly = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const ok = importConfigJson(await file.text())
      setNotice(
        ok
          ? { text: '已导入界面与模块配置', tone: 'ok' }
          : { text: '配置文件格式无效', tone: 'err' },
      )
    } catch {
      setNotice({ text: '读取配置文件失败', tone: 'err' })
    }
    e.target.value = ''
  }

  const testBackend = async () => {
    setCheckingHealth(true)
    const res = await checkBackendHealth(config.backend)
    const extra = res.compilers && res.compilers.length > 0 ? `（${res.compilers.join(' / ')}）` : ''
    setHealth({ ok: res.ok, text: `${res.statusText}${extra}` })
    setCheckingHealth(false)
  }

  const parseGoalInt = (raw: string, fallback: number, min: number, max: number) => {
    const n = Number(raw)
    if (!Number.isFinite(n)) return fallback
    return Math.max(min, Math.min(max, Math.round(n)))
  }

  return (
    <AppShell narrow>
      <PageHeader
        title="设置"
        description="调整外观、学习目标、功能模块、编辑器参数以及本地编译与模型接口。"
        actions={
          <>
            <Button size="sm" variant="outline" onClick={handleExportAll}>
              <Download className="h-3.5 w-3.5" />
              <span>导出备份</span>
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirmResetConfig(true)}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>恢复默认设置</span>
            </Button>
          </>
        }
      />

      {notice && (
        <div
          role={notice.tone === 'err' ? 'alert' : 'status'}
          className={cn(
            'mb-6 flex items-center justify-between rounded-[var(--radius-md)] px-4 py-2 text-[length:var(--text-xs)]',
            notice.tone === 'ok'
              ? 'bg-[var(--ok-soft)] text-[var(--ok)]'
              : 'bg-[var(--bad-soft)] text-[var(--bad)]',
          )}
        >
          <span className="flex items-center gap-2">
            {notice.tone === 'ok' ? <Check className="h-3.5 w-3.5 shrink-0" /> : <AlertCircle className="h-3.5 w-3.5 shrink-0" />}
            <span>{notice.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="ml-3 text-[length:var(--text-xs)] text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
          >
            关闭
          </button>
        </div>
      )}

      <div className="space-y-10 pb-12">
        {/* 1. Appearance */}
        <section className="space-y-4">
          <h2 className="text-[length:var(--text-md)] font-semibold leading-6 tracking-[-0.015em] text-[var(--ink)]">外观</h2>
          <div className="space-y-3">
            <SettingRow title="主题模式" description="可跟随系统自动切换浅色与深色外观。">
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
            </SettingRow>

            <SettingRow title="强调色" description="用于主操作按钮、活动状态与焦点指示，自动保证 WCAG AA 对比度。">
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
                      aria-pressed={active}
                      onClick={() => updateConfig({ accentPreset: preset.id })}
                      className={cn(
                        'flex h-6 w-6 items-center justify-center rounded-full border transition-transform duration-[var(--m-in)] cursor-pointer',
                        active
                          ? 'scale-110 border-[var(--ink)] ring-2 ring-[var(--accent)]/30'
                          : 'border-[var(--line-2)] hover:scale-105',
                      )}
                      style={{ background: swatch }}
                    >
                      {active && <Check className="h-3 w-3 text-[var(--on-accent)]" />}
                    </button>
                  )
                })}
                <label className="ml-1 flex h-8 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--line)] px-2 text-[length:var(--text-xs)] cursor-pointer">
                  <input
                    type="color"
                    aria-label="自定义强调色"
                    value={config.customAccentHex}
                    onChange={(e) => updateConfig({ accentPreset: 'custom', customAccentHex: e.target.value })}
                    className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                  />
                  <span className="font-mono text-[length:var(--text-micro)] text-[var(--muted)]">
                    {config.accentPreset === 'custom' ? config.customAccentHex : '自定义'}
                  </span>
                </label>
              </div>
            </SettingRow>

            <SettingRow title="圆角风格" description="按 Atlassian 圆角阶梯统一调整按钮、输入框与弹层圆角。">
              <SegmentedControl
                aria-label="圆角风格"
                value={config.radius}
                onValueChange={(v) => updateConfig({ radius: v as RadiusScale })}
                items={[
                  { value: 'sharp', label: '锐利' },
                  { value: 'balanced', label: '均衡' },
                  { value: 'soft', label: '柔和' },
                ]}
              />
            </SettingRow>

            <SettingRow title="界面密度" description="调节页面外边距、区块节奏与列表行高。">
              <SegmentedControl
                aria-label="信息密度"
                value={config.density}
                onValueChange={(v) => updateConfig({ density: v as DensityMode })}
                items={[
                  { value: 'compact', label: '紧凑' },
                  { value: 'comfortable', label: '舒适' },
                ]}
              />
            </SettingRow>

            <SettingRow title="工作台名称与默认入口" description="点击首页「进入工作台」时打开的默认页面。">
              <div className="flex items-center gap-2">
                <Input
                  value={config.brandName}
                  aria-label="工作台名称"
                  onChange={(e) => updateConfig({ brandName: e.target.value })}
                  className="w-32"
                />
                <Select
                  aria-label="默认入口路由"
                  value={config.defaultRoute}
                  onValueChange={(v) => updateConfig({ defaultRoute: v as DefaultLandingRoute })}
                  items={[
                    { value: '/overview', label: '概览' },
                    { value: '/workspace', label: '编码台' },
                    { value: '/problems', label: '题库' },
                  ]}
                />
              </div>
            </SettingRow>
          </div>
        </section>

        {/* 2. Study Goals (F7) */}
        <section className="space-y-4">
          <h2 className="text-[length:var(--text-md)] font-semibold leading-6 tracking-[-0.015em] text-[var(--ink)]">
            学习目标
          </h2>
          <div className="grid grid-cols-1 gap-4 rounded-[var(--radius-lg)] bg-[var(--bg)]/70 p-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label htmlFor="cfg-goal-daily-min" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                每日专注时长（分钟）
              </label>
              <Input
                id="cfg-goal-daily-min"
                type="number"
                min={10}
                max={720}
                value={config.dailyGoalMinutes}
                onChange={(e) =>
                  updateConfig({ dailyGoalMinutes: parseGoalInt(e.target.value, config.dailyGoalMinutes, 10, 720) })
                }
                className="font-mono num"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="cfg-goal-weekly-min" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                每周专注时长（分钟）
              </label>
              <Input
                id="cfg-goal-weekly-min"
                type="number"
                min={30}
                max={5000}
                value={config.weeklyGoalMinutes}
                onChange={(e) =>
                  updateConfig({ weeklyGoalMinutes: parseGoalInt(e.target.value, config.weeklyGoalMinutes, 30, 5000) })
                }
                className="font-mono num"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="cfg-goal-daily-prob" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                每日目标题数
              </label>
              <Input
                id="cfg-goal-daily-prob"
                type="number"
                min={1}
                max={50}
                value={config.dailyProblemGoal}
                onChange={(e) =>
                  updateConfig({ dailyProblemGoal: parseGoalInt(e.target.value, config.dailyProblemGoal, 1, 50) })
                }
                className="font-mono num"
              />
            </div>
          </div>
        </section>

        {/* 3. Modules */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[length:var(--text-md)] font-semibold leading-6 tracking-[-0.015em] text-[var(--ink)]">
                功能模块
              </h2>
              <p className="mt-1 text-[length:var(--text-xs)] text-[var(--muted)]">按需启停页面与工具，或调整侧栏导航顺序。</p>
            </div>
            <div className="flex gap-2">
              <Button
                size="xs"
                variant="outline"
                onClick={() => {
                  const blob = new Blob([exportConfigJson()], { type: 'application/json' })
                  const url = URL.createObjectURL(blob)
                  const a = document.createElement('a')
                  a.href = url
                  a.download = 'fancode-config.json'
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

          <div className="space-y-5">
            <div className="space-y-1">
              <div className="mb-2 text-[length:var(--text-xs)] font-medium text-[var(--faint)]">导航页面</div>
              {navOrderList.map((id, idx) => {
                const def = getModuleDef(id)
                if (!def) return null
                const enabled = def.locked ? true : (config.enabledModules[id] ?? def.defaultEnabled)
                return (
                  <div
                    key={id}
                    className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] px-3 py-2 transition-colors duration-[var(--m-in)] hover:bg-[var(--surface-2)]/50"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[length:var(--text-sm)] font-medium text-[var(--ink)]">{def.label}</span>
                        <span className="font-mono text-[length:var(--text-micro)] text-[var(--faint)]">{def.route}</span>
                        {def.locked && <Badge tone="outline">必选</Badge>}
                      </div>
                      <p className="mt-0.5 truncate text-[length:var(--text-xs)] text-[var(--muted)]">{def.description}</p>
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
            </div>

            <div className="space-y-1">
              <div className="mb-2 text-[length:var(--text-xs)] font-medium text-[var(--faint)]">工作台与效率工具</div>
              {toolModules.map((def) => {
                const enabled = config.enabledModules[def.id] ?? def.defaultEnabled
                return (
                  <div
                    key={def.id}
                    className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] px-3 py-2 transition-colors duration-[var(--m-in)] hover:bg-[var(--surface-2)]/50"
                  >
                    <div className="min-w-0">
                      <div className="text-[length:var(--text-sm)] font-medium text-[var(--ink)]">{def.label}</div>
                      <p className="mt-0.5 truncate text-[length:var(--text-xs)] text-[var(--muted)]">{def.description}</p>
                    </div>
                    <Switch
                      aria-label={`启用 ${def.label}`}
                      checked={enabled}
                      onCheckedChange={(v) => toggleModule(def.id as ModuleId, v)}
                    />
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* 4. Editor */}
        <section className="space-y-4">
          <h2 className="text-[length:var(--text-md)] font-semibold leading-6 tracking-[-0.015em] text-[var(--ink)]">编辑器</h2>
          <div className="space-y-3">
            <SettingRow title="代码字号" description="应用于编码台与演草室的 Monaco 编辑器。">
              <SegmentedControl
                aria-label="代码字号"
                value={String(config.codeFontSize)}
                onValueChange={(v) => updateConfig({ codeFontSize: Number(v) as 12 | 13 | 14 | 15 })}
                items={[
                  { value: '12', label: '12px' },
                  { value: '13', label: '13px' },
                  { value: '14', label: '14px' },
                  { value: '15', label: '15px' },
                ]}
              />
            </SettingRow>

            <SettingRow title="代码行高">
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
            </SettingRow>

            <SettingRow title="显示行号">
              <Switch
                aria-label="显示编辑器行号"
                checked={config.showLineNumbers}
                onCheckedChange={(v) => updateConfig({ showLineNumbers: v })}
              />
            </SettingRow>

            <SettingRow title="代码折叠">
              <Switch
                aria-label="启用代码折叠"
                checked={config.codeFolding}
                onCheckedChange={(v) => updateConfig({ codeFolding: v })}
              />
            </SettingRow>
          </div>
        </section>

        {/* 5. Backend & AI Adapter (F1, F4) */}
        <section className="space-y-4">
          <h2 className="text-[length:var(--text-md)] font-semibold leading-6 tracking-[-0.015em] text-[var(--ink)]">
            后端执行与 AI 接口
          </h2>
          <div className="space-y-4">
            <SettingRow
              title="编译运行模式"
              description="本地模式仅做静态预检，不执行用例；运行 npm run server 并切换为后端 API 后支持真实多文件编译对拍。"
            >
              <SegmentedControl
                aria-label="编译运行模式"
                value={config.backend.mode}
                onValueChange={(v) => {
                  const next = v as 'local-browser' | 'api-server'
                  updateBackend({ mode: next })
                  if (next === 'local-browser') setHealth(null)
                }}
                items={[
                  { value: 'local-browser', label: '本地静态预检' },
                  { value: 'api-server', label: '后端 API' },
                ]}
              />
            </SettingRow>

            {(config.backend.mode === 'api-server' ||
              (config.ai.provider === 'openai-compatible' && Boolean(config.ai.useLocalProxy))) && (
              <div className="space-y-3 rounded-[var(--radius-lg)] bg-[var(--bg)]/70 p-4">
                <div className="space-y-1">
                  <label htmlFor="cfg-api-url" className="block text-[length:var(--text-xs)] font-medium text-[var(--ink-2)]">
                    编译服务地址
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      id="cfg-api-url"
                      value={config.backend.apiBaseUrl}
                      onChange={(e) => {
                        updateBackend({ apiBaseUrl: e.target.value })
                        setHealth(null)
                      }}
                      placeholder="http://127.0.0.1:3456"
                      className="max-w-xs flex-1 font-mono text-[length:var(--text-xs)]"
                    />
                    {config.backend.mode === 'api-server' && (
                      <Button size="sm" variant="outline" loading={checkingHealth} onClick={() => void testBackend()}>
                        <Server className="h-3.5 w-3.5" />
                        <span>检测连接</span>
                      </Button>
                    )}
                  </div>
                </div>
                <div className="space-y-1">
                  <label htmlFor="cfg-api-token" className="block text-[length:var(--text-xs)] font-medium text-[var(--ink-2)]">
                    本地服务访问令牌（Bearer Token，仅存本机）
                  </label>
                  <Input
                    id="cfg-api-token"
                    type="password"
                    value={config.backend.apiToken ?? ''}
                    onChange={(e) => {
                      updateBackend({ apiToken: e.target.value })
                      setHealth(null)
                    }}
                    placeholder="粘贴服务端启动日志输出的令牌或 FANCODE_API_TOKEN"
                    className="max-w-md font-mono text-[length:var(--text-xs)]"
                  />
                  <p className="text-[length:var(--text-xs)] text-[var(--muted)]">
                    用于校验 /api/health、/api/execute 与本地 AI 代理请求，不会随配置导出外发。
                  </p>
                </div>
                {health && (
                  <p className={cn('text-[length:var(--text-xs)]', health.ok ? 'text-[var(--ok)]' : 'text-[var(--bad)]')}>
                    {health.text}
                  </p>
                )}
              </div>
            )}

            <SettingRow
              title="AI 代码分析"
              description="配置 OpenAI 兼容接口后启用在线逐行走查；未配置 API Key 时使用本地规则分析。"
            >
              <SegmentedControl
                aria-label="AI 模式"
                value={config.ai.provider}
                onValueChange={(v) => updateAi({ provider: v as 'offline-heuristic' | 'openai-compatible' })}
                items={[
                  { value: 'offline-heuristic', label: '本地规则' },
                  { value: 'openai-compatible', label: 'OpenAI 兼容' },
                ]}
              />
            </SettingRow>

            {config.ai.provider === 'openai-compatible' && (
              <div className="space-y-3 rounded-[var(--radius-lg)] bg-[var(--bg)]/70 p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <label htmlFor="cfg-ai-url" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                      接口地址 (Base URL)
                    </label>
                    <Input
                      id="cfg-ai-url"
                      value={config.ai.baseUrl}
                      onChange={(e) => updateAi({ baseUrl: e.target.value })}
                      placeholder="https://api.openai.com/v1"
                      className="font-mono text-[length:var(--text-xs)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="cfg-ai-model" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                      模型名称
                    </label>
                    <Input
                      id="cfg-ai-model"
                      value={config.ai.model}
                      onChange={(e) => updateAi({ model: e.target.value })}
                      placeholder="gpt-4o-mini"
                      className="font-mono text-[length:var(--text-xs)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="cfg-ai-key" className="block text-[length:var(--text-xs)] text-[var(--muted)]">
                      API Key（仅存本机）
                    </label>
                    <Input
                      id="cfg-ai-key"
                      type="password"
                      value={config.ai.apiKey}
                      onChange={(e) => updateAi({ apiKey: e.target.value })}
                      placeholder={config.ai.useLocalProxy ? '可留空以使用服务端环境变量' : '不会随配置导出外发'}
                      className="font-mono text-[length:var(--text-xs)]"
                    />
                  </div>
                </div>

                {/* F4: Local Server AI Proxy Toggle */}
                <div className="flex items-center justify-between gap-4 border-t border-[var(--line)] pt-3">
                  <div>
                    <div className="text-[length:var(--text-xs)] font-medium text-[var(--ink)]">经本地服务转发（防 CORS）</div>
                    <p className="mt-0.5 text-[length:var(--text-xs)] text-[var(--muted)]">
                      通过 {config.backend.apiBaseUrl}/api/ai/chat 透传请求，优先读取服务端 OPENAI_API_KEY。
                    </p>
                  </div>
                  <Switch
                    aria-label="经本地服务转发 AI 请求"
                    checked={Boolean(config.ai.useLocalProxy)}
                    onCheckedChange={(v) => updateAi({ useLocalProxy: v })}
                  />
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 6. Data & Shortcuts */}
        <section className="space-y-4">
          <h2 className="text-[length:var(--text-md)] font-semibold leading-6 tracking-[-0.015em] text-[var(--ink)]">
            数据与备份
          </h2>
          <p className="text-[length:var(--text-xs)] text-[var(--muted)]">
            全部题库、源码、模板、专注记录、画板与笔记存储在当前浏览器本地。可随时导出 JSON 存档或从备份恢复。
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={handleExportAll}>
              <Download className="h-3.5 w-3.5" />
              <span>导出全量 JSON</span>
            </Button>
            <Button size="sm" variant="outline" onClick={() => dataFileRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" />
              <span>从备份恢复</span>
            </Button>
            <Button size="sm" variant="danger" onClick={() => setConfirmResetData(true)}>
              重置本地数据
            </Button>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-[length:var(--text-md)] font-semibold leading-6 tracking-[-0.015em] text-[var(--ink)]">快捷键</h2>
          <div className="divide-y divide-[var(--line)] text-[length:var(--text-sm)]">
            {SHORTCUTS.map((s) => (
              <div key={s.keys} className="flex items-center justify-between gap-4 py-2">
                <span className="text-[var(--ink-2)]">{s.desc}</span>
                <kbd className="shrink-0 rounded-[var(--radius-xs)] bg-[var(--bg)] px-2 py-0.5 font-mono text-[length:var(--text-micro)] text-[var(--muted)]">
                  {s.keys}
                </kbd>
              </div>
            ))}
          </div>
        </section>
      </div>

      <input ref={dataFileRef} type="file" accept=".json" className="sr-only" onChange={handleImportAll} />
      <input ref={cfgFileRef} type="file" accept=".json" className="sr-only" onChange={handleImportConfigOnly} />

      <ConfirmDialog
        open={confirmResetConfig}
        onOpenChange={setConfirmResetConfig}
        title="恢复默认设置"
        description="将重置外观、学习目标、模块开关与导航顺序为默认值，你的题目、源码与笔记不受影响。"
        confirmLabel="恢复默认"
        onConfirm={() => {
          resetConfig()
          setNotice({ text: '已恢复默认设置', tone: 'ok' })
        }}
      />

      <ConfirmDialog
        open={confirmResetData}
        onOpenChange={setConfirmResetData}
        title="重置本地数据"
        description="将清空当前浏览器中的所有题目修改、源码快照、画板与笔记，恢复到初始内置题目集。此操作无法撤销。"
        confirmLabel="确认重置"
        onConfirm={() => {
          resetDemo()
          setNotice({ text: '已重置本地工作区数据', tone: 'ok' })
        }}
      />
    </AppShell>
  )
}
