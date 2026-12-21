import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import test from 'node:test'
import { pathToFileURL, URL } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { HashRouter, MemoryRouter, createMemoryRouter, RouterProvider } from 'react-router-dom'
import react from '@vitejs/plugin-react'
import { build } from 'vite'
import { clearStoredSession, readStoredSession, signIn, storeSession } from '../src/api.js'
import { pagePath, workspacePath } from '../src/routes.js'
import { platforms } from '../src/projects.js'
import messages from '../../shared/inference-errors.json' with { type: 'json' }

const web = {
  id: '1',
  name: 'Sprint board',
  platform: platforms[0],
  status: 'Completed',
  start: 3000,
}
const mobile = {
  id: '2',
  name: 'Reading room',
  platform: platforms[1],
  status: 'Completed',
  start: 2000,
  files: { 'App.jsx': 'import { Text } from "react-native"\n<Text>Title</Text>' },
  logs: ['Missing import detected'],
  attempts: 1,
}
const failed = {
  id: '3',
  name: 'Field notes',
  platform: platforms[0],
  status: 'Failed',
  start: 1000,
  steps: [
    { name: 'Analyze', status: 'Completed' },
    { name: 'Build', status: 'Failed' },
  ],
  error: 'Build stopped',
  logs: ['Check dependencies'],
}
const projects = [web, mobile, failed]
const renderRouter = (Router, props) => renderToStaticMarkup(createElement(Router, props))
const render = (Page, props) => renderRouter(MemoryRouter, { children: createElement(Page, props) })

test('login resumes only recognized workspace routes', () => {
  for (const path of [
    '/dashboard',
    '/projects',
    '/projects/1',
    '/new',
    '/progress/1',
    '/result/2',
  ]) {
    assert.equal(workspacePath(path), path)
  }
  for (const path of [null, '/', '/login', '/register', '/missing', '//other', 'https://other']) {
    assert.equal(workspacePath(path), null)
  }
})

async function compileScreens(t, development = false) {
  const outDir = mkdtempSync(new URL('../node_modules/.screen-tests-', import.meta.url))
  t.after(() => rmSync(outDir, { recursive: true, force: true }))

  await build({
    configFile: false,
    define: { 'import.meta.env.DEV': JSON.stringify(development) },
    plugins: [react()],
    logLevel: 'error',
    build: {
      ssr: true,
      outDir,
      emptyOutDir: false,
      rolldownOptions: {
        input: {
          App: 'src/App.jsx',
          Login: 'src/pages/Login.jsx',
          Register: 'src/pages/Register.jsx',
          NewProject: 'src/pages/NewProject.jsx',
          Project: 'src/pages/Project.jsx',
          Dashboard: 'src/pages/Dashboard.jsx',
          Projects: 'src/pages/Projects.jsx',
          Progress: 'src/pages/Progress.jsx',
          Results: 'src/pages/Results.jsx',
        },
        output: { entryFileNames: '[name].mjs' },
      },
    },
  })
  return (name) => import(pathToFileURL(outDir + '/' + name + '.mjs'))
}

function mockTab(t) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  const values = new Map()
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    },
  })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'sessionStorage', original)
    else delete globalThis.sessionStorage
  })
  return values
}

const identity = { id: '1', name: 'Ada', email: 'ada@example.test' }
const token = 't'.repeat(32)

test('development reloads retain the protected route and the original login deadline', async (t) => {
  const screens = await compileScreens(t, true)
  const { default: App } = await screens('App')
  const tab = mockTab(t)
  const now = Date.now()
  const clock = t.mock.method(Date, 'now', () => now)
  const request = t.mock.method(globalThis, 'fetch', () =>
    globalThis.Response.json({ data: { user: identity, token } }),
  )
  const session = await signIn({ email: identity.email, password: 'test only' })
  storeSession({ ...session, password: 'private', user: { ...identity, passwordHash: 'private' } })
  assert.deepEqual(JSON.parse([...tab.values()][0]), session)
  const reload = (path) =>
    renderRouter(MemoryRouter, { initialEntries: [path], children: createElement(App) })
  clock.mock.mockImplementation(() => now + 3599000)
  for (const path of ['/dashboard', '/projects', '/projects/1', '/new']) {
    const html = reload(path)
    assert.match(html, /Ada/)
    assert.match(html, /Sign out/)
    assert.doesNotMatch(html, /Sign in to AutoCode/)
  }
  assert.equal(readStoredSession().expiresAt, session.expiresAt)
  assert.equal(request.mock.callCount(), 1)
  clock.mock.mockImplementation(() => session.expiresAt)
  assert.doesNotMatch(reload('/new'), /Ada|New project|Sign out/)
  assert.equal(tab.size, 0)
  clock.mock.mockImplementation(() => now)
  storeSession(session)
  clearStoredSession()
  assert.doesNotMatch(reload('/projects'), /Ada|My projects|Sign out/)
})

