import { useState } from 'react'
import { Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { passwordHint, passwordRules } from '../../utils/validation'

function Strength({ value }) {
  const valid = passwordRules(value).every(Boolean)
  const score = !value ? 0 : !valid ? 1 : value.length < 12 ? 2 : /[^a-zA-Z0-9]/.test(value) ? 4 : 3
  const labels = ['', 'Weak', 'Fair', 'Good', 'Strong']
  const colors = ['', 'bg-error', 'bg-warning', 'bg-primary', 'bg-success']
  return (
    <div className="mt-2.5">
      <div className="flex gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={`h-1 flex-1 rounded-full ${i <= score ? colors[score] : 'bg-border'}`} />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between gap-2 text-xs leading-5 muted">
        <span>{passwordHint}</span>
        <span aria-live="polite" className="font-semibold">{labels[score]}</span>
      </div>
    </div>
  )
}

export default function FormField({ label, name, type = 'text', error, strength, ...input }) {
  const [visible, setVisible] = useState(false)
  const isPassword = type === 'password'
  const Icon = isPassword ? LockKeyhole : type === 'email' ? Mail : UserRound
  const VisibilityIcon = visible ? EyeOff : Eye
  return (
    <div>
      <label htmlFor={name} className="mb-2 block text-sm font-semibold text-text-primary">{label}</label>
      <div className="relative flex items-center">
        <Icon aria-hidden="true" size={19} className="pointer-events-none absolute left-4 text-slate-400" />
        <input
          id={name}
          name={name}
          type={isPassword && visible ? 'text' : type}
          required
          aria-invalid={Boolean(error)}
          aria-describedby={error ? name + '-error' : strength ? name + '-strength' : undefined}
          className={`h-[50px] w-full rounded-xl border bg-surface pl-12 text-base text-text-primary shadow-xs
            placeholder:text-slate-400 focus:border-primary focus:ring-3 focus:ring-primary/20 focus:outline-none
            sm:text-[15px] ${isPassword ? 'pr-12' : 'pr-4'} ${error ? 'border-error' : 'border-slate-300 dark:border-slate-500'}`}
          {...input}
        />
        {isPassword && (
          <button type="button" aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
            aria-pressed={visible} onClick={() => setVisible(!visible)}
            className="absolute right-1 grid size-11 place-items-center rounded-lg text-text-secondary hover:text-accent">
            <VisibilityIcon size={19} aria-hidden="true" />
          </button>
        )}
      </div>
      {strength && <div id={name + '-strength'}><Strength value={input.value} /></div>}
      {error && <p role="alert" id={name + '-error'} className="mt-1.5 text-sm text-red-700 dark:text-red-300">{error}</p>}
    </div>
  )
}
