import { memo } from 'react'
import { Command, Monitor, Moon, Settings, Sparkles, Sun, Terminal } from 'lucide-react'
import { useConfigStore } from '../../stores/useConfigStore'
import { useIdeStore } from '../../stores/useIdeStore'
import { LANGUAGE_META } from '../../types/ide'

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
  const cloudSyncState = useIdeStore((s) => s.cloudSyncState)
  const cloudSyncMessage = useIdeStore((s) => s.cloudSyncMessage)
  const runnerOpen = useIdeStore((s) => s.runnerOpen)
  const aiOpen = useIdeStore((s) => s.aiOpen)
  const setRunnerOpen = useIdeStore((s) => s.setRunnerOpen)
  const setAiOpen = useIdeStore((s) => s.setAiOpen)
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

  return (
    <footer className="flex h-[26px] shrink-0 items-center justify-between px-3 text-[11.5px] text-[var(--muted)] select-none">
      {/* Left: runtime status, language, cursor, storage */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="flex items-center gap-1.5 hover:text-[var(--ink)] cursor-pointer"
          title="配置运行后端与云端同步"
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{
              background:
                config.backend.mode !== 'api-server'
                  ? 'var(--dim)'
                  : !config.backend.apiToken.trim()
                    ? 'var(--warn)'
                    : cloudSyncState === 'error'
                      ? 'var(--bad)'
                      : 'var(--ok)',
            }}
          />
          <span>
            {config.backend.mode !== 'api-server'
              ? '本地预览'
              : !config.backend.apiToken.trim()
                ? '云端后端 · 点此填令牌'
                : cloudSyncState === 'synced'
                  ? '云端已连接'
                  : cloudSyncState === 'error'
                    ? `云端异常 (${cloudSyncMessage})`
                    : '云端后端'}
          </span>
        </button>

        {langLabel && (
          <>
            <span className="font-mono text-[11px]">{langLabel}</span>
            <span className="font-mono text-[11px] num">Ln {cursorLine}</span>
          </>
        )}

        <span className="hidden text-[11px] text-[var(--dim)] sm:inline">
          {saving || cloudSyncState === 'syncing'
            ? '保存中…'
            : cloudSyncState === 'synced'
              ? '云端 & IndexedDB 已同步'
              : 'IndexedDB 已同步'}
        </span>
      </div>

      {/* Right: quiet Winc controls */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setRunnerOpen(!runnerOpen)}
          className="flex items-center gap-1 rounded px-1 py-0.5 hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
        >
          <Terminal className="h-3 w-3" />
          <span className="hidden sm:inline">输出</span>
        </button>

        <button
          type="button"
          onClick={() => setAiOpen(!aiOpen)}
          className="flex items-center gap-1 rounded px-1 py-0.5 hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
        >
          <Sparkles className="h-3 w-3" />
          <span className="hidden sm:inline">AI</span>
        </button>

        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="flex items-center gap-1 rounded px-1 py-0.5 hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
          title="全局命令面板 (⌘K)"
        >
          <Command className="h-3 w-3" />
          <span className="font-mono text-[10.5px]">⌘K</span>
        </button>

        <button
          type="button"
          onClick={cycleTheme}
          aria-label="切换浅深色主题"
          title={`主题：${config.themeMode === 'system' ? '跟随系统' : resolvedTheme === 'dark' ? 'Winc 夜航' : 'Winc 晴昼'}`}
          className="flex items-center gap-1 rounded px-1 py-0.5 hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
        >
          {config.themeMode === 'system' ? (
            <Monitor className="h-3 w-3" />
          ) : resolvedTheme === 'dark' ? (
            <Moon className="h-3 w-3" />
          ) : (
            <Sun className="h-3 w-3" />
          )}
          <span className="hidden md:inline">
            {config.themeMode === 'system' ? '系统' : resolvedTheme === 'dark' ? '夜航' : '晴昼'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          aria-label="打开设置"
          className="flex items-center gap-1 rounded px-1 py-0.5 hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
        >
          <Settings className="h-3 w-3" />
          <span>设置</span>
        </button>
      </div>
    </footer>
  )
})
