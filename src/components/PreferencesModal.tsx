import { useRef, useState } from 'react'
import { Button, Modal, SegmentedControl, Select, Switch } from 'glisse'
import { useStore } from '../lib/store'
import type { ThemeMode } from '../lib/theme'

type PrefTab = 'general' | 'shortcuts' | 'backup'

const shortcuts = [
  { keys: '⌘ / Ctrl + K', desc: '全局搜索与命令面板' },
  { keys: '⌘ / Ctrl + J', desc: '快速新建笔记、任务、文件或画板' },
  { keys: '⌘ / Ctrl + B', desc: '显示 / 隐藏工作区左侧边栏' },
  { keys: '⌘ / Ctrl + S', desc: '保存当前代码历史版本快照' },
  { keys: 'Ctrl + Space', desc: '触发 C++ 代码自动补全提示' },
  { keys: 'Delete', desc: '删除画板中选中的图形或连线' },
  { keys: '方向键', desc: '微调画板当前选中节点坐标' },
]

export default function PreferencesModal({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { prefs, updatePrefs, exportAllJson, importAllJson, resetDemo } = useStore()
  const [tab, setTab] = useState<PrefTab>('general')
  const [statusMsg, setStatusMsg] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const handleExport = () => {
    const json = exportAllJson()
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `fancode-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setStatusMsg('已下载完整 JSON 数据备份')
  }

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      const ok = importAllJson(text)
      setStatusMsg(ok ? '已从备份成功恢复工作区数据' : '文件格式不匹配，无法恢复')
    } catch {
      setStatusMsg('读取备份文件失败')
    }
    e.target.value = ''
  }

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next) setStatusMsg('')
        onOpenChange(next)
      }}
      title="设置与数据管理"
      size="sm"
      footer={
        <>
          <Button
            destructive
            onClick={() => {
              resetDemo()
              onOpenChange(false)
            }}
          >
            恢复初始示例
          </Button>
          <Button variant="filled" onClick={() => onOpenChange(false)}>
            完成
          </Button>
        </>
      }
    >
      <div className="prefs">
        <SegmentedControl
          aria-label="设置分类"
          items={[
            { value: 'general', label: '常规与目标' },
            { value: 'shortcuts', label: '快捷键' },
            { value: 'backup', label: '备份恢复' },
          ]}
          value={tab}
          onValueChange={(v) => setTab(v as PrefTab)}
        />

        {tab === 'general' && (
          <>
            <div className="prefs-row">
              <span>外观模式</span>
              <SegmentedControl
                aria-label="外观模式"
                items={[
                  { value: 'system', label: '系统' },
                  { value: 'light', label: '浅色' },
                  { value: 'dark', label: '深色' },
                ]}
                value={prefs.themeMode}
                onValueChange={(v) => updatePrefs({ themeMode: v as ThemeMode })}
              />
            </div>

            <div className="prefs-row">
              <span>代码字号</span>
              <SegmentedControl
                aria-label="代码字号"
                items={[
                  { value: '12', label: '12px' },
                  { value: '13', label: '13px' },
                  { value: '14', label: '14px' },
                ]}
                value={String(prefs.editorFontSize)}
                onValueChange={(v) => updatePrefs({ editorFontSize: Number(v) as 12 | 13 | 14 })}
              />
            </div>

            <div className="prefs-row">
              <span>每日学习目标</span>
              <Select
                aria-label="每日学习目标"
                size="sm"
                value={String(prefs.dailyGoalMinutes)}
                onValueChange={(v) => updatePrefs({ dailyGoalMinutes: Number(v) })}
                items={[
                  { value: '60', label: '60 分钟' },
                  { value: '90', label: '90 分钟' },
                  { value: '120', label: '120 分钟' },
                  { value: '150', label: '150 分钟' },
                  { value: '180', label: '180 分钟' },
                ]}
              />
            </div>

            <div className="prefs-row">
              <span>每周学习目标</span>
              <Select
                aria-label="每周学习目标"
                size="sm"
                value={String(prefs.weeklyGoalMinutes)}
                onValueChange={(v) => updatePrefs({ weeklyGoalMinutes: Number(v) })}
                items={[
                  { value: '300', label: '300 分钟' },
                  { value: '600', label: '600 分钟' },
                  { value: '900', label: '900 分钟' },
                ]}
              />
            </div>

            <div className="prefs-row">
              <span>每日练习题数</span>
              <Select
                aria-label="每日练习题数"
                size="sm"
                value={String(prefs.dailyProblemGoal)}
                onValueChange={(v) => updatePrefs({ dailyProblemGoal: Number(v) })}
                items={[
                  { value: '1', label: '1 题 / 天' },
                  { value: '2', label: '2 题 / 天' },
                  { value: '3', label: '3 题 / 天' },
                  { value: '5', label: '5 题 / 天' },
                ]}
              />
            </div>

            <label className="prefs-switch">
              <span>自动保存本地改动</span>
              <Switch
                aria-label="自动保存本地改动"
                checked={prefs.autoSave}
                onCheckedChange={(autoSave) => updatePrefs({ autoSave })}
              />
            </label>
          </>
        )}

        {tab === 'shortcuts' && (
          <ul className="shortcut-list">
            {shortcuts.map((s) => (
              <li key={s.keys}>
                <span>{s.desc}</span>
                <kbd>{s.keys}</kbd>
              </li>
            ))}
          </ul>
        )}

        {tab === 'backup' && (
          <div className="backup-box">
            <p className="backup-desc">
              所有题目、代码文件、历史版本、画板、调试断点与笔记均保存在本地浏览器中，可随时导出为 JSON 归档或从历史备份恢复。
            </p>
            <div className="backup-actions">
              <Button size="sm" onClick={handleExport}>
                导出全部数据 (JSON)
              </Button>
              <Button size="sm" onClick={() => fileRef.current?.click()}>
                从备份文件恢复
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                aria-label="选择 JSON 备份文件"
                hidden
                onChange={handleImport}
              />
            </div>
            {statusMsg && <p className="backup-status">{statusMsg}</p>}
          </div>
        )}
      </div>
    </Modal>
  )
}
