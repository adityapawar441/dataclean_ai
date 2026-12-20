import { Activity, ChartNoAxesCombined, ScanSearch, WandSparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ThemeToggle } from '../../context/ThemeContext'
import Brand from '../common/Brand'
import DatasetIllustration from './DatasetIllustration'

const features = [
  [ScanSearch, 'Detect data quality issues'],
  [WandSparkles, 'Clean datasets intelligently'],
  [ChartNoAxesCombined, 'Generate detailed reports'],
]

function ProductPanel() {
  return (
    <aside className="hidden bg-secondary px-[5vw] py-[clamp(1.5rem,4.4vh,2.5rem)] text-white lg:flex">
      <div className="mx-auto flex w-full max-w-[540px] flex-col">
        <div><Brand /></div>
        <div className="my-auto py-6">
          <h2 className="text-[clamp(2.25rem,3.35vw,3.1rem)] leading-[1.13] font-bold tracking-[-0.045em]">
            Turn messy data<br />into <span className="text-blue-400">trusted insights.</span>
          </h2>
          <p className="mt-5 max-w-[460px] text-base leading-relaxed text-slate-300">
            Analyze, clean, and validate your CSV datasets in one place, so you can work with confidence.
          </p>
          <div className="my-[clamp(1.25rem,calc(9vh-2.8rem),3rem)]">
            <DatasetIllustration />
          </div>
          <ul className="space-y-3.5">
            {features.map(([Icon, label]) => (
              <li key={label} className="flex items-center gap-3.5 text-[15px] font-medium text-slate-100">
                <span className="grid size-9 place-items-center rounded-[10px] border border-blue-400/15 bg-blue-500/10">
                  <Icon size={19} strokeWidth={1.8} className="text-blue-400" aria-hidden="true" />
                </span>
                {label}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </aside>
  )
}

export default function AuthLayout({ children }) {
  return (
    <main className="grid min-h-svh bg-surface lg:grid-cols-2">
      <ProductPanel />
      <section className="relative flex flex-col px-5 py-6 sm:px-12">
        <div className="flex items-center justify-between gap-3 lg:justify-end">
          <span className="lg:hidden"><Brand /></span>
          <div className="flex items-center gap-2 sm:gap-4">
            <ThemeToggle />
            <Link to="/status" className="inline-flex items-center gap-2 rounded text-sm font-medium text-text-secondary hover:text-accent">
              <Activity aria-hidden="true" size={17} />
              <span className="max-[360px]:sr-only">System status</span>
            </Link>
          </div>
        </div>
        <div className="mx-auto my-auto w-full max-w-[420px] py-8 lg:py-2">
          {children}
        </div>
      </section>
    </main>
  )
}
