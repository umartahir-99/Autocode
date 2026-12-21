// Container entry point. The host passes verified bytes only, never a path or command.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import process from 'node:process'
import { setTimeout } from 'node:timers/promises'

function stage(name, action) {
  try {
    action()
    process.stdout.write(name + ':ok\n')
  } catch {
    process.stdout.write(name + ':failed\n')
    process.exit(1)
  }
}

function command(cwd, executable, args) {
  const result = spawnSync(executable, args, {
    cwd,
    stdio: 'ignore',
    env: {
      PATH: '/usr/local/bin:/usr/bin:/bin',
      HOME: '/tmp',
      NODE_ENV: 'test',
      npm_config_offline: 'true',
      npm_config_ignore_scripts: 'true',
      npm_config_audit: 'false',
    },
  })
  if (result.status !== 0 || result.error) throw new Error('COMMAND_FAILED')
}

const scenario = process.argv[2]
if (
  process.cwd() !== '/work' ||
  process.getuid?.() !== 1000 ||
  !existsSync('/.dockerenv') ||
  existsSync('/var/run/docker.sock') ||
  !['sample', 'broken', 'stall'].includes(scenario)
)
  process.exit(2)

stage('syntax', () => {
  const files = JSON.parse(readFileSync(0, 'utf8'))
  const expected = JSON.parse(readFileSync('/opt/worker/snapshot.json', 'utf8'))
  for (const { path, checksum } of expected) {
    const source = files[path]
    if (createHash('sha256').update(source).digest('hex') !== checksum)
      throw new Error('INVALID_SOURCE')
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, source, { flag: 'wx' })
    if (path.endsWith('.js')) command('/work', process.execPath, ['--check', path])
  }
  for (const folder of ['frontend', 'backend']) {
    symlinkSync('/opt/' + folder + '/node_modules', folder + '/node_modules', 'dir')
  }
})

if (scenario === 'stall') await setTimeout(60000)
if (scenario === 'broken') writeFileSync('frontend/src/main.jsx', 'export const broken = ;')
stage('build', () => {
  command('frontend', '/usr/local/bin/npm', ['run', 'build'])
  if (!existsSync('frontend/dist/index.html')) throw new Error('NO_BUILD')
})
stage('test', () => command('backend', '/usr/local/bin/npm', ['run', 'test']))
stage('integration', () => command('backend', process.execPath, ['/opt/worker/integration.mjs']))
