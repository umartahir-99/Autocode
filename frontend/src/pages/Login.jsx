import { Link, useLocation } from 'react-router-dom'
import { signIn } from '../api.js'
import AccountForm from '../components/AccountForm.jsx'
import { Brand } from '../components/UI.jsx'
import { pages, workspacePath } from '../routes.js'

const sessionNotices = {
  unconfirmed: 'Signed out of this tab. The server session may remain active until it expires.',
  expired: 'Your session expired. Sign in again.',
  'signed-out': 'You’re signed out.',
}

export default function Login({
  notice,
  onSignedIn,
  onSubmit = import.meta.env.DEV ? signIn : undefined,
}) {
  const location = useLocation()
  const destination = workspacePath(location.state?.from) ?? pages.dashboard.path
  return (
    <main className="access">
      <Brand />
      <AccountForm
        title="Sign in to AutoCode"
        onSubmit={onSubmit}
        onSuccess={(session) => onSignedIn(session, destination)}
        hint={
          <p role={notice === 'unconfirmed' ? 'alert' : 'status'}>
            {sessionNotices[notice] ?? 'Your session lasts up to one hour.'}
          </p>
        }
      >
        New to AutoCode?{' '}
        <Link className="plain" to={pages.register.path}>
          Sign up
        </Link>
      </AccountForm>
    </main>
  )
}
