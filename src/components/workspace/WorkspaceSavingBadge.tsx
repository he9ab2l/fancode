import { memo } from 'react'
import { useStoreSelector } from '../../lib/store'

const WorkspaceSavingBadge = memo(function WorkspaceSavingBadge() {
  const saving = useStoreSelector((s) => s.saving)
  if (!saving) return null
  return <span className="mr-1 hidden text-[length:var(--text-xs)] text-[var(--faint)] xl:inline">已保存</span>
})

export default WorkspaceSavingBadge
