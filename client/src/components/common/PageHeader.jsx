export default function PageHeader({ title, children }) {
  return (
    <header>
      <h1 className="text-[26px] leading-tight font-semibold tracking-tight wrap-anywhere sm:text-[28px]">{title}</h1>
      {children && <p className="muted mt-2 max-w-lg text-[15px] leading-6">{children}</p>}
    </header>
  )
}
