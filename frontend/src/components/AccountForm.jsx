import { useEffect, useRef, useState } from 'react'
import { Field, showErrors } from './UI.jsx'
import { validateAccess } from '../projects.js'

const emptyAccount = { name: '', email: '', password: '' }
const accessErrors = {
  rejected: 'Email or password is incorrect.',
  unavailable: 'Sign-in is unavailable. Check the backend and try again.',
  invalid: 'Check your details and try again.',
  'missing-route': 'Restart the frontend dev server and reload this page to enable this form.',
  unconfirmed: 'We couldn’t confirm registration. Check that the backend is running and try again.',
}

export default function AccountForm({
  register = false,
  title,
  onSubmit,
  onSuccess,
  hint,
  children,
}) {
  const [values, setValues] = useState(emptyAccount)
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('idle')
  const request = useRef(null)
  useEffect(() => () => request.current?.abort(), [])
  const unavailable = !onSubmit
  const busy = status === 'pending'
  useEffect(() => {
    if (status === 'duplicate') document.getElementById('email')?.focus()
    if (status === 'rejected') document.getElementById('password')?.focus()
  }, [status])

  const autocomplete = {
    name: 'name',
    email: 'username',
    password: register ? 'new-password' : 'current-password',
  }
  const field = (id, label, type, placeholder) => (
    <Field
      label={label}
      id={id}
      type={type}
      placeholder={placeholder}
      value={values[id]}
      required
      autoComplete={autocomplete[id]}
      error={errors[id]}
      onChange={(e) => {
        setValues({ ...values, [id]: e.target.value })
        setErrors({ ...errors, [id]: undefined })
        setStatus('idle')
      }}
    />
  )
  async function submit(e) {
    e.preventDefault()
    if (unavailable || busy || request.current) return
    if (showErrors(validateAccess(values, register), setErrors)) return
    const controller = new window.AbortController()
    request.current = controller
    setStatus('pending')
    const result = await onSubmit(values, controller.signal)
    if (controller.signal.aborted) return
    request.current = null
    if (register ? result === 'created' : result?.token) {
      onSuccess(result)
      return
    }
    if (result === 'rejected') setValues({ ...values, password: '' })
    if (result === 'duplicate') setErrors({ email: 'An account with this email already exists.' })
    setStatus(result)
  }
  return (
    <form className="panel form" noValidate onSubmit={submit}>
      <h1 tabIndex={-1}>{title}</h1>
      {unavailable ? (
        <p role="status">{register ? 'Registration' : 'Sign-in'} is currently unavailable.</p>
      ) : (
        status === 'idle' && hint
      )}
      <fieldset disabled={unavailable || busy}>
        {register && field('name', 'Display name', 'text', 'Enter a display name')}
        {field('email', 'Email address', 'email', 'Enter your email address')}
        {field('password', 'Password', 'password', 'At least 8 characters')}
      </fieldset>
      {accessErrors[status] && (
        <p className="error" role="alert">
          {accessErrors[status]}
        </p>
      )}
      <button className="btn dark" type="submit" disabled={unavailable || busy}>
        {register ? (busy ? 'Creating account…' : 'Sign up') : busy ? 'Signing in…' : 'Sign in'}
      </button>
      <p className="switch-account">{children}</p>
    </form>
  )
}
