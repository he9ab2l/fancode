import { Button, Modal, SegmentedControl, Switch } from 'glisse'
import { useStore } from '../lib/store'
import type { ThemeMode } from '../lib/theme'

export default function PreferencesModal({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { prefs, updatePrefs, resetDemo } = useStore()

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="偏好设置"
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
        <div className="prefs-row">
          <span>外观</span>
          <SegmentedControl
            aria-label="外观模式"
            items={[
              { value: 'system', label: '跟随系统' },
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

        <label className="prefs-switch">
          <span>自动保存本地改动</span>
          <Switch
            aria-label="自动保存本地改动"
            checked={prefs.autoSave}
            onCheckedChange={(autoSave) => updatePrefs({ autoSave })}
          />
        </label>
      </div>
    </Modal>
  )
}
