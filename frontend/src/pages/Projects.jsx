import { useEffect, useState, useRef } from 'react'
import { Icon } from '../components/UI.jsx'
import { ListHeading, ProjectTable, statuses } from '../components/ProjectTable.jsx'
import { listProjects } from '../projects.js'

export default function Projects({
  projects = [],
  loading = false,
  onRetry,
  summaryOnly,
  remove,
  onRemoved,
}) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All')
  const [oldest, setOldest] = useState(false)
  const [pending, setPending] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [notice, setNotice] = useState('')
  const request = useRef(null)
  useEffect(() => () => request.current?.abort(), [])
  const dialog = useRef(null)
  const rows = listProjects(projects, query, filter, oldest)
  function confirmDelete(project) {
    setNotice('')
    setDeleteError('')
    setPending(project)
    dialog.current.showModal()
  }
  async function deleteProject() {
    if (!pending || request.current) return
    const controller = new window.AbortController()
    request.current = controller
    setDeleting(true)
    setDeleteError('')
    const result = await remove(pending.id, controller.signal)
    if (controller.signal.aborted) return
    request.current = null
    setDeleting(false)
    if (!result.deleted) {
      setDeleteError(
        result.error === 'conflict'
          ? 'Wait for the active job to finish before deleting this project.'
          : result.error === 'missing'
            ? 'Project unavailable. Reopen My projects to check the current list.'
            : 'We couldn’t confirm deletion. Check My projects before trying again.',
      )
      return
    }
    dialog.current.close()
    setNotice('Project deleted.')
    onRemoved(pending.id)
  }
  function clearFilters() {
    setFilter('All')
    setQuery('')
  }
  return (
    <>
      <ListHeading title="My projects" />
      {notice && <p role="status">{notice}</p>}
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
            {['All', 'Draft', ...statuses].map((x) => (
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
          onRetry={onRetry}
          summaryOnly={summaryOnly}
          clearFilters={projects.length ? clearFilters : undefined}
          onDelete={remove ? confirmDelete : undefined}
        />
      </section>
      {remove && (
        <dialog
          ref={dialog}
          aria-labelledby="confirm-title"
          aria-describedby="delete-warning"
          onCancel={(e) => {
            if (deleting) e.preventDefault()
          }}
          onClose={() => setPending(null)}
        >
          <h2 id="confirm-title">Delete {pending?.name}?</h2>
          <p id="delete-warning">
            This permanently removes the project and its jobs, logs and files. You can’t undo this.
          </p>
          {deleteError && (
            <p className="error" role="alert">
              {deleteError}
            </p>
          )}
          <div className="actions">
            <button
              className="btn light"
              disabled={deleting}
              onClick={() => dialog.current.close()}
            >
              Cancel
            </button>
            <button className="btn danger" disabled={deleting} onClick={deleteProject}>
              {deleting ? 'Deleting…' : 'Delete project'}
            </button>
          </div>
        </dialog>
      )}
    </>
  )
}
