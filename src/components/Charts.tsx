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

const HEATMAP_COLS = 15
const HEATMAP_ROWS = 7

function cellLevel(col: number, row: number): 0 | 1 | 2 | 3 | 4 {
  const idx = col * HEATMAP_ROWS + row
  const v = (idx * 37 + col * 13 + row * 7) % 19
  if (col === HEATMAP_COLS - 1 && row >= 4) return row === 6 ? 4 : 3
  if (v < 5) return 0
  if (v < 10) return 1
  if (v < 14) return 2
  if (v < 17) return 3
  return 4
}

export function ActivityHeatmap() {
  const weeks = Array.from({ length: HEATMAP_COLS }, (_, col) =>
    Array.from({ length: HEATMAP_ROWS }, (_, row) => cellLevel(col, row)),
  )

  return (
    <div className="heatmap-wrap">
      <div className="heatmap-months" aria-hidden="true">
        <span>9月</span>
        <span>10月</span>
        <span>11月</span>
        <span>12月</span>
      </div>
      <div className="heatmap" role="img" aria-label="近 15 周学习活跃日历">
        {weeks.map((week, c) => (
          <div className="heatmap-col" key={c}>
            {week.map((lv, r) => (
              <span
                key={r}
                className={`heatmap-cell lv-${lv}`}
                title={`第 ${c + 1} 周 · 周${['一', '二', '三', '四', '五', '六', '日'][r]} · 活跃度 ${lv}`}
              />
            ))}
          </div>
        ))}
      </div>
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
  )
}
