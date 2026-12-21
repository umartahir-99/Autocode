import { useCallback, useEffect, useRef, useState } from 'react'
import { matchRoutes, Navigate, useLocation, useNavigate } from 'react-router-dom'
import {
  clearStoredSession,
  createProject,
  deleteProject,
  fetchProject,
  fetchProjects,
  readStoredSession,
  signOut,
  storeSession,
  updateProject,
} from './api.js'
import { pagePath, pages, routes } from './routes.js'
import Workspace from './components/Workspace.jsx'
import Home from './pages/Home.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Projects from './pages/Projects.jsx'
import Project from './pages/Project.jsx'
import NewProject from './pages/NewProject.jsx'
import Progress from './pages/Progress.jsx'
import Results from './pages/Results.jsx'
import NotFound from './pages/NotFound.jsx'

function ProjectWorkspace({ page, id, token, onExpired }) {
  const navigate = useNavigate()
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (page === 'new') return
    const controller = new globalThis.AbortController()
    const load =
      page === 'project'
        ? fetchProject(token, id, controller.signal)
        : fetchProjects(token, controller.signal)
    load.then((response) => {
      if (controller.signal.aborted) return
      if (response.error === 'expired') onExpired()
      else setResult(response)
    })
    return () => controller.abort()
  }, [page, id, token, attempt, onExpired])

  async function mutation(promise, signal) {
    const response = await promise
    if (!signal.aborted && response.error === 'expired') onExpired()
    return response
  }

  function retry() {
    setResult(null)
    setAttempt((count) => count + 1)
  }
  if (page === 'new') {
    return (
      <NewProject
        onSave={(values, signal) => mutation(createProject(token, values, signal), signal)}
        onSaved={(project) => navigate(pagePath('project', project.id), { replace: true })}
      />
    )
  }
  const state = { loading: !result, onRetry: result?.error === 'unavailable' ? retry : undefined }
  if (page === 'project') {
    return (
      <Project
        {...state}
        project={result?.project}
        onReload={retry}
        onSave={(values, signal) =>
          mutation(updateProject(token, result.project, values, signal), signal)
        }
        onSaved={(project) => setResult({ project })}
      />
    )
  }
  const list = { ...state, projects: result?.projects, summaryOnly: true }
  if (page === 'dashboard') return <Dashboard {...list} />
  return (
    <Projects
      {...list}
      remove={(id, signal) => mutation(deleteProject(token, id, signal), signal)}
      onRemoved={(id) =>
        setResult((prev) => ({ projects: prev.projects.filter((p) => p.id !== id) }))
      }
    />
  )
}

export default function App({ projects = [] }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [session, setSession] = useState(() => (import.meta.env.DEV ? readStoredSession() : null))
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
  const expireSession = useCallback(() => {
    if (import.meta.env.DEV) clearStoredSession()
    setSession(null)
    setNotice('expired')
    navigate(pages.login.path, {
      replace: true,
      state: { from: location.pathname },
    })
  }, [navigate, location.pathname])
  useEffect(() => {
    if (!session || signingOut) return
    function expire() {
      if (Date.now() >= session.expiresAt) expireSession()
    }
    const timer = window.setTimeout(expire, Math.max(0, session.expiresAt - Date.now()))
    window.addEventListener('focus', expire)
    document.addEventListener('visibilitychange', expire)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', expire)
      document.removeEventListener('visibilitychange', expire)
    }
  }, [session, signingOut, expireSession])

  function startSession(account, destination) {
    if (import.meta.env.DEV) storeSession(account)
    setNotice('')
    setSession(account)
    navigate(destination ?? pages.dashboard.path, { replace: true })
  }
  async function endSession() {
    if (!session || signingOut) return
    // A refresh while logout is pending must not restore this session.
    clearStoredSession()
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
    project: <Project key={id} project={project} />,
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
  } else if (import.meta.env.DEV && pages[page]?.workspace && !session) {
    content = <Navigate to={pages.login.path} replace state={{ from: location.pathname }} />
  } else if (pages[page]?.workspace) {
    if (import.meta.env.DEV && session && !runPage) {
      content = signingOut ? (
        <p role="status">Signing out…</p>
      ) : (
        <ProjectWorkspace
          key={page + '/' + (id ?? '')}
          page={page}
          id={id}
          token={session.token}
          onExpired={expireSession}
        />
      )
    }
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