test('invalid and inaccessible tab storage leave the app signed out', (t) => {
  const tab = mockTab(t)
  const session = { user: identity, token, expiresAt: Date.now() + 30000 }
  storeSession(session)
  const key = [...tab.keys()][0]
  for (const invalid of [
    '{',
    'null',
    JSON.stringify({ ...session, token: 'bad' }),
    JSON.stringify({ ...session, expiresAt: 'never' }),
    JSON.stringify({ ...session, expiresAt: Date.now() + 7200000 }),
  ]) {
    tab.set(key, invalid)
    assert.equal(readStoredSession(), null)
    assert.equal(tab.size, 0)
  }
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    get() {
      throw new Error('Storage blocked')
    },
  })
  assert.doesNotThrow(() => storeSession(session))
  assert.equal(readStoredSession(), null)
  assert.doesNotThrow(clearStoredSession)
})

test('the production components render offline', async (t) => {
  const screens = await compileScreens(t)
  const { default: App } = await screens('App')
  // Supply only the window fields HashRouter reads on the initial render.
  function renderHash(hash, props) {
    const window = {
      location: { hash, href: 'file:///autocode/index.html' + hash, origin: 'null' },
      history: { state: { idx: 0 } },
      document: { querySelector: () => null },
    }
    return renderRouter(HashRouter, { window, children: createElement(App, props) })
  }
  const { default: Login } = await screens('Login')
  const { default: Register } = await screens('Register')
  const { default: NewProject, ProjectForm } = await screens('NewProject')
  const { default: Project } = await screens('Project')
  const { default: Dashboard } = await screens('Dashboard')
  const { default: Projects } = await screens('Projects')
  const { default: Progress } = await screens('Progress')
  const { default: Results } = await screens('Results')
  await t.test('the offline preview ignores a development session', (t) => {
    mockTab(t)
    storeSession({ user: identity, token, expiresAt: Date.now() + 30000 })
    assert.doesNotMatch(renderHash('#/dashboard'), /Ada|Sign out/)
    assert.equal(readStoredSession().token, token)
  })
  await t.test('landing offers a workspace without fabricated results', () => {
    const html = renderHash('')
    assert.match(html, /From requirements to/)
    assert.match(html, /Open workspace/)
    assert.doesNotMatch(html, /Choose an example|List\.jsx|build passed|8\/8/i)
    assert.doesNotMatch(html, /<iframe|https?:\/\//)
  })
  await t.test('all nine hash links open the expected screens and generate the same paths', () => {
    for (const [page, id, path, heading] of [
      ['home', undefined, '/', 'From requirements to'],
      ['login', undefined, '/login', 'Sign in to AutoCode'],
      ['register', undefined, '/register', 'Create your account'],
      ['dashboard', undefined, '/dashboard', 'Dashboard'],
      ['projects', undefined, '/projects', 'My projects'],
      ['project', '1', '/projects/1', 'Sprint board'],
      ['new', undefined, '/new', 'New project'],
      ['progress', '3', '/progress/3', 'Field notes'],
      ['result', '1', '/result/1', 'Sprint board'],
    ]) {
      assert.equal(pagePath(page, id), path)
      const html = renderHash('#' + path, { projects })
      assert.ok(html.includes('>' + heading), path)
      assert.equal(html.match(/<h1\b/g)?.length, 1, path)
      assert.equal(html.match(/<main\b/g)?.length, 1, path)
    }
    assert.match(renderHash('#/progress/3', { projects }), /Generation progress/)
    assert.match(renderHash('#/result/1', { projects }), /Web preview/)
    assert.match(renderHash('#/result/2', { projects }), /Mobile preview/)
    assert.doesNotMatch(renderHash('#/result/3', { projects }), /role="tablist"/)
  })
  await t.test(
    'default routes contain no seed records, credentials, demo controls or fabricated results',
    () => {
      for (const hash of [
        '#/',
        '#/login',
        '#/register',
        '#/dashboard',
        '#/projects',
        '#/new',
        '#/result/1',
        '#/progress/3',
      ]) {
        const html = renderHash(hash)
        assert.doesNotMatch(
          html,
          /demo|simulated|mockup|sample files|guest|8\/8|build passed|Retry with correction/i,
        )
        assert.doesNotMatch(
          html,
          /Sprint board|Reading room|Field notes|Team tasks|Book shelf|Daily journal/,
        )
      }
      for (const id of [1, 2, 3, 4, 5, 6]) {
        for (const route of ['progress', 'result']) {
          const html = renderHash('#/' + route + '/' + id)
          assert.match(html, /Project unavailable/)
          assert.doesNotMatch(html, /role="tablist"|<code>|<progress/)
        }
      }
    },
  )
  await t.test('pages expose navigation as links and keep their own controls', () => {
    const home = renderHash('#/')
    for (const target of ['login', 'register', 'dashboard']) {
      assert.ok(home.includes('href="#/' + target + '"'))
    }
    assert.match(renderHash('#/login'), /href="#\/register"/)
    assert.match(renderHash('#/register'), /href="#\/login"/)
    const dashboard = renderHash('#/dashboard', { projects })
    const list = renderHash('#/projects', { projects })
    assert.match(dashboard, /Recent projects/)
    assert.doesNotMatch(dashboard, /Search projects/)
    assert.match(list, /Search projects/)
    assert.doesNotMatch(list, /Recent projects/)
    for (const html of [dashboard, list]) {
      assert.match(html, /href="#\/new"/)
      assert.match(html, /href="#\/result\/1"/)
      assert.match(html, /href="#\/progress\/3"/)
    }
    assert.match(renderHash('#/progress/1', { projects }), /href="#\/result\/1"/)
    assert.match(renderHash('#/result/1', { projects }), /href="#\/progress\/1"/)
  })
  await t.test('workspace navigation uses fragment links with one current page', () => {
    for (const path of ['dashboard', 'projects', 'projects/1', 'new']) {
      const html = renderHash('#/' + path)
      assert.doesNotMatch(html, /api-status|Check API again/)
      for (const link of ['dashboard', 'projects', 'new']) {
        const anchor = html.match(new RegExp('<a [^>]*href="#/' + link + '"[^>]*>'))[0]
        assert.equal(anchor.includes('aria-current="page"'), link === path.split('/')[0])
      }
    }
  })
  await t.test('expired project IDs and unknown screens have recovery actions', () => {
    for (const hash of ['#/progress/999', '#/result/missing', '#/result/7']) {
      const html = renderHash(hash)
      assert.match(html, /Project unavailable/)
      assert.match(html, /Back to projects/)
      assert.doesNotMatch(html, /Simulated build passed/)
    }
    for (const hash of ['#/missing', '#/result', '#/progress/3/extra']) {
      assert.match(renderHash(hash), /Back to home/)
    }
  })
  await t.test('in-memory Back and Forward revisit the expected screens', async () => {
    const router = createMemoryRouter([{ path: '*', element: createElement(App) }], {
      initialEntries: ['/dashboard'],
    })
    const view = () => renderRouter(RouterProvider, { router })
    try {
      assert.match(view(), /Recent projects/)
      await router.navigate(pagePath('projects'))
      await router.navigate(pagePath('result', '2'))
      assert.match(view(), /Project unavailable/)
      await router.navigate(-1)
      assert.match(view(), /Search projects/)
      await router.navigate(-1)
      assert.match(view(), /Recent projects/)
      await router.navigate(1)
      await router.navigate(1)
      assert.match(view(), /Project unavailable/)
    } finally {
      router.dispose()
    }
  })
  await t.test('registration enables submission only when a handler is available', () => {
    const html = render(Register, { onSubmit: () => {} })
    assert.match(html, /Use a test email/)
    assert.match(html, /type="submit">Sign up/)
    assert.doesNotMatch(html, /disabled|currently unavailable|Account created/)
    for (const route of ['register', 'login']) {
      assert.match(renderHash('#/' + route), /<fieldset disabled/)
    }
  })
  await t.test('sign-in distinguishes session expiry and failed logout', () => {
    const login = (notice) => render(Login, { onSubmit: () => {}, notice })
    assert.match(login(), /current-password/)
    assert.match(login(), /Your session lasts up to one hour/)
    assert.doesNotMatch(login(), /disabled|Display name/)
    assert.match(login('expired'), /Your session expired/)
    assert.match(login('signed-out'), /You’re signed out/)
    assert.match(login('unconfirmed'), /role="alert".+server session may remain active/)
  })
  await t.test('offline account forms are disabled and retain labels', () => {
    for (const register of [true, false]) {
      const html = render(register ? Register : Login)
      assert.match(html, /currently unavailable/)
      assert.match(html, /<fieldset disabled/)
      assert.match(html, /type="submit" disabled/)
      assert.ok(html.includes(register ? 'Create your account' : 'Sign in to AutoCode'))
      assert.match(html, /type="submit"[^>]*>Sign (up|in)<\/button>/)
      assert.ok(html.includes(register ? 'Already have an account?' : 'New to AutoCode?'))
      assert.match(html, /type="password"[^>]*placeholder="At least 8 characters"/)
      assert.doesNotMatch(html, /Continue as guest|demo account|Demo password/i)
      assert.equal((html.match(/<input /g) || []).length, register ? 3 : 2)
      assert.doesNotMatch(html, /action=|name="password"/)
      for (const id of register ? ['name', 'email', 'password'] : ['email', 'password']) {
        assert.ok(html.includes('for="' + id + '"') && html.includes('id="' + id + '"'))
      }
    }
  })
  await t.test('new project asks only for a name, platform and description', () => {
    const html = render(NewProject)
    assert.match(html, /type="submit"[^>]*disabled/)
    assert.match(html, /Project creation is currently unavailable/)
    assert.match(html, /for="name">Project name</)
    assert.match(html, /<legend>Target platform<\/legend>/)
    assert.match(html, /MERN Web/)
    assert.match(html, /React Native Mobile/)
    assert.match(html, /for="requirements">Project description</)
    assert.deepEqual(html.match(/<(?:input|select|textarea|button)\b/g), [
      '<input',
      '<input',
      '<input',
      '<textarea',
      '<button',
    ])
    assert.equal(html.match(/type="radio"/g)?.length, 2)
    assert.match(html, /type="submit"[^>]*>Create project/)
    assert.doesNotMatch(html, /Simulated outcome|sample requirements|Source example|notice|counter/)
  })
  await t.test('create and edit share fields and only enable saving with a handler', () => {
    const onSave = () => {}
    const create = render(NewProject, { onSave })
    assert.doesNotMatch(create, /disabled|currently unavailable/)
    assert.match(create, /Create project/)
    const project = { ...mobile, requirements: 'Read <notes>' }
    const edit = render(ProjectForm, { project, onSave, onCancel: () => {} })
    assert.match(edit, /value="Reading room"/)
    assert.match(edit, /checked=""[^>]*\/><svg[^>]*.*React Native Mobile/)
    assert.match(edit, /Read &lt;notes&gt;/)
    assert.match(edit, /Cancel.*Save changes/)
    assert.doesNotMatch(edit, /Create project|disabled/)
  })
  await t.test('project details distinguish loading, failure, missing and owned records', () => {
    assert.match(render(Project, { loading: true }), /Loading project/)
    assert.match(render(Project, { onRetry: () => {} }), /Try again/)
    assert.match(render(Project), /Project unavailable/)
    const project = {
      ...web,
      status: 'Draft',
      requirements: '<script>private</script>',
      updatedAt: '2026-12-16T12:00:00Z',
    }
    const html = render(Project, { project, onSave: () => {} })
    assert.match(html, /Sprint board.*Edit project.*Draft.*MERN Web/)
    assert.match(html, /&lt;script&gt;private&lt;\/script&gt;/)
    assert.match(html, /Last updated/)
    assert.doesNotMatch(html, /<script>|<progress|Generate app/)
  })
  await t.test('deletion requires a named confirmation and offers cancellation first', () => {
    const html = render(Projects, { projects, remove: () => {} })
    assert.match(html, /aria-label="Delete Sprint board"/)
    assert.match(
      html,
      /<dialog[^>]*aria-labelledby="confirm-title"[^>]*aria-describedby="delete-warning"/,
    )
    assert.match(html, /permanently removes.*Cancel.*Delete project/)
    assert.doesNotMatch(render(Projects, { projects }), /<dialog|aria-label="Delete /)
  })
  await t.test('dashboard starts empty with zero counters and no artificial loading delay', () => {
    const html = renderHash('#/dashboard')
    assert.equal(html.match(/<strong>0<\/strong>/g)?.length, 4)
    assert.match(html, /No projects yet/)
    assert.doesNotMatch(html, /Loading|<table/)
    assert.match(renderHash('#/projects'), /No projects yet/)
    assert.match(render(Projects, { loading: true }), /Loading projects/)
  })
  await t.test('loading and retry states never suggest an empty account', () => {
    for (const Page of [Dashboard, Projects]) {
      const loading = render(Page, { loading: true })
      assert.match(loading, /Loading projects/)
      const failed = render(Page, { onRetry: () => {} })
      assert.match(failed, /role="alert".*Try again/)
      assert.doesNotMatch(loading + failed, /No projects yet|class="stats"|<table/)
    }
  })
  await t.test('owned summaries open project details and leave deletion to My projects', () => {
    const draft = { ...web, status: 'Draft', createdAt: '2026-12-16T12:00:00Z' }
    const props = { projects: [draft], summaryOnly: true }
    for (const Page of [Dashboard, Projects]) {
      const html = render(Page, props)
      assert.match(html, /<th>Created<\/th>/)
      assert.match(html, /Dec .*Draft/)
      assert.match(html, /href="\/projects\/1"/)
      assert.doesNotMatch(html, /Last run|Delete |#\/(progress|result)\//)
    }
    assert.match(render(Projects, props), /<option value="Draft">Draft/)
    assert.match(render(Projects, { ...props, remove: () => {} }), /Delete Sprint board/)
    assert.match(renderHash('#/projects/missing'), /Project unavailable/)
    assert.match(render(Dashboard, props), /<strong>1<\/strong>/)
  })
  await t.test('dashboard totals come only from supplied projects', () => {
    const html = render(Dashboard, { projects })
    assert.deepEqual(
      Array.from(html.matchAll(/<strong>(\d+)<\/strong>/g), (m) => Number(m[1])),
      [3, 2, 0, 1],
    )
  })
  await t.test('dashboard limits recent rows without dropping totals or exposing deletion', () => {
    const projects = Array.from({ length: 6 }, (_, i) => ({
      ...web,
      id: String(i),
      name: 'Item ' + i,
    }))
    const html = render(Dashboard, { projects, remove: () => {} })
    assert.match(html, /<strong>6<\/strong>/)
    assert.equal(html.match(/class="project-name"/g)?.length, 5)
    assert.doesNotMatch(html, /Item 5|Delete project/)
    assert.match(render(Projects, { projects, remove: () => {} }), /Delete Item 5/)
  })
  await t.test('missing projects offer a focusable page heading and a way back', () => {
    for (const page of ['progress', 'result']) {
      const html = renderHash('#/' + page + '/missing')
      assert.match(html, /<h1 tabIndex="-1">Project unavailable<\/h1>/i)
      assert.match(html, /Back to projects/)
      assert.doesNotMatch(html, /Simulated build passed|Project results|Generation progress/)
    }
  })
  await t.test('results stay unavailable during a run and after failure', () => {
    const running = { ...web, status: 'Running' }
    for (const project of [running, failed]) {
      const html = renderHash('#/result/' + project.id, { projects: [project] })
      assert.match(html, /Generation progress/)
      assert.doesNotMatch(html, /role="tablist"|Simulated build passed|View project results/)
    }
    const project = web
    assert.match(
      renderHash('#/progress/' + project.id, { projects: [project] }),
      /View project results/,
    )
    assert.match(renderHash('#/result/' + project.id, { projects: [project] }), /role="tablist"/)
  })
  await t.test('failed run offers retry only when a handler is supplied', () => {
    const html = render(Progress, { project: failed })
    assert.match(html, /<progress [^>]*value="1"[^>]*max="2"/)
    assert.match(html, /Check dependencies/)
    assert.match(html, /role="alert">Build stopped/)
    assert.doesNotMatch(html, /Retry/)
    assert.match(render(Progress, { project: failed, retry: () => {} }), /Retry/)
    assert.doesNotMatch(html, /View project results/)
  })
  await t.test('specification failures show safe alerts without provider diagnostics', () => {
    for (const [code, message] of Object.entries(messages)) {
      const error = { code, message: 'private details', request_id: 'private id' }
      const html = render(Progress, { project: { ...failed, error } })
      assert.ok(html.includes('role="alert">' + message))
      assert.doesNotMatch(html, /private|View project results/)
    }
    const error = { code: 'other', message: 'private' }
    const html = render(Progress, { project: { ...failed, error } })
    assert.match(html, /role="alert">Generation stopped/)
    assert.doesNotMatch(html, /private/)
  })
  await t.test('completed projects retain the four result tabs without invented data', () => {
    const html = render(Results, { project: web })
    assert.equal(html.match(/role="tab"/g)?.length, 4)
    assert.equal(html.match(/role="tabpanel"/g)?.length, 4)
    for (const name of ['Preview', 'Code', 'Logs', 'Tests']) {
      const tab = html.match(new RegExp('<button role="tab" id="tab-' + name + '"[^>]*>'))[0]
      const panel = html.match(new RegExp('<div role="tabpanel" id="panel-' + name + '"[^>]*>'))[0]
      assert.ok(tab.includes('aria-controls="panel-' + name + '"'))
      assert.ok(panel.includes('aria-labelledby="tab-' + name + '"'))
      assert.ok(tab.includes('aria-selected="' + (name === 'Preview') + '"'))
      assert.equal(panel.includes('hidden'), name !== 'Preview')
    }
    assert.match(html, /Web preview/)
    assert.match(html, /Preview unavailable/)
    assert.match(html, /Run log/)
    assert.match(html, /No test results available/)
    assert.doesNotMatch(html, /sample|simulated|8\/8|build passed/i)
    assert.doesNotMatch(html, /<iframe|<script|<object|<embed|srcDoc/)
  })
  await t.test('missing artifacts remain empty and failing checks are counted accurately', () => {
    const project = {
      ...web,
      logs: [],
      files: {},
      tests: [
        { name: 'First', status: 'Passed' },
        { name: 'Second', status: 'Failed' },
      ],
    }
    const html = render(Results, { project })
    assert.match(html, /No files available/)
    assert.match(html, /No logs available/)
    assert.match(html, /1\/2 tests passed/)
    assert.match(html, /Failed/)
    assert.doesNotMatch(html, /<code>|8\/8/)
  })
  await t.test('mobile source is escaped and read-only', () => {
    const html = render(Results, { project: { ...mobile, name: '<script>test</script>' } })
    assert.match(html, /Mobile preview/)
    assert.match(html, /class="preview-frame phone"/)
    assert.match(html, /Preview unavailable/)
    assert.match(html, /Missing import detected/)
    assert.doesNotMatch(html, /Phone width/)
    assert.match(html, /react-native/)
    assert.match(html, /&lt;Text&gt;Title&lt;\/Text&gt;/)
    assert.match(html, /1 correction/)
    assert.match(html, /Read only/)
    assert.doesNotMatch(html, /<script>|<textarea|contenteditable/)
  })
})
