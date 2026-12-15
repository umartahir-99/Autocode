import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { registerAccount } from '../api.js'
import AccountForm from '../components/AccountForm.jsx'
import { Brand } from '../components/UI.jsx'
import { pages } from '../routes.js'

export default function Register({ onSubmit = import.meta.env.DEV ? registerAccount : undefined }) {
  const [created, setCreated] = useState(false)
  const confirmation = useRef(null)
  useEffect(() => {
    if (created) confirmation.current?.focus()
  }, [created])

  return (
    <main className="access">
      <Brand />
      {created ? (
        <section className="panel form">
          <h1 ref={confirmation} tabIndex={-1}>
            Account created
          </h1>
          <p>Your account is saved. Sign in to open your workspace.</p>
          <Link className="btn dark" to={pages.login.path}>
            Sign in
          </Link>
        </section>
      ) : (
        <AccountForm
          register
          title="Create your account"
          onSubmit={onSubmit}
          onSuccess={() => setCreated(true)}
          hint={<p>Use a test email and a password you don’t use elsewhere.</p>}
        >
          Already have an account?{' '}
          <Link className="plain" to={pages.login.path}>
            Sign in
          </Link>
        </AccountForm>
      )}
    </main>
  )
}
