import { memo, useMemo } from 'react'
import { useStoreShallow } from '../../lib/store'
import { Select } from '../ui'

interface WorkspaceProblemSelectProps {
  activeProblemId: string
  onSelectProblem: (id: string) => void
}

const WorkspaceProblemSelect = memo(function WorkspaceProblemSelect({
  activeProblemId,
  onSelectProblem,
}: WorkspaceProblemSelectProps) {
  const problemMeta = useStoreShallow((s) => s.problems.flatMap((p) => [p.id, p.title]))

  const items = useMemo(() => {
    const list: Array<{ value: string; label: string }> = []
    for (let i = 0; i < problemMeta.length; i += 2) {
      const id = problemMeta[i]
      const title = problemMeta[i + 1]
      list.push({ value: id, label: `#${id} ${title}` })
    }
    return list
  }, [problemMeta])

  return (
    <Select
      aria-label="切换当前题目"
      size="xs"
      value={activeProblemId}
      onValueChange={onSelectProblem}
      items={items}
      className="max-w-[168px] border-transparent bg-transparent hover:bg-[var(--surface)] sm:max-w-[232px]"
    />
  )
})

export default WorkspaceProblemSelect
