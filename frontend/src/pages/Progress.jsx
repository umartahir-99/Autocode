import { Link } from 'react-router-dom'
import { Icon, ProjectHeading, RunLog, Status, StatusIcon } from '../components/UI.jsx'
import { pagePath } from '../routes.js'
import messages from '../../../shared/inference-errors.json'

function failureMessage(error) {
  const code = typeof error === 'string' ? error : error.code
  if (typeof code === 'string' && Object.hasOwn(messages, code)) return messages[code]
  return typeof error === 'string' ? error : 'Generation stopped. Check the run log.'
}

export default function Progress({ project, retry }) {
  const { status, steps = [], logs, error } = project
  const finished = steps.filter((step) => step.status === 'Completed').length
  return (
    <div className="narrow">
      <ProjectHeading project={project} />
      <section className="panel run">
        <div className="bar">
          <h2>Generation progress</h2>
          {status && <Status status={status} />}
        </div>
        <p role="status" className="sr-only">
          {status}
        </p>
        {steps.length ? (
          <>
            <progress value={finished} max={steps.length} aria-label="Generation progress" />
            <ol>
              {steps.map((step) => (
                <li key={step.name} data-status={step.status}>
                  <span>
                    <StatusIcon status={step.status} size={17} />
                  </span>
                  {step.name}
                  <small>{step.status}</small>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <p>No generation steps are available.</p>
        )}
        <details>
          <summary>Run log</summary>
          <RunLog lines={logs} />
        </details>
        {error && (
          <p className="error" role="alert">
            {failureMessage(error)}
          </p>
        )}
        {status === 'Failed' && retry && (
          <button className="btn dark" onClick={() => retry(project)}>
            <Icon name="retry" />
            Retry
          </button>
        )}
        {status === 'Completed' && (
          <Link className="btn dark" to={pagePath('result', project.id)}>
            View project results <Icon name="arrow" />
          </Link>
        )}
      </section>
    </div>
  )
}
