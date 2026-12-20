import toast from 'react-hot-toast'
import { Link, useNavigate } from 'react-router-dom'
import FormField from '../components/common/FormField'
import SubmitButton from '../components/common/SubmitButton'
import AuthLayout from '../components/layout/AuthLayout'
import useAccountForm from '../hooks/useAccountForm'
import useAuth from '../hooks/useAuth'

export default function AuthPage({ registering = false }) {
  const { register, login } = useAuth()
  const navigate = useNavigate()
  const initial = registering
    ? { name: '', email: '', password: '', confirmPassword: '' }
    : { email: '', password: '' }

  const { field, busy, error, onSubmit } = useAccountForm(initial, async ({ name, email, password }) => {
    if (registering) await register({ name, email, password })
    else await login({ email, password })
    toast.success(registering ? 'Account created' : 'Signed in')
    navigate('/dashboard', { replace: true })
  })

  return (
    <AuthLayout>
      <h1 className="text-[clamp(1.75rem,8.2vw,2rem)] leading-tight font-bold tracking-[-0.04em] sm:text-4xl">
        {registering ? 'Create your account' : 'Welcome back'}
      </h1>
      <p className="mt-2.5 leading-relaxed text-text-secondary">
        {registering ? 'Set up your DataClean workspace.' : 'Sign in to your DataClean account.'}
      </p>
      <form noValidate onSubmit={onSubmit} className={registering ? 'mt-6 space-y-4' : 'mt-9 space-y-6'}>
        {registering && (
          <FormField label="Full name" autoComplete="name" placeholder="Enter your full name" {...field('name')} />
        )}
        <FormField label="Email address" type="email" autoComplete="email" placeholder="you@example.com" {...field('email')} />
        <FormField label="Password" type="password" strength={registering}
          autoComplete={registering ? 'new-password' : 'current-password'}
          placeholder={registering ? 'Create a password' : 'Enter your password'} {...field('password')} />
        {registering && (
          <FormField label="Confirm password" type="password" autoComplete="new-password"
            placeholder="Repeat password" {...field('confirmPassword')} />
        )}
        <div className="pt-1">
          <SubmitButton busy={busy} error={error}>{registering ? 'Create account' : 'Sign in'}</SubmitButton>
        </div>
      </form>
      <p className="mt-7 text-center text-sm muted">
        {registering ? 'Already have an account?' : 'Don’t have an account?'}{' '}
        <Link to={registering ? '/login' : '/register'} className="font-semibold text-accent hover:underline">
          {registering ? 'Sign in' : 'Create an account'}
        </Link>
      </p>
    </AuthLayout>
  )
}
