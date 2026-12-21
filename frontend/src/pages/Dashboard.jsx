import { Link } from 'react-router-dom'
import { pages } from '../routes.js'
import { Icon, StatusIcon } from '../components/UI.jsx'
import { ListHeading, ProjectTable, statuses } from '../components/ProjectTable.jsx'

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

export default function Dashboard({ projects = [], loading = false, onRetry, summaryOnly }) {
  return (
    <>
      <ListHeading title="Dashboard" />
      {!loading && !onRetry && <Stats projects={projects} />}
      <section className="panel list">
        <div className="bar">
          <h2>Recent projects</h2>
          <Link className="plain" to={pages.projects.path}>
            View all <Icon name="arrow" size={17} />
          </Link>
        </div>
        <ProjectTable
          label="Recent projects"
          rows={projects.slice(0, 5)}
          loading={loading}
          onRetry={onRetry}
          summaryOnly={summaryOnly}
        />
      </section>
    </>
  )
}
