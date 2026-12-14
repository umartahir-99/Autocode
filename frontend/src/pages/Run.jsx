import { useState } from 'react'
import { Empty, Icon, Status, StatusIcon } from '../components/UI.jsx'
import { platforms } from '../projects.js'

export function RunView({ page, project, go, retry }) {
  if (!project) {
    return (
      <Empty page title="Project unavailable">
        <p>This project could not be found. Check the link or return to your projects.</p>
        <button className="btn light" onClick={() => go('projects')}>
          Back to projects
        </button>
      </Empty>
    )
  }
  if (page === 'result' && project.status === 'Completed') {
    return <Result project={project} go={go} />
  }
  return <Progress project={project} go={go} retry={retry} />
}

function Heading({ project, go }) {
  return (
    <div className="project-head">
      <button className="plain" onClick={() => go('projects')}>
        <Icon name="back" size={16} />
        My projects
      </button>
      <h1 tabIndex={-1}>{project.name}</h1>
      <p>{project.platform}</p>
      <details>
        <summary>Requirements</summary>
        <p>{project.requirements}</p>
      </details>
    </div>
  )
}
export function Progress({ project, go, retry }) {
  const { status, steps = [], logs, error } = project
  const finished = steps.filter((step) => step.status === 'Completed').length
  return (
    <div className="narrow">
      <Heading project={project} go={go} />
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
          <Log lines={logs} />
        </details>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {status === 'Failed' && retry && (
          <button className="btn dark" onClick={() => retry(project)}>
            <Icon name="retry" />
            Retry
          </button>
        )}
        {status === 'Completed' && (
          <button className="btn dark" onClick={() => go('result', project.id)}>
            View project results <Icon name="arrow" />
          </button>
        )}
      </section>
    </div>
  )
}

function Log({ lines = [] }) {
  return lines.length ? <pre tabIndex={0}>{lines.join('\n')}</pre> : <p>No logs available.</p>
}

function Preview({ project }) {
  const mobile = project.platform === platforms[1]
  return (
    <section className="panel preview">
      <div className="bar preview-tools">
        <h2>
          <Icon name={mobile ? 'mobile' : 'web'} />
          {mobile ? 'Mobile preview' : 'Web preview'}
        </h2>
      </div>
      <div className="preview-canvas">
        <div className={mobile ? 'preview-frame phone' : 'preview-frame'}>
          <Empty title="Preview unavailable" />
        </div>
      </div>
    </section>
  )
}

function Code({ project }) {
  const files = project.files ?? {}
  const paths = Object.keys(files)
  const [selected, setPath] = useState(null)
  const path = paths.includes(selected) ? selected : paths[0]
  if (!path) return <Empty title="No files available" />
  return (
    <section className="panel files">
      <div>
        <h2>Source files</h2>
        <div className="tree">
          {paths.map((key) => (
            <button aria-pressed={path === key} key={key} onClick={() => setPath(key)}>
              <Icon name="file" size={16} />
              {key}
            </button>
          ))}
        </div>
        <select aria-label="Choose a file" value={path} onChange={(e) => setPath(e.target.value)}>
          {paths.map((key) => (
            <option key={key}>{key}</option>
          ))}
        </select>
      </div>
      <div className="viewer">
        <div className="bar">
          <strong>{path}</strong>
          <small>Read only</small>
        </div>
        <pre tabIndex={0} aria-label={path}>
          <code>{files[path]}</code>
        </pre>
      </div>
    </section>
  )
}

export function Result({ project, go }) {
  const [active, setActive] = useState(0)
  const tests = project.tests ?? []
  const passed = tests.filter((test) => test.status === 'Passed').length

  function switchTab(event, index) {
    const target = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key]
    if (typeof target !== 'number') return
    event.preventDefault()
    setActive(target)
    event.currentTarget.parentElement.children[target].focus()
  }

  const tabs = [
    ['Preview', 'web', <Preview project={project} />],
    ['Code', 'code', <Code project={project} />],
    [
      'Logs',
      'terminal',
      <section className="panel run">
        <h2>Run log</h2>
        <Log lines={project.logs} />
        <button className="plain" onClick={() => go('progress', project.id)}>
          View all stages <Icon name="arrow" size={16} />
        </button>
      </section>,
    ],
    [
      'Tests',
      'check',
      <section className="panel test-results">
        <h2>Test results</h2>
        {tests.length ? (
          <ul>
            {tests.map((test) => (
              <li key={test.name}>
                {test.name}
                <span className={'status ' + test.status}>{test.status}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p>No test results available.</p>
        )}
      </section>,
    ],
  ]

  return (
    <>
      <Heading project={project} go={go} />
      <div className="result-summary">
        {project.status && <Status status={project.status} />}
        {tests.length > 0 && (
          <span>
            {passed}/{tests.length} tests passed
          </span>
        )}
        {project.attempts > 0 && (
          <span>
            {project.attempts} {project.attempts === 1 ? 'correction' : 'corrections'}
          </span>
        )}
      </div>
      <div role="tablist" aria-label="Project results" className="result-tabs">
        {tabs.map(([name, icon], i) => (
          <button
            role="tab"
            id={'tab-' + name}
            key={name}
            aria-controls={'panel-' + name}
            aria-selected={active === i}
            tabIndex={active === i ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={(event) => switchTab(event, i)}
          >
            <Icon name={icon} size={17} />
            {name}
          </button>
        ))}
      </div>
      {tabs.map(([name, , panel], i) => (
        <div
          role="tabpanel"
          key={name}
          id={'panel-' + name}
          aria-labelledby={'tab-' + name}
          hidden={active !== i}
          tabIndex={0}
        >
          {panel}
        </div>
      ))}
    </>
  )
}
