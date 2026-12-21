import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import contract from '../../shared/contract.json'
import Tasks from './Tasks.jsx'
import './index.css'

function App({ send }) {
  const [token, setToken] = useState(null)
  const [register, setRegister] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const page = token ? 'Tasks' : register ? 'Register' : 'Login'

  async function call(name, body, id) {
    if (!contract.screens[page].bindings.includes(name)) throw new Error('Unknown action')
    const { method, path } = contract.operations[name]
    return send({ method, path: path.replace(':id', encodeURIComponent(id)), body, token })
  }

  async function run(action) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action()
    } catch (failure) {
      if (failure.status === 401 && token) {
        setToken(null)
        setError('Your session expired. Sign in again.')
      } else if (failure.status === 401) setError('Check your email and password.')
      else if (failure.status === 409) setError('This email is already registered.')
      else setError('The request failed. Check your details and try again.')
    } finally {
      setBusy(false)
    }
  }

  function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const input = Object.fromEntries(new FormData(form))
    form.elements.password.value = ''
    run(async () => {
      if (register) {
        await call('register', input)
        setNotice('Account created. Sign in to continue.')
        setRegister(false)
      } else {
        const session = await call('login', input)
        setToken(session.token)
      }
    })
  }

  return (
    <>
      <header>
        <strong>Private tasks</strong>
        {token && (
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                await call('logout')
                setToken(null)
              })
            }
          >
            Sign out
          </button>
        )}
      </header>
      {!send && <p role="status">This preview has no application connection.</p>}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {token ? (
        <Tasks call={call} run={run} busy={busy} />
      ) : (
        <section className="account">
          <h1>{register ? 'Create account' : 'Sign in'}</h1>
          <form onSubmit={submit}>
            <fieldset disabled={busy || !send}>
              <label>
                Email
                <input type="email" name="email" autoComplete="email" maxLength={254} required />
              </label>
              <label>
                Password
                <input
                  type="password"
                  name="password"
                  autoComplete={register ? 'new-password' : 'current-password'}
                  minLength={8}
                  maxLength={256}
                  required
                />
              </label>
              <button className="primary">{register ? 'Create account' : 'Sign in'}</button>
            </fieldset>
          </form>
          <button
            disabled={busy}
            onClick={() => {
              setError('')
              setNotice('')
              setRegister(!register)
            }}
          >
            {register ? 'Back to sign in' : 'Create an account'}
          </button>
        </section>
      )}
    </>
  )
}

createRoot(document.getElementById('root')).render(<App send={window.taskTransport} />)
