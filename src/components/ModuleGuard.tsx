import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { SlidersHorizontal } from 'lucide-react'
import { isModuleEnabled } from '../core/config'
import { getModuleDef, type ModuleId } from '../core/modules'
import { useConfigStore } from '../stores/useConfigStore'
import AppShell from './AppShell'
import { Button } from './ui'

export default function ModuleGuard({
  moduleId,
  children,
}: {
  moduleId: ModuleId
  children: ReactNode
}) {
  const enabled = useConfigStore((s) => isModuleEnabled(s.config, moduleId))
  if (enabled) {
    return <>{children}</>
  }

  const def = getModuleDef(moduleId)
  return (
    <AppShell>
      <div className="mx-auto flex max-w-md flex-col items-center py-20 text-center">
        <div className="mb-3.5 flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--surface-2)] text-[var(--muted)]">
          <SlidersHorizontal className="h-4 w-4" />
        </div>
        <h1 className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--ink)]">
          「{def?.label ?? moduleId}」模块已停用
        </h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--muted)]">
          该模块已在设置中关闭。随时可以前往「设置 → 功能模块」重新开启。
        </p>
        <div className="mt-5 flex items-center justify-center gap-2">
          <Button variant="primary" size="sm" asChild>
            <Link to="/settings">前往设置开启</Link>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/workspace">返回编码台</Link>
          </Button>
        </div>
      </div>
    </AppShell>
  )
}
