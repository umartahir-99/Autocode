import { Link } from 'react-router-dom'
import { pages } from '../routes.js'
import { Brand, Icon } from '../components/UI.jsx'

function Stack() {
  return (
    <svg className="stack" viewBox="0 0 220 200" aria-hidden="true">
      <defs>
        <linearGradient id="edge">
          <stop stopColor="#589c44" />
          <stop offset=".49" stopColor="#86d25c" />
          <stop offset=".51" stopColor="#438329" />
          <stop offset="1" stopColor="#275615" />
        </linearGradient>
        <linearGradient id="top" x2=".8" y2="1">
          <stop stopColor="#d4ffa7" />
          <stop offset="1" stopColor="#87dd58" />
        </linearGradient>
        <g id="sheet" stroke="#21480d" strokeWidth="1.6" strokeLinejoin="round">
          <path d="M19 55v13q0 5 8 9l72 38q11 6 22 0l72-38q8-4 8-9V55" fill="url(#edge)" />
          <path
            d="M28 47l70-37q12-6 24 0l70 37q18 9 0 18l-70 37q-12 6-24 0L28 65q-18-9 0-18Z"
            fill="currentColor"
          />
        </g>
      </defs>
      <path d="m14 140 96-51 96 51-96 51z" fill="#61a049" opacity=".14" />
      <use href="#sheet" y="65" color="#efffe6" />
      <use href="#sheet" y="34" color="#d6ffb8" />
      <use href="#sheet" y="3" color="#a8eb7c" />
      <path
        d="M28 50l70-37q12-6 24 0l70 37q18 9 0 18l-70 37q-12 6-24 0L28 68q-18-9 0-18Z"
        fill="url(#top)"
        stroke="#21480d"
        strokeWidth="1.6"
      />
      <g
        transform="matrix(1 .52 -1 .52 110 59)"
        fill="none"
        stroke="currentColor"
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M-17 -12 -29 0 -17 12M17 -12 29 0 17 12M6 -19 -6 19" />
      </g>
    </svg>
  )
}

function Workflow() {
  return (
    <div className="pipeline" role="group" aria-label="Application workflow">
      <div className="sheet request">
        <div className="label">
          <Icon name="file" size={18} />
          Project requirements
        </div>
        <p>Who will use your app? What should they be able to do?</p>
        <div className="targets">
          <span>
            <Icon name="web" size={16} />
            Web
          </span>
          <span>
            <Icon name="mobile" size={16} />
            Mobile
          </span>
        </div>
      </div>
      <div className="wire" aria-hidden="true">
        <Icon name="arrow" size={16} />
      </div>
      <div className="stack-wrap">
        <Stack />
        <span>Specification</span>
      </div>
      <div className="wire" aria-hidden="true">
        <Icon name="arrow" size={16} />
      </div>
      <div className="sheet editor">
        <div className="label">
          <Icon name="folder" size={18} />
          Project workspace
          <span className="dots" />
        </div>
        <ul>
          <li>
            <Icon name="web" size={17} />
            Application preview
          </li>
          <li>
            <Icon name="code" size={17} />
            Source files
          </li>
          <li>
            <Icon name="terminal" size={17} />
            Logs and test results
          </li>
        </ul>
      </div>
    </div>
  )
}

const steps = [
  ['Describe your app', 'Name the project, choose a platform and describe what your users need.'],
  [
    'Define the structure',
    'The specification will map your requirements to screens, data and actions.',
  ],
  [
    'Review the result',
    'Once generation is available, you’ll be able to try your app and inspect its source files.',
  ],
]
const sections = ['How it works', 'Platforms', 'Validation']
export default function Home({ signedIn }) {
  const backToTop = () => window.scrollTo(0, 0)
  function jump(id) {
    const target = document.getElementById(id)
    target.focus({ preventScroll: true })
    target.scrollIntoView()
  }
  return (
    <>
      <header className="mast wrap">
        <Brand onClick={backToTop} />
        <nav aria-label="Product">
          {sections.map((label, i) => (
            <button key={label} onClick={() => jump('section-' + i)}>
              {label}
            </button>
          ))}
        </nav>
        <div className="actions">
          {signedIn ? (
            <Link className="btn dark" to={pages.dashboard.path}>
              Dashboard <Icon name="upRight" size={17} />
            </Link>
          ) : (
            <>
              <Link className="plain" to={pages.login.path}>
                Sign in
              </Link>
              <Link className="btn dark" to={pages.register.path}>
                Sign up <Icon name="upRight" size={17} />
              </Link>
            </>
          )}
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="hero-copy">
            <h1 tabIndex={-1}>
              From requirements to
              <br /> working applications.
            </h1>
            <p>
              Describe your app in plain English and choose a web or mobile platform. Generation and
              testing are in development.
            </p>
            <Link className="btn primary" to={pages.dashboard.path}>
              Open workspace <Icon name="arrow" />
            </Link>
          </div>
          <Workflow />
        </section>
        <div className="wrap info">
          <section id="section-0" tabIndex="-1">
            <h2>How it works</h2>
            <div className="steps">
              {steps.map(([title, text], i) => (
                <div key={title}>
                  <span>0{i + 1}</span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              ))}
            </div>
          </section>
          <section id="section-1" tabIndex="-1" className="split">
            <h2>Platforms</h2>
            <div>
              <h3>
                <Icon name="web" /> MERN web
              </h3>
              <p>Plan a browser-based app with React, Express, Node.js and MongoDB.</p>
              <h3>
                <Icon name="mobile" /> React Native mobile
              </h3>
              <p>
                Choose React Native for a mobile interface designed for touch and smaller screens.
              </p>
            </div>
          </section>
          <section id="section-2" tabIndex="-1" className="split">
            <h2>Validation</h2>
            <div>
              <p>
                Build logs and test reports will show which checks passed, which failed and what
                needs attention.
              </p>
              <Link className="btn dark" to={pages.new.path}>
                New project <Icon name="arrow" />
              </Link>
            </div>
          </section>
        </div>
      </main>
      <footer className="wrap">
        <Brand onClick={backToTop} />
        <button className="plain" onClick={backToTop}>
          Back to top
        </button>
      </footer>
    </>
  )
}
