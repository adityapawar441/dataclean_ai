import { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { errorMessage } from '../services/auth'
import { validateFields } from '../utils/validation'

export default function useAccountForm(initialValues, submit) {
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const submitting = useRef(false)

  function field(name) {
    return {
      name,
      value: values[name],
      error: errors[name],
      readOnly: busy,
      onChange(event) {
        setValues({ ...values, [name]: event.target.value })
        setErrors({ ...errors, [name]: undefined, form: undefined })
      },
    }
  }

  async function onSubmit(event) {
    event.preventDefault()
    if (submitting.current) return
    const form = event.currentTarget
    const issues = validateFields(values)
    setErrors(issues)
    if (Object.keys(issues).length) {
      form.elements.namedItem(Object.keys(issues)[0])?.focus()
      return
    }

    submitting.current = true
    setBusy(true)
    try {
      await submit(values)
    } catch (error) {
      const fields = error.response?.data?.errors || {}
      const inline = Object.fromEntries(Object.entries(fields).map(([key, messages]) => [key, messages[0]]))
      const message = errorMessage(error)
      setErrors(Object.keys(inline).length ? inline : { form: message })
      toast.error(message)
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  return { field, onSubmit, busy, error: errors.form }
}
