import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Empty, Icon, ProjectHeading, RunLog, Status } from '../components/UI.jsx'
import { pagePath } from '../routes.js'
import { platforms } from '../projects.js'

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

export default function Results({ project }) {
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
        <RunLog lines={project.logs} />
        <Link className="plain" to={pagePath('progress', project.id)}>
          View all stages <Icon name="arrow" size={16} />
        </Link>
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
      <ProjectHeading project={project} />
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
