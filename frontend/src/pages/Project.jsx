import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Empty, Icon, Status } from '../components/UI.jsx'
import { pages } from '../routes.js'
import { ProjectForm } from './NewProject.jsx'
import NotFound from './NotFound.jsx'

export default function Project({ project, loading, onRetry, onSave, onSaved, onReload }) {
  const [editing, setEditing] = useState(false)
  const [saved, setSaved] = useState(false)
  const heading = useRef(null)
  useEffect(() => {
    heading.current?.focus()
  }, [editing, loading])

  if (loading)
    return (
      <div className="skeleton" role="status">
        Loading project…
      </div>
    )
  if (onRetry) {
    return (
      <Empty page title="Couldn’t load project">
        <button className="btn light" onClick={onRetry}>
          Try again
        </button>
        <Link className="plain" to={pages.projects.path}>
          Back to projects
        </Link>
      </Empty>
    )
  }
  if (!project) return <NotFound project />

  return (
    <div className="narrow">
      <Link className="plain" to={pages.projects.path}>
        <Icon name="back" size={16} /> My projects
      </Link>
      <div className="page-heading project-title">
        <h1 ref={heading} tabIndex={-1}>
          {editing ? 'Edit project' : project.name}
        </h1>
        {!editing && onSave && (
          <button
            className="btn dark"
            onClick={() => {
              setSaved(false)
              setEditing(true)
            }}
          >
            Edit project
          </button>
        )}
      </div>
      {editing ? (
        <ProjectForm
          project={project}
          onSave={onSave}
          onCancel={() => setEditing(false)}
          onSaved={(updated) => {
            onSaved(updated)
            setEditing(false)
            setSaved(true)
          }}
          onReload={() => {
            setEditing(false)
            onReload()
          }}
        />
      ) : (
        <section className="panel form project-details">
          {saved && <p role="status">Changes saved.</p>}
          <div className="actions">
            <Status status={project.status} />
            <span>{project.platform}</span>
          </div>
          <h2>Project description</h2>
          <p>{project.requirements}</p>
          {project.updatedAt && (
            <small>
              Last updated{' '}
              <time dateTime={project.updatedAt}>
                {new Date(project.updatedAt).toLocaleString()}
              </time>
            </small>
          )}
        </section>
      )}
    </div>
  )
}
