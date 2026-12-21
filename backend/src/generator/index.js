import { randomUUID } from 'node:crypto'
import { lstat, readFile, realpath } from 'node:fs/promises'
import { URL, fileURLToPath } from 'node:url'
import { requestError, responseError } from '../specification.js'
import { check } from '../validation.js'
import { writeProject } from './workspace.js'

const base = fileURLToPath(new URL('../../../', import.meta.url))
const templates = [
  'README.md',
  'backend/auth.js',
  'backend/app.js',
  'backend/tasks.js',
  'backend/task-checks.js',
  'frontend/index.html',
  'frontend/src/main.jsx',
  'frontend/src/Tasks.jsx',
  'frontend/src/index.css',
]

const json = (value) => JSON.stringify(value, null, 2) + '\n'
const sorted = (items, key) => [...items].sort((a, b) => (a[key] < b[key] ? -1 : 1))

function packages() {
  const common = { private: true, type: 'module' }
  return {
    'backend/package.json': json({
      ...common,
      name: 'task-api',
      scripts: { test: 'node --test task-checks.js' },
      dependencies: { express: '5.3.0', mongoose: '9.13.5' },
    }),
    'frontend/package.json': json({
      ...common,
      name: 'task-ui',
      scripts: { build: 'vite build' },
      dependencies: { react: '19.2.8', 'react-dom': '19.2.8' },
      devDependencies: { vite: '8.3.2' },
      overrides: { vite: { rolldown: '1.2.12' } },
    }),
  }
}

function contract(spec, version) {
  const operations = {}
  for (const op of sorted(spec.api_specifications, 'id')) {
    operations[op.id] = {
      method: op.method,
      path: op.path,
      inputs: [...op.inputs].sort(),
      authorization: op.authorization,
      output: op.output,
    }
  }
  const screens = {}
  for (const screen of sorted(spec.ui_components, 'page')) {
    screens[screen.page] = {
      fields: [...screen.form_fields].sort(),
      bindings: [...screen.bindings].sort(),
    }
  }
  return json({
    version,
    titleLimit: spec.validation_rules.title_max_length,
    operations,
    screens,
    tests: [...spec.test_expectations].sort(),
  })
}

function models(spec) {
  const types = { string: 'String', boolean: 'Boolean', reference: 'Schema.Types.ObjectId' }
  const lines = ["import { Schema } from 'mongoose'", '', 'export function models(connection) {']
  const tables = sorted(spec.database_schemas, 'entity')
  for (const table of tables) {
    lines.push('  const ' + table.entity + 'Schema = new Schema({')
    for (const field of sorted(table.fields, 'name')) {
      const options = ['type: ' + types[field.type], 'required: true']
      if (field.type === 'string') options.push('trim: true')
      if (field.unique) options.push('unique: true', 'lowercase: true')
      if (field.references)
        options.push('ref: ' + JSON.stringify(field.references), 'immutable: true', 'index: true')
      if (field.max_length) options.push('maxlength: ' + field.max_length)
      if (field.default === false) options.push('default: false')
      lines.push('    ' + field.name + ': { ' + options.join(', ') + ' },')
    }
    if (table.entity === 'User') {
      lines.push('    passwordHash: { type: String, required: true, select: false },')
    }
    lines.push('  }, { timestamps: true, strict: "throw" })')
  }
  lines.push('  return {')
  for (const { entity } of tables) {
    lines.push('    ' + entity + ': connection.model("' + entity + '", ' + entity + 'Schema),')
  }
  lines.push('  }', '}', '')
  return lines.join('\n')
}

async function template(path) {
  const file = new URL('../../templates/task/' + path + '.tpl', import.meta.url)
  check(
    (await lstat(file)).isFile() && (await realpath(file)) === fileURLToPath(file),
    'Unsafe template.',
  )
  return [path, (await readFile(file, 'utf8')).replaceAll('\r\n', '\n').trimEnd() + '\n']
}

export async function renderProject(request, response) {
  const error = requestError(request) || responseError(request, response)
  check(!error, error)
  const spec = response.specification
  const generated = {
    ...packages(),
    'shared/contract.json': contract(spec, response.schema_version),
    'backend/models.js': models(spec),
  }
  return { ...generated, ...Object.fromEntries(await Promise.all(templates.map(template))) }
}

export async function generateProject(request, { provider, response }, jobId = randomUUID()) {
  check(provider === 'mock', 'Only offline mock generation is enabled.')
  const files = await renderProject(request, response)
  return writeProject(base, jobId, files, provider)
}
