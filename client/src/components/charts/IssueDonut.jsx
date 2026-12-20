import { PieChart, Pie, Tooltip } from 'recharts'
import { number, score, share } from '../../utils/dashboard'

export default function IssueDonut({ entries, total }) {
  return (
    <PieChart width={160} height={160}>
      <Pie data={entries.filter(item => item.value > 0)} dataKey="value" nameKey="name"
        innerRadius={54} outerRadius={76} stroke="var(--color-surface)" strokeWidth={2}
        animationDuration={550} isAnimationActive={!window.matchMedia('(prefers-reduced-motion: reduce)').matches} />
      <Tooltip wrapperStyle={{ zIndex: 5 }} position={{ x: 0, y: 100 }} content={({ active, payload }) => {
        const item = payload?.[0]
        return active && item ? (
          <div className="panel w-40 p-2 text-center text-xs shadow-lg">
            <strong>{item.name}</strong>
            <p>{number(item.value)} ({score(share(item.value, total))})</p>
          </div>
        ) : null
      }} />
    </PieChart>
  )
}
