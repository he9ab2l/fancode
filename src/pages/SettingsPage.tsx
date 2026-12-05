import { useRef, useState } from 'react'
import AppShell from '../components/AppShell'
import PageHeader from '../components/PageHeader'
import { Button, Modal, SegmentedControl, Select, Switch } from '../components/ui'
import { useStore } from '../lib/store'
import type { ThemeMode } from '../lib/theme'
import './settings.css'

const shortcuts = [
  { keys: '⌘ / Ctrl + K', desc: '全局搜索与命令面板' },
  { keys: '⌘ / Ctrl + J', desc: '快速新建笔记、任务、文件或画板' },
  { keys: '⌘ / Ctrl + B', desc: '显示 / 隐藏工作区左侧边栏' },
  { keys: '⌘ / Ctrl + S', desc: '保存当前代码历史版本快照' },
  { keys: 'Ctrl + Space', desc: '触发 C++ 代码自动补全提示' },
  { keys: 'Delete', desc: '删除画板中选中的图形或连线' },
  { keys: '方向键', desc: '微调画板当前选中节点坐标' },
]

export default function SettingsPage() {
  const { prefs, updatePrefs, exportAllJson, importAllJson, resetDemo } = useStore()
  const [status, setStatus] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const handleExport = () => {
    const blob = new Blob([exportAllJson()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `fancode-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setStatus('已下载完整 JSON 数据备份')
  }

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const ok = importAllJson(await file.text())
      setStatus(ok ? '已从备份恢复工作区数据' : '文件格式不匹配，无法恢复')
    } catch {
      setStatus('读取备份文件失败')
    }
    event.target.value = ''
  }

  return (
    <AppShell>
      <PageHeader
        title="设置"
        description="外观、编辑器行为、学习目标与本地数据"
        actions={
          <Button variant="glass" onClick={handleExport}>
            导出数据
          </Button>
        }
      />

      <div className="settings">
        <section className="settings-group" aria-labelledby="settings-appearance">
          <div className="settings-group-head">
            <h2 id="settings-appearance">外观</h2>
            <p>界面配色、深色模式与代码字号。</p>
          </div>
          <div className="settings-rows">
            <div className="settings-row">
              <span>外观模式</span>
              <SegmentedControl
                aria-label="外观模式"
                size="sm"
                items={[
                  { value: 'system', label: '跟随系统' },
                  { value: 'light', label: '浅色' },
                  { value: 'dark', label: '深色' },
                ]}
                value={prefs.themeMode}
                onValueChange={(value) => updatePrefs({ themeMode: value as ThemeMode })}
              />
            </div>
            <div className="settings-row">
              <span>代码字号</span>
              <SegmentedControl
                aria-label="代码字号"
                size="sm"
                items={[
                  { value: '12', label: '12px' },
                  { value: '13', label: '13px' },
                  { value: '14', label: '14px' },
                ]}
                value={String(prefs.editorFontSize)}
                onValueChange={(value) => updatePrefs({ editorFontSize: Number(value) as 12 | 13 | 14 })}
              />
            </div>
          </div>
        </section>

        <section className="settings-group" aria-labelledby="settings-editor">
          <div className="settings-group-head">
            <h2 id="settings-editor">编辑器与目标</h2>
            <p>保存习惯与每日、每周的练习目标。</p>
          </div>
          <div className="settings-rows">
            <div className="settings-row">
              <span>自动保存本地改动</span>
              <Switch
                aria-label="自动保存本地改动"
                checked={prefs.autoSave}
                onCheckedChange={(autoSave) => updatePrefs({ autoSave })}
              />
            </div>
            <div className="settings-row">
              <span>每日学习目标</span>
              <Select
                aria-label="每日学习目标"
                size="sm"
                value={String(prefs.dailyGoalMinutes)}
                onValueChange={(value) => updatePrefs({ dailyGoalMinutes: Number(value) })}
                items={[60, 90, 120, 150, 180].map((n) => ({ value: String(n), label: `${n} 分钟` }))}
              />
            </div>
            <div className="settings-row">
              <span>每周学习目标</span>
              <Select
                aria-label="每周学习目标"
                size="sm"
                value={String(prefs.weeklyGoalMinutes)}
                onValueChange={(value) => updatePrefs({ weeklyGoalMinutes: Number(value) })}
                items={[300, 600, 900, 1200].map((n) => ({ value: String(n), label: `${n} 分钟` }))}
              />
            </div>
            <div className="settings-row">
              <span>每日练习题数</span>
              <Select
                aria-label="每日练习题数"
                size="sm"
                value={String(prefs.dailyProblemGoal)}
                onValueChange={(value) => updatePrefs({ dailyProblemGoal: Number(value) })}
                items={[1, 2, 3, 5].map((n) => ({ value: String(n), label: `${n} 题 / 天` }))}
              />
            </div>
          </div>
        </section>

        <section className="settings-group" aria-labelledby="settings-data">
          <div className="settings-group-head">
            <h2 id="settings-data">数据</h2>
            <p>工作区、笔记、画板与偏好都保存在本地浏览器，可导出归档或从备份恢复。</p>
          </div>
          <div className="settings-rows">
            <div className="settings-row">
              <span>完整 JSON 备份</span>
              <div className="settings-actions">
                <Button size="sm" onClick={handleExport}>
                  导出
                </Button>
                <Button size="sm" onClick={() => fileRef.current?.click()}>
                  从备份恢复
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
            </div>
            <div className="settings-row">
              <span>恢复初始示例数据</span>
              <Button size="sm" destructive onClick={() => setConfirmReset(true)}>
                恢复示例
              </Button>
            </div>
            {status && <p className="settings-status">{status}</p>}
          </div>
        </section>

        <section className="settings-group" aria-labelledby="settings-keys">
          <div className="settings-group-head">
            <h2 id="settings-keys">快捷键</h2>
            <p>全局可用的键盘操作。</p>
          </div>
          <ul className="settings-keys">
            {shortcuts.map((item) => (
              <li key={item.keys}>
                <span>{item.desc}</span>
                <kbd>{item.keys}</kbd>
              </li>
            ))}
          </ul>
        </section>

        <section className="settings-group" aria-labelledby="settings-about">
          <div className="settings-group-head">
            <h2 id="settings-about">关于</h2>
            <p>fancode 是一个本地优先的个人算法工作台，不依赖后端服务。</p>
          </div>
          <div className="settings-rows">
            <div className="settings-row">
              <span>版本</span>
              <span className="settings-muted">1.0.0 · 本地原型</span>
            </div>
          </div>
        </section>
      </div>

      <Modal
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="恢复初始示例"
        closeButton
        footer={
          <>
            <Button variant="glass" onClick={() => setConfirmReset(false)}>
              取消
            </Button>
            <Button
              variant="filled"
              destructive
              onClick={() => {
                resetDemo()
                setConfirmReset(false)
                setStatus('已恢复初始示例数据')
              }}
            >
              恢复
            </Button>
          </>
        }
      >
        <p>当前全部工作区、笔记与偏好会被示例数据替换，且不可撤销。建议先导出备份。</p>
      </Modal>
    </AppShell>
  )
}
