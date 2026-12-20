import { bands, score } from '../../utils/dashboard'

export default function QualityBadge({ value }) {
  if (value == null) return <span className="text-sm text-text-secondary">N/A</span>
  const band = bands.find(item => value >= item.min)
  return (
    <span className={`inline-flex rounded-md px-2 py-1 text-xs font-semibold ${band.badge}`} title={band.label}>
      {score(value)}
    </span>
  )
}
