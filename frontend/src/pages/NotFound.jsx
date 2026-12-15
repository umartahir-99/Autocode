import { Link } from 'react-router-dom'
import { Empty } from '../components/UI.jsx'
import { pages } from '../routes.js'

export default function NotFound({ project = false }) {
  return (
    <Empty page title={project ? 'Project unavailable' : 'Page unavailable'}>
      {project && (
        <p>This project could not be found. Check the link or return to your projects.</p>
      )}
      <Link
        className="btn light"
        to={project ? pages.projects.path : pages.home.path}
        replace={!project}
      >
        {project ? 'Back to projects' : 'Back to home'}
      </Link>
    </Empty>
  )
}
