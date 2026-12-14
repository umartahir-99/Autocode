import { useEffect, useRef } from 'react'
import { generatePath, matchRoutes, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Brand, Empty, Icon } from './components/UI.jsx'
import Landing from './pages/Landing.jsx'
import Projects from './pages/Projects.jsx'
import { Access, Generator } from './pages/Forms.jsx'
import { RunView } from './pages/Run.jsx'

const pages = {
  home: { path: '/', title: 'AutoCode' },
  login: { path: '/login', title: 'Sign in' },
  register: { path: '/register', title: 'Sign up' },
  dashboard: { path: '/dashboard', title: 'Dashboard', icon: 'dashboard' },
  new: { path: '/new', title: 'New project', icon: 'plus' },
  projects: { path: '/projects', title: 'My projects', icon: 'folder' },
  progress: { path: '/progress/:id', title: 'Generation progress' },
  result: { path: '/result/:id', title: 'Project results' },
}
const routes = Object.entries(pages).map(([id, { path }]) => ({ id, path }))
const menu = Object.values(pages).filter((page) => page.icon)

export function pagePath(page, id) {
  return generatePath(pages[page].path, { id })
}

export default function App({ projects = [] }) {
  const location = useLocation()
  const navigate = useNavigate()
  const match = matchRoutes(routes, location)?.[0]
  const page = match?.route.id ?? 'missing'
  const id = match?.params.id
  const main = useRef(null)
  const first = useRef(true)
  const project = id ? projects.find((p) => p.id === id) : undefined
  const runPage = page === 'progress' || page === 'result'
  const title =
    runPage && !project
      ? 'Project unavailable'
      : page === 'result' && project.status !== 'Completed'
        ? pages.progress.title
        : (pages[page]?.title ?? 'Page unavailable')
  useEffect(() => {
    document.title = page === 'home' ? 'AutoCode · Application generator' : title + ' · AutoCode'
    if (first.current) {
      first.current = false
      return
    }
    window.scrollTo(0, 0)
    main.current?.querySelector('h1')?.focus({ preventScroll: true })
  }, [page, id, title])
  function go(destination, projectId) {
    navigate(pagePath(destination, projectId))
  }
  let content
  if (page === 'missing') {
    content = (
      <main>
        <Empty page title={title}>
          <button
            className="btn light"
            onClick={() => navigate(pages.home.path, { replace: true })}
          >
            Back to home
          </button>
        </Empty>
      </main>
    )
  } else if (page === 'home') content = <Landing go={go} />
  else if (page === 'login' || page === 'register')
    content = <Access key={page} register={page === 'register'} go={go} />
  else {
    let screen
    if (page === 'dashboard' || page === 'projects')
      screen = <Projects key={page} go={go} projects={projects} dashboard={page === 'dashboard'} />
    else if (page === 'new') screen = <Generator />
    else screen = <RunView key={id} page={page} project={project} go={go} />
    content = (
      <div className="app-layout">
        <aside>
          <Brand onClick={() => go('home')} />
          <nav aria-label="Workspace">
            {menu.map(({ path, icon, title }) => (
              <NavLink key={path} to={path} end>
                <Icon name={icon} />
                {title}
              </NavLink>
            ))}
          </nav>
        </aside>
        <div className="work">
          <header className="topbar">
            <strong>{runPage ? title : 'Workspace'}</strong>
            <button className="plain" onClick={() => go('login')}>
              Sign in <Icon name="upRight" size={16} />
            </button>
          </header>
          <main id="workspace" className="content">
            {screen}
          </main>
        </div>
      </div>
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
