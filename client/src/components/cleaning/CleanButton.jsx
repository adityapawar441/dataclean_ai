import { Link } from 'react-router-dom'
import { BrushCleaning } from 'lucide-react'

export default function CleanButton({ item, compact = false }) {
  return <Link to={'/cleaning/' + item._id} className={compact ? 'icon-button' : 'action'}
    aria-label={'Clean ' + item.originalName} title="Clean Dataset">
    <BrushCleaning size={17} />{!compact && 'Clean Dataset'}
  </Link>
}
