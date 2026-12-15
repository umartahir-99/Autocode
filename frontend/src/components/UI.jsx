import { Link } from 'react-router-dom'
import { pages } from '../routes.js'

const paths = {
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  upRight: 'M5 19 19 5M6 5h13v13',
  back: 'M20 12H4m7-7-7 7 7 7',
  check: 'm5 12 4 4L19 6',
  plus: 'M12 5v14M5 12h14',
  dashboard: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  folder: 'M3 5h7l2 3h9v12H3z',
  clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  file: 'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  mobile: 'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2M11 18h2',
  web: 'M3 4h18v13H3zM8 21h8m-4-4v4',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  terminal: 'm4 6 6 6-6 6m9 0h7',
  alert: 'M12 7v6m0 4h.01M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  retry: 'M4 10a8 8 0 1 1 2 8M4 4v6h6',
}
export function Icon({ name, size = 20 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  )
}
export function Brand({ onClick }) {
  const Element = onClick ? 'button' : Link
  const props = onClick ? { onClick } : { to: pages.home.path }
  return (
    <Element className="brand" {...props} aria-label="AutoCode home">
      <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
        <rect width="36" height="36" rx="10" fill="var(--ink)" />
        <path d="m7 26 9-17h5L12 26zM20 19l3-5 6 12h-6z" fill="var(--lime)" />
      </svg>
      AutoCode
    </Element>
  )
}
export function StatusIcon({ status, size = 15 }) {
  const name = status === 'Failed' ? 'alert' : status === 'Completed' ? 'check' : 'clock'
  return <Icon name={name} size={size} />
}
export function Status({ status }) {
  return (
    <span className={'status ' + status}>
      <StatusIcon status={status} />
      {status}
    </span>
  )
}
export function Field({ label, id, error, area = false, ...props }) {
  const Input = area ? 'textarea' : 'input'
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Input
        id={id}
        aria-invalid={!!error}
        aria-describedby={error ? id + '-error' : undefined}
        {...props}
      />
      {error && (
        <span className="error" id={id + '-error'} role="alert">
          {error}
        </span>
      )}
    </div>
  )
}
export function Empty({ title, children, page = false }) {
  return (
    <section className="empty">
      <Icon name="folder" size={32} />
      {page ? <h1 tabIndex={-1}>{title}</h1> : <h2>{title}</h2>}
      {children}
    </section>
  )
}

export function showErrors(errors, setErrors) {
  setErrors(errors)
  const [first] = Object.keys(errors)
  if (first) document.getElementById(first)?.focus()
  return Boolean(first)
}

export function ProjectHeading({ project }) {
  return (
    <div className="project-head">
      <Link className="plain" to={pages.projects.path}>
        <Icon name="back" size={16} />
        My projects
      </Link>
      <h1 tabIndex={-1}>{project.name}</h1>
      <p>{project.platform}</p>
      <details>
        <summary>Requirements</summary>
        <p>{project.requirements}</p>
      </details>
    </div>
  )
}

export function RunLog({ lines = [] }) {
  return lines.length ? <pre tabIndex={0}>{lines.join('\n')}</pre> : <p>No logs available.</p>
}
