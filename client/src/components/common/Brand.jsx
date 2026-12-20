import { Link } from 'react-router-dom'
import mark from '../../assets/brand.svg'

export default function Brand({ to = '/', compact = false }) {
  return (
    <Link aria-label="DataClean" to={to} className="inline-flex items-center gap-2 rounded-lg text-[21px] font-bold tracking-[-0.045em] sm:gap-2.5 sm:text-2xl">
      <img src={mark} width="42" height="42" className="size-9 sm:size-[42px]" alt="" />
      {!compact && 'DataClean'}
    </Link>
  )
}
