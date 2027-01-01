import { memo } from 'react'
import { Command, Monitor, Moon, Settings, Sun } from 'lucide-react'
import { useConfigStore } from '../../stores/useConfigStore'
import { useIdeStore } from '../../stores/useIdeStore'
import { LANGUAGE_META } from '../../types/ide'

function formatSavedClock(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('zh-CN', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export const WincStatusBar = memo(function WincStatusBar() {
  const config = useConfigStore((s) => s.config)
  const resolvedTheme = useConfigStore((s) => s.resolvedTheme)
  const cycleTheme = useConfigStore((s) => s.cycleTheme)

  const openTabs = useIdeStore((s) => s.openTabs)
  const activeTabId = useIdeStore((s) => s.activeTabId)
  const files = useIdeStore((s) => s.files)
  const problems = useIdeStore((s) => s.problems)
  const cursorLine = useIdeStore((s) => s.cursorLine)
  const saving = useIdeStore((s) => s.saving)
  const lastSavedAt = useIdeStore((s) => s.lastSavedAt)
  const cloudSyncState = useIdeStore((s) => s.cloudSyncState)
  const cloudSyncMessage = useIdeStore((s) => s.cloudSyncMessage)
  const cloudSyncAuthError = useIdeStore((s) => s.cloudSyncAuthError)
  const retryCloudSync = useIdeStore((s) => s.retryCloudSync)
  const setPaletteOpen = useIdeStore((s) => s.setPaletteOpen)
  const setSettingsOpen = useIdeStore((s) => s.setSettingsOpen)

  const activeTab = openTabs.find((t) => t.id === activeTabId) ?? null
  let langLabel = ''
  if (activeTab?.kind === 'file') {
    const f = files.find((x) => x.id === activeTab.refId)
    if (f) langLabel = LANGUAGE_META[f.language]?.label ?? f.language
  } else if (activeTab?.kind === 'problem') {
    const p = problems.find((x) => x.id === activeTab.refId)
    if (p) langLabel = LANGUAGE_META[p.language]?.label ?? p.language
  }

  const isCloudMode = config.backend.mode === 'api-server'
  const hasToken = Boolean(config.backend.apiToken.trim())
  const savedTime = formatSavedClock(lastSavedAt)

  let dotColor = 'var(--dim)'
  let statusText = '本地预览 · IndexedDB 已同步'
  let statusTitle = '配置运行后端与云端同步'
  let isErrorRetry = false

  if (isCloudMode && !hasToken) {
    dotColor = 'var(--warn)'
    statusText = '云端后端 · 点此填令牌'
  } else if (isCloudMode && hasToken) {
    if (cloudSyncState === 'conflict') {
      dotColor = 'var(--warn)'
      statusText = '云端有冲突 · 点击处理'
      statusTitle = cloudSyncMessage || '本地与云端均有修改，点击打开设置处理'
    } else if (cloudSyncState === 'error') {
      dotColor = 'var(--bad)'
      if (cloudSyncAuthError) {
        statusText = '令牌无效 · 点击更新'
        statusTitle = cloudSyncMessage || '访问令牌无效 (HTTP 401)，点击打开设置更新令牌'
      } else {
        statusText = `云端同步失败 (${cloudSyncMessage || '网络异常'}) · 点击重试`
        statusTitle = `${cloudSyncMessage || '网络异常'} — 点击重试云端同步`
        isErrorRetry = true
      }
    } else if (saving || cloudSyncState === 'syncing') {
      dotColor = 'var(--accent)'
      statusText = '云端同步中…'
    } else if (cloudSyncState === 'synced') {
      dotColor = 'var(--ok)'
      statusText = savedTime ? `云端已同步 · ${savedTime}` : '云端已同步'
    } else {
      dotColor = 'var(--warn)'
      statusText = '云端未验证 · 点击检测'
      statusTitle = '已填写令牌但尚未完成验证同步，点击打开设置检测连接'
    }
  } else if (saving) {
    statusText = '本地保存中…'
  } else if (savedTime) {
    statusText = `本地预览 · 已保存 ${savedTime}`
  }

  const themeLabel =
    config.themeMode === 'system' ? '系统' : resolvedTheme === 'dark' ? '夜航' : '晴昼'

  // Concise, non-spammy live announcement text (omits ticking save clock)
  const liveSyncAnnouncement = isCloudMode
    ? !hasToken
      ? '云端后端未填写令牌'
      : cloudSyncState === 'conflict'
        ? '云端同步检测到冲突'
        : cloudSyncState === 'error'
          ? cloudSyncAuthError
            ? '访问令牌无效，请前往设置更新'
            : `云端同步失败：${cloudSyncMessage || '网络异常'}`
          : cloudSyncState === 'syncing'
            ? '正在与云端同步'
            : cloudSyncState === 'synced'
              ? '云端已同步'
              : ''
    : ''

  return (
    <footer className="flex h-[26px] shrink-0 items-center justify-between px-3 text-[11.5px] text-[var(--muted)] select-none">
      <span role="status" aria-live="polite" className="sr-only">
        {liveSyncAnnouncement}
      </span>
      {/* Left: single unified sync/runtime status pill + language & cursor */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (isErrorRetry) {
              void retryCloudSync()
            } else {
              setSettingsOpen(true)
            }
          }}
          className="flex min-h-[24px] min-w-[24px] items-center gap-1.5 rounded px-1 hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
          title={statusTitle}
        >
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ background: dotColor }}
          />
          <span className="truncate">{statusText}</span>
        </button>

        {langLabel && (
          <>
            <span className="font-mono text-[11px]">{langLabel}</span>
            <span className="font-mono text-[11px] num">Ln {cursorLine}</span>
          </>
        )}
      </div>

      {/* Right: quiet Winc controls (Output & AI toggles live canonically in WincTabBar) */}
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="flex h-[24px] min-w-[24px] items-center gap-1 rounded px-1.5 hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
          title="全局命令面板 (⌘K)"
        >
          <Command className="h-3 w-3" aria-hidden="true" />
          <span className="font-mono text-[10.5px]">⌘K</span>
          <span className="sr-only"> 打开全局命令面板</span>
        </button>

        <button
          type="button"
          onClick={cycleTheme}
          title={`主题：${config.themeMode === 'system' ? '跟随系统' : resolvedTheme === 'dark' ? 'Winc 夜航' : 'Winc 晴昼'}`}
          className="flex h-[24px] min-w-[24px] items-center gap-1 rounded px-1.5 hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
        >
          {config.themeMode === 'system' ? (
            <Monitor className="h-3 w-3" aria-hidden="true" />
          ) : resolvedTheme === 'dark' ? (
            <Moon className="h-3 w-3" aria-hidden="true" />
          ) : (
            <Sun className="h-3 w-3" aria-hidden="true" />
          )}
          <span className="sr-only md:not-sr-only">{themeLabel}</span>
          <span className="sr-only"> 切换浅深色主题</span>
        </button>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          title="打开设置 (⌘,)"
          className="flex h-[24px] min-w-[24px] items-center gap-1 rounded px-1.5 hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
        >
          <Settings className="h-3 w-3" aria-hidden="true" />
          <span>设置</span>
        </button>
      </div>
    </footer>
  )
})
