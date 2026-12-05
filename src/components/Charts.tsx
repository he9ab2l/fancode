export function WeekBars({
  data,
  height = 124,
  width = 320,
  goal,
  unitSuffix = 'm',
  label = '最近七天学习时长',
}: {
  data: { day: string; minutes: number }[]
  height?: number
  width?: number
  goal?: number
  unitSuffix?: string
  label?: string
}) {
  const max = Math.max(...data.map((d) => d.minutes), goal ?? 0, 1) * 1.14
  const top = 12
  const plot = height - 32
  const unit = plot / max
  const bar = Math.min(36, Math.round((width / Math.max(data.length, 1)) * 0.46))

  return (
    <svg className="chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      {[0, 50, 100].map((g) => {
        const y = top + plot - (plot * g) / 100
        return <line key={g} x1="0" x2={width} y1={y} y2={y} className="chart-grid" />
      })}

      {goal !== undefined && goal > 0 && (
        <line
          x1="0"
          x2={width}
          y1={top + plot - goal * unit}
          y2={top + plot - goal * unit}
          className="chart-goal"
        />
      )}

      {data.map((d, i) => {
        const step = width / data.length
        const x = step * i + step / 2 - bar / 2
        const h = Math.max(3, d.minutes * unit)
        const y = top + plot - h
        const isLast = i === data.length - 1
        return (
          <g key={d.day}>
            <rect
              x={x}
              y={y}
              width={bar}
              height={h}
              rx="4"
              className={isLast ? 'chart-bar is-active' : 'chart-bar'}
            />
            {isLast && (
              <text x={x + bar / 2} y={y - 6} className="chart-value" textAnchor="middle">
                {d.minutes}
                {unitSuffix}
              </text>
            )}
            <text x={x + bar / 2} y={height - 10} className="chart-axis" textAnchor="middle">
              {d.day}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export function TagBars({ rows }: { rows: { name: string; done: number; total: number }[] }) {
  return (
    <div className="tagbars">
      {rows.map((r) => {
        const pct = r.total > 0 ? Math.round((r.done / r.total) * 100) : 0
        return (
          <div className="tagbar" key={r.name}>
            <span className="tagbar-name">{r.name}</span>
            <span className="tagbar-track" aria-hidden="true">
              <i style={{ width: `${pct}%` }} />
            </span>
            <b className="num">
              {r.done}
              <em>/{r.total}</em>
            </b>
          </div>
        )
      })}
    </div>
  )
}

const HEATMAP_WEEKS = 52
const WEEK_LABELS = ['一', '二', '三', '四', '五', '六', '日']

type HeatCell = {
  date: Date
  minutes: number
  solved: number
  level: 0 | 1 | 2 | 3 | 4
  future: boolean
}

function hash(n: number): number {
  const x = Math.sin(n * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

function buildHeatmap(): HeatCell[][] {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const mondayOffset = (today.getDay() + 6) % 7
  const thisMonday = new Date(today)
  thisMonday.setDate(today.getDate() - mondayOffset)
  const start = new Date(thisMonday)
  start.setDate(thisMonday.getDate() - (HEATMAP_WEEKS - 1) * 7)

  return Array.from({ length: HEATMAP_WEEKS }, (_, col) =>
    Array.from({ length: 7 }, (_, row) => {
      const date = new Date(start)
      date.setDate(start.getDate() + col * 7 + row)
      const seed = date.getFullYear() * 372 + date.getMonth() * 31 + date.getDate()
      const r = hash(seed)
      const minutes = r < 0.55 ? 0 : Math.round(10 + hash(seed + 1) * 98)
      const solved = minutes === 0 ? 0 : Math.round(hash(seed + 2) * 4)
      const level: HeatCell['level'] =
        minutes === 0 ? 0 : minutes < 30 ? 1 : minutes < 60 ? 2 : minutes < 95 ? 3 : 4
      return { date, minutes, solved, level, future: date > today }
    }),
  )
}

function monthLabels(weeks: HeatCell[][]) {
  const labels: { label: string; col: number }[] = []
  weeks.forEach((week, col) => {
    const firstOfMonth = week.find((c) => c.date.getDate() === 1)
    if (firstOfMonth) labels.push({ label: `${firstOfMonth.date.getMonth() + 1}月`, col })
  })
  if (labels.length === 0 || labels[0].col > 1) {
    const first = weeks[0][0].date
    labels.unshift({ label: `${first.getMonth() + 1}月`, col: 0 })
  }
  return labels
}

export function ActivityHeatmap() {
  const weeks = buildHeatmap()
  const labels = monthLabels(weeks)
  const totalMinutes = weeks.flat().reduce((sum, c) => sum + (c.future ? 0 : c.minutes), 0)
  const activeDays = weeks.flat().filter((c) => !c.future && c.minutes > 0).length

  return (
    <div className="heatmap-wrap">
      <div className="heatmap-scroll">
        <div className="heatmap-inner">
          <div className="heatmap-months" aria-hidden="true">
            {labels.map((l) => (
              <span key={`${l.label}-${l.col}`} style={{ left: `${(l.col / HEATMAP_WEEKS) * 100}%` }}>
                {l.label}
              </span>
            ))}
          </div>
          <div className="heatmap" role="img" aria-label={`近一年 ${activeDays} 天有学习记录，累计 ${totalMinutes} 分钟`}>
            {weeks.map((week, c) => (
              <div className="heatmap-col" key={c}>
                {week.map((cell, r) => (
                  <span
                    key={r}
                    className={`heatmap-cell lv-${cell.level}${cell.future ? ' is-future' : ''}`}
                    title={
                      cell.future
                        ? ''
                        : `${cell.date.getMonth() + 1}月${cell.date.getDate()}日 周${WEEK_LABELS[r]} · ${cell.minutes} 分钟 · ${cell.solved} 题`
                    }
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="heatmap-foot">
        <span className="faint num">
          近一年 {activeDays} 天有记录 · {Math.round(totalMinutes / 60)} 小时
        </span>
        <div className="heatmap-legend" aria-hidden="true">
          <span>少</span>
          <i className="heatmap-cell lv-0" />
          <i className="heatmap-cell lv-1" />
          <i className="heatmap-cell lv-2" />
          <i className="heatmap-cell lv-3" />
          <i className="heatmap-cell lv-4" />
          <span>多</span>
        </div>
      </div>
    </div>
  )
}
