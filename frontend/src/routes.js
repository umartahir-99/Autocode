import { generatePath, matchRoutes } from 'react-router-dom'

export const pages = {
  home: { path: '/', title: 'AutoCode' },
  login: { path: '/login', title: 'Sign in' },
  register: { path: '/register', title: 'Sign up' },
  dashboard: { workspace: true, path: '/dashboard', title: 'Dashboard', icon: 'dashboard' },
  new: { workspace: true, path: '/new', title: 'New project', icon: 'plus' },
  projects: { workspace: true, path: '/projects', title: 'My projects', icon: 'folder' },
  project: { workspace: true, path: '/projects/:id', title: 'Project details' },
  progress: { workspace: true, path: '/progress/:id', title: 'Generation progress' },
  result: { workspace: true, path: '/result/:id', title: 'Project results' },
}
export const routes = Object.entries(pages).map(([id, { path }]) => ({ id, path }))

export function pagePath(page, id) {
  return generatePath(pages[page].path, { id })
}

export function workspacePath(path) {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) return null
  const match = matchRoutes(routes, path)?.[0]
  const page = match && pages[match.route.id]
  if (!page?.workspace) return null
  return generatePath(page.path, match.params)
}
