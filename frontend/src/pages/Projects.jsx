import { useState, useRef } from 'react'
import { Icon, Empty, Status, StatusIcon } from '../components/UI.jsx'
import { listProjects, platforms } from '../projects.js'

const statuses = ['Completed', 'Running', 'Failed']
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

function Stats({ projects }) {
  const counts = Object.fromEntries(statuses.map((status) => [status, 0]))
  for (const { status } of projects) {
    if (Object.hasOwn(counts, status)) counts[status]++
  }
  return (
    <div className="stats">
      {Object.entries({ Projects: projects.length, ...counts }).map(([name, count]) => (
        <div key={name}>
          <span>
            {name === 'Projects' ? (
              <Icon name="folder" size={18} />
            ) : (
              <StatusIcon status={name} size={18} />
            )}
            {name}
          </span>
          <strong>{count}</strong>
        </div>
      ))}
    </div>
  )
}

export default function Projects({ dashboard, go, projects = [], loading = false, remove }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All')
  const [oldest, setOldest] = useState(false)
  const [pending, setPending] = useState(null)
  const dialog = useRef(null)
  const rows = dashboard ? projects.slice(0, 5) : listProjects(projects, query, filter, oldest)
  const title = dashboard ? 'Dashboard' : 'My projects'
  return (
    <>
      <div className="page-heading">
        <h1 tabIndex={-1}>{title}</h1>
        <button className="btn dark" onClick={() => go('new')}>
          <Icon name="plus" size={18} />
          New project
        </button>
      </div>
      {dashboard && !loading && <Stats projects={projects} />}
      <section className="panel list">
        {dashboard ? (
          <div className="bar">
            <h2>Recent projects</h2>
            <button className="plain" onClick={() => go('projects')}>
              View all <Icon name="arrow" size={17} />
            </button>
          </div>
        ) : (
          <div className="bar filters">
            <div className="search">
              <Icon name="search" size={18} />
              <input
                aria-label="Search projects"
                placeholder="Search projects"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <select
              aria-label="Filter by status"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              {['All', ...statuses].map((x) => (
                <option key={x} value={x}>
                  {x === 'All' ? 'All statuses' : x}
                </option>
              ))}
            </select>
            <select
              aria-label="Sort by time"
              value={oldest ? 'old' : 'new'}
              onChange={(e) => setOldest(e.target.value === 'old')}
            >
              <option value="new">Newest first</option>
              <option value="old">Oldest first</option>
            </select>
          </div>
        )}
        {loading ? (
          <div className="skeleton" role="status">
            Loading projects…
          </div>
        ) : rows.length ? (
          <table aria-label={dashboard ? 'Recent projects' : title}>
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
                const open = () => go(status === 'Completed' ? 'result' : 'progress', p.id)
                return (
                  <tr key={p.id}>
                    <td>
                      <button className="project-name" onClick={open}>
                        <Icon name="folder" />
                        {p.name}
                      </button>
                    </td>
                    <td>{p.platform === platforms[0] ? 'MERN Web' : 'React Native'}</td>
                    <td>{formatStart(start)}</td>
                    <td>
                      <Status status={status} />
                    </td>
                    <td>
                      <div className="actions">
                        {!dashboard && remove && (
                          <button
                            className="square"
                            aria-label={'Delete ' + p.name}
                            onClick={() => {
                              setPending(p)
                              dialog.current.showModal()
                            }}
                          >
                            <Icon name="trash" size={17} />
                          </button>
                        )}
                        <button className="square" onClick={open} aria-label={'Open ' + p.name}>
                          <Icon name="arrow" size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        ) : (
          <Empty title={projects.length ? 'No matching projects' : 'No projects yet'}>
            {projects.length ? (
              <button
                className="btn light"
                onClick={() => {
                  setFilter('All')
                  setQuery('')
                }}
              >
                Clear filters
              </button>
            ) : (
              <p>Your projects will appear here once you create them.</p>
            )}
          </Empty>
        )}
      </section>
      {!dashboard && remove && (
        <dialog ref={dialog} aria-labelledby="confirm-title" onClose={() => setPending(null)}>
          <h2 id="confirm-title">Delete {pending?.name}?</h2>
          <p>This will remove the project from your workspace.</p>
          <div className="actions">
            <button className="btn light" onClick={() => dialog.current.close()}>
              Cancel
            </button>
            <button
              className="btn danger"
              onClick={() => {
                remove(pending.id)
                dialog.current.close()
              }}
            >
              Delete project
            </button>
          </div>
        </dialog>
      )}
    </>
  )
}
