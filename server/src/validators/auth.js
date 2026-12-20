import { z } from 'zod'

const name = z.string().trim().min(2, 'Enter at least 2 characters.').max(80)
  .regex(/^[^<>\p{Cc}]+$/u, 'Remove angle brackets or control characters.')
const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address.'))
const password = z.string().min(8, 'Use at least 8 characters.')
  .regex(/[a-z]/, 'Include a lowercase letter.')
  .regex(/[A-Z]/, 'Include an uppercase letter.')
  .regex(/\d/, 'Include a number.')
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Use at most 72 bytes.')
const existingPassword = z.string().min(1, 'Enter your password.').max(72)
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Use at most 72 bytes.')

export const registerSchema = z.strictObject({ name, email, password })
export const loginSchema = z.strictObject({ email, password: existingPassword })
export const profileSchema = z.strictObject({ name, email }).partial()
  .refine((data) => data.name || data.email, 'Provide a name or an email address.')
export const changePasswordSchema = z.strictObject({
  currentPassword: existingPassword,
  newPassword: password,
}).refine((data) => data.newPassword !== data.currentPassword, {
  path: ['newPassword'],
  message: 'Choose a different password.',
})

export function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body)
    if (!result.success) {
      const { fieldErrors } = z.flattenError(result.error)
      return res.status(400).json({
        success: false,
        message: 'Check the submitted fields.',
        errors: fieldErrors,
      })
    }
    req.body = result.data
    next()
  }
}
