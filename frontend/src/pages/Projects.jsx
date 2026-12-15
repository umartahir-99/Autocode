import { useState, useRef } from 'react'
import { Icon } from '../components/UI.jsx'
import { ListHeading, ProjectTable, statuses } from '../components/ProjectTable.jsx'
import { listProjects } from '../projects.js'

export default function Projects({ projects = [], loading = false, remove }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All')
  const [oldest, setOldest] = useState(false)
  const [pending, setPending] = useState(null)
  const dialog = useRef(null)
  const rows = listProjects(projects, query, filter, oldest)
  function confirmDelete(project) {
    setPending(project)
    dialog.current.showModal()
  }
  function clearFilters() {
    setFilter('All')
    setQuery('')
  }
  return (
    <>
      <ListHeading title="My projects" />
      <section className="panel list">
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
        <ProjectTable
          label="My projects"
          rows={rows}
          loading={loading}
          clearFilters={projects.length ? clearFilters : undefined}
          onDelete={remove ? confirmDelete : undefined}
        />
      </section>
      {remove && (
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
