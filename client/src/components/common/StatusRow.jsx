import StatusBadge from './StatusBadge'

export default function StatusRow({ icon: Icon, label, value, tone }) {
  return (
    <div className="flex items-center justify-between gap-2 py-4 sm:py-5">
      <dt className="flex items-center gap-3 text-sm font-medium sm:gap-4 sm:text-base">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-active text-accent sm:size-10">
          <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
        </span>
        {label}
      </dt>
      <dd>
        <StatusBadge tone={tone}>{value}</StatusBadge>
      </dd>
    </div>
  )
}
