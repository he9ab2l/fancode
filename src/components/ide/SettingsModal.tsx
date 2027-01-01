import { useEffect, useRef, useState } from 'react'
import { Check, Download, RotateCcw, Upload, X } from 'lucide-react'
import { DEFAULT_CONFIG } from '../../core/config'
import { cn } from '../../lib/utils'
import { checkBackendHealth } from '../../services/execution'
import { useConfigStore } from '../../stores/useConfigStore'
import { useIdeStore } from '../../stores/useIdeStore'
import { WincModalShell } from './WincModalShell'

export function SettingsModal() {
  const open = useIdeStore((s) => s.settingsOpen)
  const setOpen = useIdeStore((s) => s.setSettingsOpen)
  const syncFromCloud = useIdeStore((s) => s.syncFromCloud)
  const resolveCloudConflict = useIdeStore((s) => s.resolveCloudConflict)
  const cloudSyncState = useIdeStore((s) => s.cloudSyncState)
  const pendingCloudConflict = useIdeStore((s) => s.pendingCloudConflict)
  const exportWorkspaceJson = useIdeStore((s) => s.exportWorkspaceJson)
  const importWorkspaceJson = useIdeStore((s) => s.importWorkspaceJson)
  const resetWorkspace = useIdeStore((s) => s.resetWorkspace)

  const config = useConfigStore((s) => s.config)
  const updateConfig = useConfigStore((s) => s.updateConfig)
  const updateBackend = useConfigStore((s) => s.updateBackend)
  const updateAi = useConfigStore((s) => s.updateAi)

  const [healthMsg, setHealthMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [testingHealth, setTestingHealth] = useState(false)
  const [dataNotice, setDataNotice] = useState('')
  const [confirmingReset, setConfirmingReset] = useState(false)
  const [aiBaseUrlDraft, setAiBaseUrlDraft] = useState(config.ai.baseUrl)
  const [aiModelDraft, setAiModelDraft] = useState(config.ai.model)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setAiBaseUrlDraft(config.ai.baseUrl)
  }, [open, config.ai.baseUrl])

  useEffect(() => {
    setAiModelDraft(config.ai.model)
  }, [open, config.ai.model])

  const commitAiBaseUrl = () => {
    const next = aiBaseUrlDraft.trim() || DEFAULT_CONFIG.ai.baseUrl
    setAiBaseUrlDraft(next)
    if (next !== config.ai.baseUrl) {
      updateAi({ baseUrl: next })
    }
  }

  const commitAiModel = () => {
    const next = aiModelDraft.trim() || DEFAULT_CONFIG.ai.model
    setAiModelDraft(next)
    if (next !== config.ai.model) {
      updateAi({ model: next })
    }
  }

  const handleClose = () => {
    commitAiBaseUrl()
    commitAiModel()
    setOpen(false)
  }

  const testBackend = async () => {
    setTestingHealth(true)
    try {
      const res = await checkBackendHealth(config.backend)
      const langs = res.languages?.length ? ` · 语言：${res.languages.join(' / ')}` : ''
      setHealthMsg({ ok: res.ok, text: `${res.statusText}${langs}` })
      if (res.ok && config.backend.mode === 'api-server' && config.backend.apiToken.trim()) {
        const synced = await syncFromCloud()
        if (synced.ok) setDataNotice(synced.message)
      }
    } finally {
      setTestingHealth(false)
    }
  }

  const handleExport = () => {
    const json = exportWorkspaceJson()
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `fancode-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setDataNotice('已导出 JSON 备份')
  }

  const handleImport = async (file: File) => {
    const text = await file.text()
    const res = importWorkspaceJson(text)
    setDataNotice(res.ok ? '备份已恢复' : res.error ?? '导入失败')
  }

  return (
    <WincModalShell
      open={open}
      onClose={handleClose}
      ariaLabel="设置"
      panelClassName="flex max-h-[84vh] w-[580px] max-w-full flex-col"
    >
        {/* Header */}
        <div className="flex h-[42px] shrink-0 items-center justify-between border-b border-[var(--border)] px-4">
          <h2 className="text-[13.5px] font-semibold text-[var(--ink)]">设置</h2>
          <button
            type="button"
            aria-label="关闭设置"
            onClick={handleClose}
            className="flex h-[26px] w-[26px] items-center justify-center rounded-[6px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body: Winc-style stepped groups */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-[12.5px]">
          {/* Appearance */}
          <section className="space-y-1.5">
            <h3 className="px-1 text-[11.5px] font-medium text-[var(--muted)]">外观</h3>
            <div className="flex items-center justify-between rounded-[8px] border border-[var(--border)] bg-[var(--group)] px-3 py-2.5">
              <div>
                <div className="font-medium text-[var(--ink)]">主题配色</div>
                <div className="text-[11.5px] text-[var(--muted)]">
                  Winc 夜航（蓝灰炭底）与 Winc 晴昼（低眩光柔白）
                </div>
              </div>
              <div className="flex rounded-[6px] border border-[var(--control-border)] bg-[var(--card)] p-0.5">
                {(
                  [
                    ['dark', '夜航'],
                    ['light', '晴昼'],
                    ['system', '跟随系统'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => updateConfig({ themeMode: mode })}
                    className={cn(
                      'min-h-[24px] rounded-[4px] px-2.5 py-0.5 text-[11.5px] transition-colors cursor-pointer',
                      config.themeMode === mode
                        ? 'bg-[var(--accent-fill)] font-medium text-[var(--on-accent)]'
                        : 'text-[var(--muted)] hover:text-[var(--ink)]',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Editor */}
          <section className="space-y-1.5">
            <h3 className="px-1 text-[11.5px] font-medium text-[var(--muted)]">编辑器</h3>
            <div className="divide-y divide-[var(--border)] rounded-[8px] border border-[var(--border)] bg-[var(--group)]">
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-[var(--ink)]">代码字号</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="减小代码字号"
                    onClick={() => updateConfig({ codeFontSize: config.codeFontSize - 1 })}
                    className="h-[24px] w-[24px] rounded-[5px] border border-[var(--control-border)] bg-[var(--card)] text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer"
                  >
                    -
                  </button>
                  <span className="w-10 text-center font-mono text-[12px] num">
                    {config.codeFontSize}px
                  </span>
                  <button
                    type="button"
                    aria-label="增大代码字号"
                    onClick={() => updateConfig({ codeFontSize: config.codeFontSize + 1 })}
                    className="h-[24px] w-[24px] rounded-[5px] border border-[var(--control-border)] bg-[var(--card)] text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              <label
                htmlFor="setting-show-line-numbers"
                className="flex items-center justify-between px-3 py-2 cursor-pointer"
              >
                <span className="text-[var(--ink)]">显示行号</span>
                <span className="flex h-6 w-6 items-center justify-center">
                  <input
                    id="setting-show-line-numbers"
                    type="checkbox"
                    checked={config.showLineNumbers}
                    onChange={(e) => updateConfig({ showLineNumbers: e.target.checked })}
                    className="h-4 w-4 accent-[var(--accent-fill)] cursor-pointer"
                  />
                </span>
              </label>

              <label
                htmlFor="setting-code-folding"
                className="flex items-center justify-between px-3 py-2 cursor-pointer"
              >
                <span className="text-[var(--ink)]">代码折叠</span>
                <span className="flex h-6 w-6 items-center justify-center">
                  <input
                    id="setting-code-folding"
                    type="checkbox"
                    checked={config.codeFolding}
                    onChange={(e) => updateConfig({ codeFolding: e.target.checked })}
                    className="h-4 w-4 accent-[var(--accent-fill)] cursor-pointer"
                  />
                </span>
              </label>
            </div>
          </section>

          {/* Execution Backend */}
          <section className="space-y-1.5">
            <h3 className="px-1 text-[11.5px] font-medium text-[var(--muted)]">代码运行后端</h3>
            <div className="space-y-2.5 rounded-[8px] border border-[var(--border)] bg-[var(--group)] p-3">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[var(--ink)]">执行模式</span>
                <div className="flex rounded-[6px] border border-[var(--control-border)] bg-[var(--card)] p-0.5">
                  {(
                    [
                      ['local-browser', '本地静态预检'],
                      ['api-server', '连接 Runner 后端'],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => updateBackend({ mode })}
                      className={cn(
                        'min-h-[24px] rounded-[4px] px-2.5 py-0.5 text-[11.5px] cursor-pointer',
                        config.backend.mode === mode
                          ? 'bg-[var(--accent-fill)] font-medium text-[var(--on-accent)]'
                          : 'text-[var(--muted)] hover:text-[var(--ink)]',
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {config.backend.mode === 'api-server' && (
                <div className="space-y-2 pt-1">
                  <label className="block space-y-1">
                    <span className="text-[11.5px] text-[var(--muted)]">
                      服务地址（留空自动使用当前域名同源 `/api`）
                    </span>
                    <input
                      value={config.backend.apiBaseUrl}
                      onChange={(e) => updateBackend({ apiBaseUrl: e.target.value })}
                      placeholder="留空即同源 /api，本地开发填 http://127.0.0.1:3456"
                      className="h-[28px] w-full rounded-[6px] border border-[var(--control-border)] bg-[var(--card)] px-2.5 font-mono text-[12px] text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11.5px] text-[var(--muted)]">
                      个人访问令牌 (Bearer Token，验证后自动开启云端运行与跨设备同步)
                    </span>
                    <input
                      type="password"
                      value={config.backend.apiToken}
                      onChange={(e) => updateBackend({ apiToken: e.target.value })}
                      placeholder="粘贴 FANCODE_API_TOKEN"
                      className="h-[28px] w-full rounded-[6px] border border-[var(--control-border)] bg-[var(--card)] px-2.5 font-mono text-[12px] text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      disabled={testingHealth}
                      onClick={() => void testBackend()}
                      className="min-h-[24px] rounded-[6px] bg-[var(--accent-fill)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--on-accent)] hover:opacity-90 cursor-pointer"
                    >
                      {testingHealth ? '连接与同步中…' : '检测连接并同步'}
                    </button>
                    <div
                      role={healthMsg && !healthMsg.ok ? 'alert' : 'status'}
                      aria-live={healthMsg && !healthMsg.ok ? 'assertive' : 'polite'}
                      className="min-h-[16px]"
                    >
                      {healthMsg && (
                        <span
                          className={cn(
                            'text-[11.5px]',
                            healthMsg.ok ? 'text-[var(--ok)]' : 'text-[var(--bad)]',
                          )}
                        >
                          {healthMsg.text}
                        </span>
                      )}
                    </div>
                  </div>
                  {(cloudSyncState === 'conflict' || pendingCloudConflict) && (
                    <div
                      role="status"
                      className="flex flex-wrap items-center gap-2 rounded-[6px] border border-[var(--border)] bg-[var(--card)] px-2.5 py-2 text-[11.5px]"
                    >
                      <span className="text-[var(--warn)]">检测到本地与云端均有改动：</span>
                      <button
                        type="button"
                        onClick={() => {
                          void resolveCloudConflict('keep-local').then((r) => setDataNotice(r.message))
                        }}
                        className="min-h-[24px] rounded-[5px] bg-[var(--accent-fill)] px-2 text-[11.5px] font-medium text-[var(--on-accent)] hover:opacity-90 cursor-pointer"
                      >
                        推送本地覆盖云端
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void resolveCloudConflict('use-cloud').then((r) => setDataNotice(r.message))
                        }}
                        className="min-h-[24px] rounded-[5px] border border-[var(--control-border)] bg-[var(--group)] px-2 text-[11.5px] text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer"
                      >
                        采用云端版本
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* AI Config */}
          <section className="space-y-1.5">
            <h3 className="px-1 text-[11.5px] font-medium text-[var(--muted)]">AI 助手接口</h3>
            <div className="space-y-2.5 rounded-[8px] border border-[var(--border)] bg-[var(--group)] p-3">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[var(--ink)]">模式</span>
                <div className="flex rounded-[6px] border border-[var(--control-border)] bg-[var(--card)] p-0.5">
                  {(
                    [
                      ['offline-heuristic', '离线分析'],
                      ['openai-compatible', 'OpenAI 兼容接口'],
                    ] as const
                  ).map(([provider, label]) => (
                    <button
                      key={provider}
                      type="button"
                      onClick={() => updateAi({ provider })}
                      className={cn(
                        'min-h-[24px] rounded-[4px] px-2.5 py-0.5 text-[11.5px] cursor-pointer',
                        config.ai.provider === provider
                          ? 'bg-[var(--accent-fill)] font-medium text-[var(--on-accent)]'
                          : 'text-[var(--muted)] hover:text-[var(--ink)]',
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {config.ai.provider === 'openai-compatible' && (
                <div className="space-y-2 pt-1">
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block space-y-1">
                      <span className="text-[11.5px] text-[var(--muted)]">Base URL</span>
                      <input
                        value={aiBaseUrlDraft}
                        onChange={(e) => setAiBaseUrlDraft(e.target.value)}
                        onBlur={commitAiBaseUrl}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                            e.preventDefault()
                            commitAiBaseUrl()
                          }
                        }}
                        placeholder={DEFAULT_CONFIG.ai.baseUrl}
                        className="h-[28px] w-full rounded-[6px] border border-[var(--control-border)] bg-[var(--card)] px-2 font-mono text-[12px] text-[var(--ink)] placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11.5px] text-[var(--muted)]">Model</span>
                      <input
                        value={aiModelDraft}
                        onChange={(e) => setAiModelDraft(e.target.value)}
                        onBlur={commitAiModel}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                            e.preventDefault()
                            commitAiModel()
                          }
                        }}
                        placeholder={DEFAULT_CONFIG.ai.model}
                        className="h-[28px] w-full rounded-[6px] border border-[var(--control-border)] bg-[var(--card)] px-2 font-mono text-[12px] text-[var(--ink)] placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </label>
                  </div>
                  <label className="block space-y-1">
                    <span className="text-[11.5px] text-[var(--muted)]">API Key</span>
                    <input
                      type="password"
                      value={config.ai.apiKey}
                      onChange={(e) => updateAi({ apiKey: e.target.value })}
                      placeholder="sk-..."
                      className="h-[28px] w-full rounded-[6px] border border-[var(--control-border)] bg-[var(--card)] px-2.5 font-mono text-[12px] text-[var(--ink)] placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </label>
                  <div className="space-y-1">
                    <label className="flex min-h-[24px] items-center gap-1.5 text-[11.5px] text-[var(--muted)] cursor-pointer">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center">
                        <input
                          type="checkbox"
                          checked={config.ai.useLocalProxy}
                          onChange={(e) => updateAi({ useLocalProxy: e.target.checked })}
                          className="h-4 w-4 accent-[var(--accent-fill)] cursor-pointer"
                        />
                      </span>
                      <span>通过本地后端 /api/ai/chat 转发（防 CORS，支持服务端 Key）</span>
                    </label>
                    {config.ai.useLocalProxy && config.backend.mode !== 'api-server' && (
                      <p className="text-[11.5px] text-[var(--warn)]">
                        当前代码运行后端处于「本地静态预检」模式，请先在上方切换为「连接 Runner 后端」后再使用本地转发，或取消勾选并填写 API Key 直连。
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Data */}
          <section className="space-y-1.5">
            <h3 className="px-1 text-[11.5px] font-medium text-[var(--muted)]">工作区数据 (IndexedDB)</h3>
            <div className="flex flex-wrap items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--group)] p-3">
              <button
                type="button"
                onClick={handleExport}
                className="flex min-h-[24px] items-center gap-1.5 rounded-[6px] border border-[var(--control-border)] bg-[var(--card)] px-2.5 py-1 text-[12px] text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>导出备份</span>
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex min-h-[24px] items-center gap-1.5 rounded-[6px] border border-[var(--control-border)] bg-[var(--card)] px-2.5 py-1 text-[12px] text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>导入备份</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) void handleImport(f)
                  e.target.value = ''
                }}
              />
              {confirmingReset ? (
                <div className="ml-auto flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      void resetWorkspace()
                      setConfirmingReset(false)
                      setDataNotice('已重置为初始工作区')
                    }}
                    className="flex min-h-[24px] items-center gap-1 rounded-[6px] bg-[var(--bad)] px-2.5 py-1 text-[12px] font-medium text-[var(--on-accent)] hover:opacity-90 cursor-pointer"
                  >
                    确认清空重置
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(false)}
                    className="flex min-h-[24px] items-center rounded-[6px] px-2 py-1 text-[12px] text-[var(--muted)] hover:bg-[var(--hover)] cursor-pointer"
                  >
                    取消
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingReset(true)}
                  className="ml-auto flex min-h-[24px] items-center gap-1 rounded-[6px] px-2.5 py-1 text-[12px] text-[var(--bad)] hover:bg-[var(--bad-soft)] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>重置数据</span>
                </button>
              )}
              <div role="status" aria-live="polite" className="w-full">
                {dataNotice && (
                  <span className="flex items-center gap-1 text-[11.5px] text-[var(--ok)]">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    {dataNotice}
                  </span>
                )}
              </div>
            </div>
          </section>
        </div>
    </WincModalShell>
  )
}
