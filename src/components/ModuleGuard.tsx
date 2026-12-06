import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { SlidersHorizontal } from 'lucide-react'
import { isModuleEnabled } from '../core/config'
import { getModuleDef, type ModuleId } from '../core/modules'
import { useConfigStore } from '../stores/useConfigStore'
import { Button } from './ui'
import AppShell from './AppShell'

export default function ModuleGuard({
  moduleId,
  children,
}: {
  moduleId: ModuleId
  children: ReactNode
}) {
  const config = useConfigStore((s) => s.config)
  if (isModuleEnabled(config, moduleId)) {
    return <>{children}</>
  }

  const def = getModuleDef(moduleId)
  return (
    <AppShell>
      <div className="mx-auto mt-16 max-w-md rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-6 text-center">
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface-2)] text-[var(--muted)]">
          <SlidersHorizontal className="h-4 w-4" />
        </div>
        <h2 className="text-[15px] font-semibold text-[var(--ink)]">
          「{def?.label ?? moduleId}」模块已停用
        </h2>
        <p className="mt-1.5 text-[13px] text-[var(--muted)]">
          你已在设置中关闭该功能模块。可随时前往「设置 → 功能模块」重新启用。
        </p>
        <div className="mt-4 flex justify-center gap-2">
          <Button variant="primary" size="sm" asChild>
            <Link to="/settings">前往设置开启</Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to="/workspace">返回编码台</Link>
          </Button>
        </div>
      </div>
    </AppShell>
  )
}
