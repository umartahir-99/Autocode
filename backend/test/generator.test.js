import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { mkdtemp, readFile, readdir, realpath, rm, symlink, unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, posix } from 'node:path'
import test from 'node:test'
import { format } from 'prettier'
import { createInference } from '../src/inference.js'
import { generateProject, renderProject } from '../src/generator/index.js'
import { inventory, writeProject } from '../src/generator/workspace.js'
import request from '../../shared/examples/web.request.json' with { type: 'json' }
import success from '../../shared/examples/web.success.json' with { type: 'json' }
import mobile from '../../shared/examples/mobile.request.json' with { type: 'json' }
import snapshot from './generator.snapshot.json' with { type: 'json' }

const analyze = createInference({ provider: 'mock' })

test('mock to MERN matches the reviewed manifest and is independent of ordering', async () => {
  const { response } = await analyze(request)
  const files = await renderProject(request, response)
  assert.deepEqual(inventory(files), snapshot)
  assert.match(files['README.md'], /UNVALIDATED/)
  for (const array of Object.values(response.specification)) {
    if (Array.isArray(array)) array.reverse()
  }
  response.specification.database_schemas[0].fields.reverse()
  response.specification.ui_components[0].bindings.reverse()
  response.specification.api_specifications[1].inputs.reverse()
  assert.deepEqual(await renderProject(request, response), files)
})

test('parse every generated source as data and resolve imports without loading any module', async () => {
  const files = await renderProject(request, success)
  const parsers = {
    '.js': 'babel',
    '.jsx': 'babel',
    '.css': 'css',
    '.html': 'html',
    '.md': 'markdown',
  }
  for (const [path, source] of Object.entries(files)) {
    const extension = posix.extname(path)
    if (extension === '.json') JSON.parse(source)
    else await format(source, { parser: parsers[extension] })
    if (!['.js', '.jsx'].includes(extension)) continue
    const pkg = JSON.parse(files[path.split('/')[0] + '/package.json'])
    for (const [, name] of source.matchAll(/^(?:import .*? from |import )['"]([^'"]+)['"]/gm)) {
      if (name.startsWith('node:')) continue
      if (name.startsWith('.')) assert.ok(files[posix.join(posix.dirname(path), name)], name)
      else assert.match(pkg.dependencies[name.split('/')[0]], /^\d+\.\d+\.\d+$/)
    }
    assert.doesNotMatch(source, /child_process|\.listen\(|\.connect\(|fetch\(|process\.env|eval\(/)
  }
  assert.match(files['frontend/index.html'], /src="\.\/src\/main.jsx"/)
})

test('UI calls, authorization, controllers and model constraints match the validated contract', async () => {
  const files = await renderProject(request, success)
  const contract = JSON.parse(files['shared/contract.json'])
  const ui = files['frontend/src/main.jsx'] + files['frontend/src/Tasks.jsx']
  const calls = new Set([...ui.matchAll(/call\('(\w+)'/g)].map((match) => match[1]))
  assert.deepEqual(calls, new Set(Object.keys(contract.operations)))
  for (const { id, inputs, ...rest } of success.specification.api_specifications) {
    assert.deepEqual(contract.operations[id], { ...rest, inputs: [...inputs].sort() })
    if (rest.authorization === 'owner') assert.ok(files['backend/tasks.js'].includes(id + ':'))
    else assert.ok(files['backend/auth.js'].includes(id + '('))
  }
  for (const { page, form_fields, bindings } of success.specification.ui_components) {
    assert.deepEqual(contract.screens[page], {
      fields: [...form_fields].sort(),
      bindings: [...bindings].sort(),
    })
  }
  assert.match(files['backend/app.js'], /auth\.owner\(token\)/)
  assert.match(files['backend/app.js'], /operation.method.toLowerCase\(\).*operation.path/)
  assert.match(files['backend/models.js'], /ownerId: .*ref: "User".*immutable: true/)
  assert.match(files['backend/models.js'], /passwordHash: .*select: false/)
  assert.ok(files['backend/models.js'].includes('maxlength: ' + contract.titleLimit))
  assert.match(ui, /maxLength=\{contract.titleLimit\}/)
  assert.equal(files['backend/tasks.js'].match(/_id: id, ownerId/g).length, 3)
})

test('invalid input, model errors and unsafe or inconsistent output fail before rendering', async () => {
  await assert.rejects(generateProject(request, { provider: 'real', response: success }), {
    code: 'INVALID_INPUT',
  })
  const tampered = structuredClone(success)
  tampered.specification.database_schemas[1].fields[0].name = 'untrusted()'
  const { response } = await analyze(mobile)
  for (const [input, result] of [
    [mobile, success],
    [mobile, response],
    [request, tampered],
    [request, null],
    [{ ...request, requirements: ' ' }, success],
    [request, { ...success, path: '../file' }],
    [request, { ...success, schema_version: 'unknown' }],
  ])
    await assert.rejects(renderProject(input, result), { code: 'INVALID_INPUT' })
  const privateText = '<script>private request</script>'
  const files = await renderProject({ ...request, requirements: privateText }, success)
  assert.ok(!JSON.stringify(files).includes(privateText))
})

async function temporary(t) {
  const dir = await mkdtemp(join(await realpath(tmpdir()), 'autocode-generator-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  return dir
}

test('reject traversal, reserved names and path collisions without creating a job', async (t) => {
  const root = await temporary(t)
  for (const path of [
    '../file',
    '/absolute',
    'C:/file',
    'a\\file',
    'CON.txt',
    '.env',
    'a//b',
    'a./b',
  ]) {
    await assert.rejects(writeProject(root, randomUUID(), { [path]: 'data' }), {
      code: 'INVALID_INPUT',
    })
  }
  for (const files of [{}, { a: '1', A: '2' }, { A: '1', 'a/b': '2' }])
    await assert.rejects(writeProject(root, randomUUID(), files), { code: 'INVALID_INPUT' })
  await assert.rejects(writeProject(root, '../job', { file: 'data' }), { code: 'INVALID_INPUT' })
  assert.deepEqual(await readdir(root), [])
})

test('a redirected workspace cannot write into another directory', async (t) => {
  const root = await temporary(t)
  const outside = await temporary(t)
  const link = join(root, 'workspace')
  await symlink(outside, link, 'junction')
  try {
    await assert.rejects(writeProject(root, randomUUID(), { file: 'data' }), {
      code: 'INVALID_INPUT',
    })
    assert.deepEqual(await readdir(outside), [])
  } finally {
    await unlink(link)
  }
})

test('concurrent jobs are isolated, never overwrite and match the recorded file bytes', async (t) => {
  const root = await temporary(t)
  const job = randomUUID()
  const files = await renderProject(request, success)
  const [first, second] = await Promise.all([
    writeProject(root, job, files, 'mock'),
    writeProject(root, randomUUID(), { 'README.md': 'separate' }),
  ])
  assert.notEqual(first.project, second.project)
  assert.deepEqual(await readdir(second.project), ['README.md'])
  await assert.rejects(writeProject(root, job, { 'README.md': 'overwrite' }), { code: 'EEXIST' })
  const manifest = JSON.parse(await readFile(join(first.project, '..', 'manifest.json'), 'utf8'))
  assert.deepEqual(manifest, { provider: 'mock', status: 'unvalidated', files: snapshot })
  for (const { path, size, checksum } of manifest.files) {
    const bytes = await readFile(join(first.project, path))
    assert.equal(bytes.length, size)
    assert.equal(createHash('sha256').update(bytes).digest('hex'), checksum)
  }
})
