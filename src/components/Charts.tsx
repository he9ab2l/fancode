export function WeekBars({
  data,
  height = 124,
  width = 320,
  goal,
}: {
  data: { day: string; minutes: number }[]
  height?: number
  width?: number
  goal?: number
}) {
  const max = Math.max(...data.map((d) => d.minutes), goal ?? 0) * 1.12
  const top = 10
  const plot = height - 30
  const unit = plot / max
  const bar = Math.min(36, Math.round((width / data.length) * 0.46))

  return (
    <svg className="chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="最近七天学习时长">
      {[0, 50, 100].map((g) => {
        const y = top + plot - (plot * g) / 100
        return <line key={g} x1="0" x2={width} y1={y} y2={y} className="chart-grid" />
      })}

      {goal && (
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
                {d.minutes}m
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
        const pct = Math.round((r.done / r.total) * 100)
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
