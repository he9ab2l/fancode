import { useId } from 'react'

/* ---------------------------------------------------------------- bar chart */
export function WeekBars({
  data,
  height = 132,
  goal,
}: {
  data: { day: string; minutes: number }[]
  height?: number
  goal?: number
}) {
  const max = Math.max(...data.map((d) => d.minutes), goal ?? 0) * 1.12
  const top = 10
  const plot = height - 34
  const unit = plot / max
  const gridLines = [0, 25, 50, 75, 100]

  return (
    <svg className="chart" viewBox={`0 0 320 ${height}`} role="img" aria-label="最近七天学习时长">
      {gridLines.map((g) => {
        const y = top + plot - (plot * g) / 100
        return (
          <g key={g}>
            <line x1="0" x2="320" y1={y} y2={y} className="chart-grid" />
            {g % 50 === 0 && (
              <text x="0" y={y - 5} className="chart-axis">
                {Math.round((max * g) / 100 / 60) === 0 ? '' : `${((max * g) / 100 / 60).toFixed(1)}h`}
              </text>
            )}
          </g>
        )
      })}

      {goal && (
        <g>
          <line
            x1="0"
            x2="320"
            y1={top + plot - goal * unit}
            y2={top + plot - goal * unit}
            className="chart-goal"
          />
          <text x="318" y={top + plot - goal * unit - 5} className="chart-axis" textAnchor="end">
            目标 {Math.round(goal / 60)}h
          </text>
        </g>
      )}

      {data.map((d, i) => {
        const w = 22
        const step = 320 / data.length
        const x = step * i + step / 2 - w / 2
        const h = Math.max(3, d.minutes * unit)
        const y = top + plot - h
        const isLast = i === data.length - 1
        return (
          <g key={d.day}>
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              rx="5"
              className={isLast ? 'chart-bar is-active' : 'chart-bar'}
            />
            {isLast && (
              <text x={x + w / 2} y={y - 7} className="chart-value" textAnchor="middle">
                {d.minutes}m
              </text>
            )}
            <text x={x + w / 2} y={height - 16} className="chart-axis" textAnchor="middle">
              {d.day}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/* ----------------------------------------------------------------- heatmap */
export function ActivityHeatmap() {
  const weeks = 15
  const seed = (r: number, c: number) => {
    const v = Math.sin(r * 12.9898 + c * 78.233) * 43758.5453
    return Math.abs(v - Math.floor(v))
  }
  const levels = (r: number, c: number) => {
    const s = seed(r, c)
    if ((r === 6 && c > 9) || (r === 5 && c > 10) || (r === 4 && c > 11)) return s > 0.55 ? 2 : 1
    if (r > 4) return s > 0.72 ? 3 : s > 0.4 ? 2 : s > 0.15 ? 1 : 0
    return s > 0.65 ? 2 : s > 0.35 ? 1 : 0
  }
  return (
    <div className="heat" role="img" aria-label="最近十五周的学习活跃日历">
      <div className="heat-months" aria-hidden="true">
        <span>9月</span>
        <span>10月</span>
        <span>11月</span>
        <span>12月</span>
      </div>
      <div className="heat-grid">
        {Array.from({ length: weeks }).map((_, c) => (
          <div className="heat-col" key={c}>
            {Array.from({ length: 7 }).map((__, r) => (
              <i key={r} data-level={levels(r, c)} />
            ))}
          </div>
        ))}
      </div>
      <div className="heat-legend" aria-hidden="true">
        <span>少</span>
        {[0, 1, 2, 3].map((l) => (
          <i key={l} data-level={l} />
        ))}
        <span>多</span>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------- goal ring */
export function GoalRing({ value, total }: { value: number; total: number }) {
  const pct = Math.min(1, value / total)
  const r = 52
  const c = 2 * Math.PI * r
  return (
    <div className="ring-wrap">
      <svg viewBox="0 0 128 128" className="ring" role="img" aria-label={`今日专注 ${value} 分钟，目标 ${total} 分钟`}>
        <circle cx="64" cy="64" r={r} className="ring-track" />
        <circle
          cx="64"
          cy="64"
          r={r}
          className="ring-fill"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
        />
      </svg>
      <div className="ring-txt">
        <b className="num">{value}</b>
        <span>/ {total} 分钟</span>
        <em>{Math.round(pct * 100)}%</em>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------- sparkline */
export function Spark({ data, tone = 'accent' }: { data: number[]; tone?: 'accent' | 'ok' }) {
  const id = useId().replace(/:/g, '')
  const w = 96
  const h = 26
  const max = Math.max(...data)
  const min = Math.min(...data)
  const pts = data.map((d, i) => {
    const x = (i / (data.length - 1)) * w
    const y = h - 3 - ((d - min) / Math.max(1, max - min)) * (h - 6)
    return [x, y] as const
  })
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const area = `${line} L${w},${h} L0,${h} Z`
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <defs>
        <linearGradient id={`sp-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={tone === 'ok' ? 'var(--ok)' : 'var(--accent)'} stopOpacity="0.22" />
          <stop offset="100%" stopColor={tone === 'ok' ? 'var(--ok)' : 'var(--accent)'} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#sp-${id})`} />
      <path
        d={line}
        fill="none"
        stroke={tone === 'ok' ? 'var(--ok)' : 'var(--accent)'}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="1.9" className="spark-dot" />
    </svg>
  )
}

/* ---------------------------------------------------------------- bars list */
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
