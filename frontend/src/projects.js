export const platforms = ['MERN Web', 'React Native Mobile']

export function validateProject(project) {
  const errors = {}
  const name = project.name.trim()
  const requirements = project.requirements.trim()
  if (!name) errors.name = 'Enter a project name.'
  else if (name.length > 80) errors.name = 'Use up to 80 characters.'
  if (!requirements) errors.requirements = 'Describe what your app should do.'
  else if (requirements.length > 4000) errors.requirements = 'Use up to 4,000 characters.'
  if (!platforms.includes(project.platform)) errors.platform = 'Choose a supported target.'
  return errors
}
export function validateAccess(values, register) {
  const errors = {}
  if (register && !values.name.trim()) errors.name = 'Enter a display name.'
  else if (register && values.name.trim().length > 80) errors.name = 'Use up to 80 characters.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim()))
    errors.email = 'Enter a valid email address.'
  else if (values.email.trim().length > 254) errors.email = 'Use up to 254 characters.'
  if (!values.password.trim() || values.password.length < 8 || values.password.length > 256)
    errors.password = 'Use 8 to 256 characters with at least one non-space character.'
  return errors
}
export function listProjects(projects, query, filter, oldest = false) {
  const search = query.trim().toLowerCase()
  if (!search && filter === 'All') return oldest ? [...projects].reverse() : projects
  const matches = projects.filter(
    ({ name, status }) =>
      (filter === 'All' || status === filter) && (!search || name.toLowerCase().includes(search)),
  )
  return oldest ? matches.reverse() : matches
}
