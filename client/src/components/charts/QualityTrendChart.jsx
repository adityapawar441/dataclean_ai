import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { score } from '../../utils/dashboard'
import { useTheme } from '../../context/ThemeContext'

const date = (day, year = false) => new Date(day).toLocaleDateString('en-US', {
  month: 'short', day: 'numeric', year: year ? 'numeric' : undefined, timeZone: 'UTC',
})

function TrendTooltip({ active, payload }) {
  const point = payload?.[0]?.payload
  if (!active || !point) return null
  return (
    <div className="panel p-3 text-sm shadow-lg">
      <p className="font-semibold">{date(point.date, true)}</p>
      <p>Average quality: {score(point.score)}</p>
      <p className="text-text-secondary">Datasets: {point.count}</p>
    </div>
  )
}

export default function QualityTrendChart({ data }) {
  const { theme } = useTheme()
  const blue = theme === 'dark' ? '#60a5fa' : '#2563eb'
  const tick = { fontSize: 12, fill: 'var(--color-text-secondary)' }
  const first = data[0]
  const last = data.at(-1)
  const points = data.map(point => ({ ...point, time: Date.parse(point.date) }))
  if (points.length === 1) return (
    <figure className="mt-5 flex min-h-56 flex-1 flex-col items-center justify-center rounded-xl bg-background p-5 text-center">
      <figcaption className="text-sm font-medium text-text-secondary">{date(first.date, true)} UTC</figcaption>
      <strong className="my-3 text-4xl font-semibold tracking-tight text-accent">{score(first.score)}</strong>
      <meter className="w-full max-w-64" min="0" max="100" value={first.score} aria-label="Daily average quality" />
      <p className="mt-3 text-sm font-medium">{first.count} scored {first.count === 1 ? 'dataset' : 'datasets'}</p>
      <p className="muted mt-1 text-xs">A trend appears once this range includes another scored day.</p>
    </figure>
  )
  const multipleYears = first.date.slice(0, 4) !== last.date.slice(0, 4)
  return (
    <figure className="mt-5 flex min-h-64 flex-1 flex-col">
      <figcaption className="sr-only">
        Daily average quality across {data.length} analysis dates. First score {score(first.score)} on {date(first.date, true)}.
        Latest score {score(last.score)} on {date(last.date, true)}. Dates use UTC.
      </figcaption>
      <div className="relative min-h-64 flex-1">
        <div className="absolute inset-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={points} margin={{ left: 0, right: 12, top: 10, bottom: 0 }}>
              <defs>
                <linearGradient id="score-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={blue} stopOpacity={0.22} />
                  <stop offset="100%" stopColor={blue} stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--color-border)" strokeDasharray="4 4" vertical={false} />
              <XAxis dataKey="time" type="number" domain={['dataMin', 'dataMax']}
                ticks={points.map(point => point.time)} tickFormatter={day => date(day, multipleYears)} tick={tick} tickMargin={9}
                minTickGap={18} axisLine={false} tickLine={false} padding={{ left: 10, right: 10 }} />
              <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} unit="%" width={45}
                tick={tick} tickMargin={6} axisLine={false} tickLine={false} />
              <Tooltip content={<TrendTooltip />} cursor={{ stroke: blue, strokeDasharray: '4 4' }} />
              <Area type="linear" dataKey="score" name="Quality score" stroke={blue} strokeWidth={2.5}
                dot={data.length < 20 ? { r: 4, fill: blue, stroke: 'var(--color-surface)', strokeWidth: 2 } : false}
                activeDot={{ r: 5 }} fill="url(#score-fill)" animationDuration={450}
                isAnimationActive={!window.matchMedia('(prefers-reduced-motion: reduce)').matches} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </figure>
  )
}
