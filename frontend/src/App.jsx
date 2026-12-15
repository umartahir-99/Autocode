import { useEffect, useRef, useState } from 'react'
import { matchRoutes, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { signOut } from './api.js'
import { pages, routes } from './routes.js'
import Workspace from './components/Workspace.jsx'
import Home from './pages/Home.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Projects from './pages/Projects.jsx'
import NewProject from './pages/NewProject.jsx'
import Progress from './pages/Progress.jsx'
import Results from './pages/Results.jsx'
import NotFound from './pages/NotFound.jsx'

export default function App({ projects = [] }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [session, setSession] = useState(null)
  const [signingOut, setSigningOut] = useState(false)
  const [notice, setNotice] = useState('')
  const match = matchRoutes(routes, location)?.[0]
  const page = match?.route.id ?? 'missing'
  const id = match?.params.id
  const main = useRef(null)
  const first = useRef(true)
  const project = id ? projects.find((p) => p.id === id) : undefined
  const runPage = page === 'progress' || page === 'result'
  const screen = page === 'result' && project && project.status !== 'Completed' ? 'progress' : page
  const title =
    runPage && !project ? 'Project unavailable' : (pages[screen]?.title ?? 'Page unavailable')
  useEffect(() => {
    document.title = page === 'home' ? 'AutoCode · Application generator' : title + ' · AutoCode'
    if (first.current) {
      first.current = false
      return
    }
    window.scrollTo(0, 0)
    main.current?.querySelector('h1')?.focus({ preventScroll: true })
  }, [page, id, title])
  useEffect(() => {
    if (!session || signingOut) return
    function expire() {
      if (Date.now() < session.expiresAt) return
      setSession(null)
      setNotice('expired')
      navigate(pages.login.path, { replace: true })
    }
    const timer = window.setTimeout(expire, Math.max(0, session.expiresAt - Date.now()))
    window.addEventListener('focus', expire)
    document.addEventListener('visibilitychange', expire)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', expire)
      document.removeEventListener('visibilitychange', expire)
    }
  }, [session, signingOut, navigate])

  function startSession(account) {
    setNotice('')
    setSession(account)
    navigate(pages.dashboard.path, { replace: true })
  }
  async function endSession() {
    if (!session || signingOut) return
    setSigningOut(true)
    const result = await signOut(session.token)
    setSession(null)
    setSigningOut(false)
    setNotice(result)
    navigate(pages.login.path, { replace: true })
  }

  const screens = {
    home: <Home signedIn={!!session} />,
    login: <Login notice={notice} onSignedIn={startSession} />,
    register: <Register />,
    dashboard: <Dashboard projects={projects} />,
    new: <NewProject />,
    projects: <Projects projects={projects} />,
    progress: <Progress key={id} project={project} />,
    result: <Results key={id} project={project} />,
    missing: (
      <main>
        <NotFound />
      </main>
    ),
  }

  let content = screens[screen]
  if (session && (page === 'login' || page === 'register')) {
    content = <Navigate to={pages.dashboard.path} replace />
  } else if (pages[page]?.workspace) {
    content = (
      <Workspace
        title={runPage ? title : undefined}
        user={session?.user}
        signingOut={signingOut}
        onSignOut={import.meta.env.DEV ? endSession : undefined}
      >
        {runPage && !project ? <NotFound project /> : content}
      </Workspace>
    )
  }
  return (
    <div ref={main}>
      <button className="skip" onClick={() => main.current?.querySelector('h1')?.focus()}>
        Skip to content
      </button>
      {content}
    </div>
  )
}
