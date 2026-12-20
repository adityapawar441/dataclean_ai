import { useState } from 'react'
import { ArrowLeft, ChevronRight, LockKeyhole, Pencil } from 'lucide-react'
import Avatar from '../components/common/Avatar'
import PageHeader from '../components/common/PageHeader'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import FormField from '../components/common/FormField'
import SubmitButton from '../components/common/SubmitButton'
import useAccountForm from '../hooks/useAccountForm'
import useAuth from '../hooks/useAuth'

function ProfileForm() {
  const { user } = useAuth()
  const [editing, setEditing] = useState(false)
  return (
    <>
      <div className="mb-7 flex flex-wrap items-center gap-4">
        <Avatar large />
        <div className="min-w-0 flex-1 basis-40 wrap-anywhere">
          <h2 className="text-lg font-semibold">{user.name}</h2>
          <p className="muted text-sm">{user.email}</p>
          {user.createdAt && <p className="mt-1 text-xs text-text-secondary">
            Member since {new Date(user.createdAt).toLocaleDateString(undefined, { dateStyle: 'long' })}
          </p>}
        </div>
      </div>
      {editing ? <EditProfile close={() => setEditing(false)} /> : (
        <button className="quiet" onClick={() => setEditing(true)}><Pencil size={16} />Edit profile</button>
      )}
      <Link to="/change-password" className="mt-7 flex items-center gap-2 border-t border-border pt-6
        text-sm font-semibold hover:text-accent">
        <LockKeyhole size={17} aria-hidden="true" /> Change password
        <ChevronRight size={18} className="ml-auto" aria-hidden="true" />
      </Link>
    </>
  )
}

function EditProfile({ close }) {
  const { user, updateProfile } = useAuth()
  const { field, busy, error, onSubmit } = useAccountForm({ name: user.name, email: user.email }, async (values) => {
    await updateProfile(values)
    close()
    toast.success('Profile updated')
  })

  return (
      <form noValidate onSubmit={onSubmit} className="space-y-5">
        <FormField label="Full name" autoComplete="name" {...field('name')} />
        <FormField label="Email address" type="email" autoComplete="email" {...field('email')} />
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-300">{error}</p>}
        <div className="flex flex-wrap gap-3">
          <button className="action" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
          <button className="quiet" type="button" disabled={busy} onClick={close}>Cancel</button>
        </div>
      </form>
  )
}

function PasswordForm() {
  const { changePassword } = useAuth()
  const navigate = useNavigate()
  const initial = { currentPassword: '', newPassword: '', confirmPassword: '' }
  const { field, busy, error, onSubmit } = useAccountForm(initial, async ({ currentPassword, newPassword }) => {
    await changePassword({ currentPassword, newPassword })
    toast.success('Password changed')
    navigate('/profile', { replace: true })
  })

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-5">
      <FormField label="Current password" type="password" autoComplete="current-password" {...field('currentPassword')} />
      <FormField label="New password" type="password" strength autoComplete="new-password" {...field('newPassword')} />
      <FormField label="Confirm new password" type="password" autoComplete="new-password" {...field('confirmPassword')} />
      <SubmitButton busy={busy} error={error}>Update password</SubmitButton>
    </form>
  )
}

export default function AccountPage({ password = false }) {
  return (
    <section className="max-w-2xl">
      <Link to={password ? '/profile' : '/dashboard'} className="mb-5 inline-flex items-center gap-2 text-sm
        font-medium muted hover:text-accent">
        <ArrowLeft size={16} aria-hidden="true" />Back to {password ? 'profile' : 'dashboard'}
      </Link>
      <PageHeader title={password ? 'Change password' : 'My Profile'}>
        {password ? 'Changing your password signs you out on other devices.' : 'Manage your name and sign-in email.'}
      </PageHeader>
      <div className="panel mt-6 p-5 sm:p-8">
        {password ? <PasswordForm /> : <ProfileForm />}
      </div>
    </section>
  )
}
