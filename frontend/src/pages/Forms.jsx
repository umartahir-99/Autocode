import { useState } from 'react'
import { Brand, Field, Icon } from '../components/UI.jsx'
import { platforms, validateAccess, validateProject } from '../projects.js'

function showErrors(errors, setErrors) {
  setErrors(errors)
  const [first] = Object.keys(errors)
  if (first) document.getElementById(first)?.focus()
  return Boolean(first)
}

export function Access({ register, go, onSubmit, busy = false }) {
  const [values, setValues] = useState({ name: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const unavailable = !onSubmit
  const field = (id, label, type, placeholder) => (
    <Field
      label={label}
      id={id}
      type={type}
      placeholder={placeholder}
      value={values[id]}
      required
      autoComplete={type === 'password' ? 'new-password' : 'off'}
      error={errors[id]}
      onChange={(e) => setValues({ ...values, [id]: e.target.value })}
    />
  )
  function submit(e) {
    e.preventDefault()
    if (unavailable || busy) return
    if (showErrors(validateAccess(values, register), setErrors)) return
    onSubmit(register ? values : { email: values.email, password: values.password })
  }
  return (
    <main className="access">
      <Brand onClick={() => go('home')} />
      <form className="panel form" noValidate onSubmit={submit}>
        <h1 tabIndex={-1}>{register ? 'Create your account' : 'Sign in to AutoCode'}</h1>
        {unavailable && (
          <p role="status">{register ? 'Registration' : 'Sign-in'} is currently unavailable.</p>
        )}
        <fieldset disabled={unavailable || busy}>
          {register && field('name', 'Display name', 'text', 'Enter a display name')}
          {field('email', 'Email address', 'email', 'Enter your email address')}
          {field('password', 'Password', 'password', 'At least 8 characters')}
        </fieldset>
        <button className="btn dark" type="submit" disabled={unavailable || busy}>
          {busy ? 'Opening workspace…' : register ? 'Sign up' : 'Sign in'}
        </button>
        <p className="switch-account">
          {register ? 'Already have an account?' : 'New to AutoCode?'}{' '}
          <button
            type="button"
            className="plain"
            onClick={() => go(register ? 'login' : 'register')}
          >
            {register ? 'Sign in' : 'Sign up'}
          </button>
        </p>
      </form>
    </main>
  )
}

export function Generator({ start }) {
  const [values, setValues] = useState({
    name: '',
    requirements: '',
    platform: platforms[0],
  })
  const [errors, setErrors] = useState({})
  function change(key, value) {
    setValues((prev) => ({ ...prev, [key]: value }))
  }
  function submit(e) {
    e.preventDefault()
    if (!start) return
    if (showErrors(validateProject(values), setErrors)) return
    start({ ...values, name: values.name.trim(), requirements: values.requirements.trim() })
  }
  return (
    <div className="narrow">
      <h1 tabIndex={-1}>New project</h1>
      <form className="panel form" noValidate onSubmit={submit}>
        <Field
          id="name"
          label="Project name"
          placeholder="Enter a project name"
          required
          maxLength={80}
          value={values.name}
          onChange={(e) => change('name', e.target.value)}
          error={errors.name}
        />
        <fieldset>
          <legend>Target platform</legend>
          <div className="choices">
            {platforms.map((name, i) => (
              <label key={name}>
                <input
                  type="radio"
                  name="platform"
                  checked={name === values.platform}
                  onChange={() => change('platform', name)}
                />
                <Icon name={i ? 'mobile' : 'web'} />
                {name}
              </label>
            ))}
          </div>
        </fieldset>
        <Field
          area
          id="requirements"
          label="Project description"
          placeholder="What should your app do, and who will use it?"
          rows={5}
          required
          maxLength={4000}
          value={values.requirements}
          onChange={(e) => change('requirements', e.target.value)}
          error={errors.requirements}
        />
        <button type="submit" className="btn dark" disabled={!start}>
          Create project <Icon name="arrow" size={18} />
        </button>
        {!start && (
          <p role="status">
            Project creation is currently unavailable. Changes here won’t be saved.
          </p>
        )}
      </form>
    </div>
  )
}
