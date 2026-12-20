import { Link } from 'react-router-dom'
import Brand from '../components/common/Brand'

export default function NotFoundPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center px-6 text-center">
      <Brand />
      <p className="mt-10 text-6xl font-bold text-accent">404</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-3 text-text-secondary">Check the address or return to your workspace.</p>
      <Link to="/" className="mt-7 font-semibold text-accent hover:underline">Back to DataClean</Link>
    </main>
  )
}
