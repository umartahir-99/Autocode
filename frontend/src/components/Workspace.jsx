import { useEffect, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { checkHealth } from '../api.js'
import { pages } from '../routes.js'
import { Brand, Icon } from './UI.jsx'

const menu = Object.values(pages).filter((page) => page.icon)

function ApiStatus() {
  const [available, setAvailable] = useState(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new window.AbortController()
    checkHealth(controller.signal).then((ok) => {
      if (!controller.signal.aborted) setAvailable(ok)
    })
    return () => controller.abort()
  }, [attempt])

  const checking = available === null
  function retry() {
    setAvailable(null)
    setAttempt((count) => count + 1)
  }
  return (
    <div className="api-status">
      <span role="status">
        <Icon name={checking ? 'clock' : available ? 'check' : 'alert'} size={16} />
        {checking ? 'Checking API…' : available ? 'API online' : 'API unavailable'}
      </span>
      <button
        className="square"
        aria-label="Check API again"
        title="Check API again"
        disabled={checking}
        onClick={retry}
      >
        <Icon name="retry" size={16} />
      </button>
    </div>
  )
}

export default function Workspace({ title, user, signingOut, onSignOut, children }) {
  return (
    <div className="app-layout">
      <aside>
        <Brand />
        <nav aria-label="Workspace">
          {menu.map(({ path, icon, title }) => (
            <NavLink key={path} to={path} end={path !== pages.projects.path}>
              <Icon name={icon} />
              {title}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="work">
        <header className="topbar">
          <strong className="truncate">{title ?? user?.name ?? 'Workspace'}</strong>
          {import.meta.env.DEV && <ApiStatus />}
          {import.meta.env.DEV && user ? (
            <button className="plain" disabled={signingOut} onClick={onSignOut}>
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          ) : (
            <Link className="plain" to={pages.login.path}>
              Sign in <Icon name="upRight" size={16} />
            </Link>
          )}
        </header>
        <main id="workspace" className="content">
          {children}
        </main>
      </div>
    </div>
  )
}
