export default function LoadingSkeleton() {
  return (
    <div role="status" className="grid min-h-svh place-items-center p-6">
      <span className="sr-only">Checking session…</span>
      <div className="panel w-full max-w-md space-y-5 p-8 motion-safe:animate-pulse">
        <div className="h-6 w-1/2 rounded bg-border" />
        <div className="h-4 rounded bg-border" />
        <div className="h-4 w-3/4 rounded bg-border" />
      </div>
    </div>
  )
}
