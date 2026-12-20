export const passwordHint = 'Use 8+ characters with uppercase, lowercase and a number.'

export function passwordRules(value) {
  return [value.length >= 8, /[a-z]/.test(value), /[A-Z]/.test(value), /\d/.test(value)]
}

export function validateFields(values) {
  const errors = {}
  const { name, email, password, currentPassword, newPassword, confirmPassword } = values

  if (name !== undefined && (name.trim().length < 2 || name.trim().length > 80 || /[<>]/.test(name))) {
    errors.name = 'Enter a name between 2 and 80 characters without angle brackets.'
  }
  if (email !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    errors.email = 'Enter a valid email address.'
  }
  if (password === '') errors.password = 'Enter your password.'
  if (currentPassword === '') errors.currentPassword = 'Enter your current password.'

  if (confirmPassword !== undefined) {
    const field = newPassword === undefined ? 'password' : 'newPassword'
    const next = values[field]
    if (!passwordRules(next).every(Boolean)) errors[field] = passwordHint
    else if (new TextEncoder().encode(next).length > 72) errors[field] = 'Use at most 72 bytes.'
    else if (next === currentPassword) errors[field] = 'Choose a different password.'
    if (!confirmPassword || confirmPassword !== next) errors.confirmPassword = 'Passwords must match.'
  }
  return errors
}
