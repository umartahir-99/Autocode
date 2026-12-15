import { Link } from 'react-router-dom'
import { pages, pagePath } from '../routes.js'
import { Icon, Empty, Status } from './UI.jsx'
import { platforms } from '../projects.js'

export const statuses = ['Completed', 'Running', 'Failed']
const dateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

function formatStart(value) {
  const date = new Date(value)
  return value == null || Number.isNaN(date.getTime()) ? '—' : dateFormat.format(date)
}

export function ListHeading({ title }) {
  return (
    <div className="page-heading">
      <h1 tabIndex={-1}>{title}</h1>
      <Link className="btn dark" to={pages.new.path}>
        <Icon name="plus" size={18} />
        New project
      </Link>
    </div>
  )
}

export function ProjectTable({ label, rows, loading, onDelete, clearFilters }) {
  if (loading)
    return (
      <div className="skeleton" role="status">
        Loading projects…
      </div>
    )
  if (!rows.length) {
    return (
      <Empty title={clearFilters ? 'No matching projects' : 'No projects yet'}>
        {clearFilters ? (
          <button className="btn light" onClick={clearFilters}>
            Clear filters
          </button>
        ) : (
          <p>Your projects will appear here once you create them.</p>
        )}
      </Empty>
    )
  }
  return (
    <table aria-label={label}>
      <thead>
        <tr>
          <th>Project name</th>
          <th>Platform</th>
          <th>Last run</th>
          <th>Status</th>
          <th>
            <span className="sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((p) => {
          const { status, start } = p
          const to = pagePath(status === 'Completed' ? 'result' : 'progress', p.id)
          return (
            <tr key={p.id}>
              <td>
                <Link className="project-name" to={to}>
                  <Icon name="folder" />
                  {p.name}
                </Link>
              </td>
              <td>{p.platform === platforms[0] ? 'MERN Web' : 'React Native'}</td>
              <td>{formatStart(start)}</td>
              <td>
                <Status status={status} />
              </td>
              <td>
                <div className="actions">
                  {onDelete && (
                    <button
                      className="square"
                      aria-label={'Delete ' + p.name}
                      onClick={() => onDelete(p)}
                    >
                      <Icon name="trash" size={17} />
                    </button>
                  )}
                  <Link className="square" to={to} aria-label={'Open ' + p.name}>
                    <Icon name="arrow" size={18} />
                  </Link>
                </div>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
