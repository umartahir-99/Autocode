import process from 'node:process'
import { basename, dirname } from 'node:path'
import { preflight, runSample } from '../src/worker/docker.js'
import { selectProject, verifyManifest } from '../src/worker/isolation.js'

const [mode = 'check', requested] = process.argv.slice(2)
const controller = new globalThis.AbortController()
process.once('SIGINT', () => controller.abort())
process.once('SIGTERM', () => controller.abort())

try {
  const project = await selectProject(requested)
  const id = basename(dirname(project))
  const { provider, files } = await verifyManifest(project)
  const runtime = preflight()
  globalThis.console.log({ id, provider, files, ...runtime })
  if (runtime.status !== 'ready') process.exitCode = 2
  else if (mode === 'verify') {
    for (const [scenario, expected] of [
      ['sample', 'passed'],
      ['broken', 'BUILD_FAILED'],
      ['stall', 'TIMEOUT'],
    ]) {
      const result = await runSample(id, { scenario, signal: controller.signal })
      globalThis.console.log({ scenario, ...result })
      if (
        (result.code ?? result.status) !== expected ||
        !result.cleaned ||
        (scenario === 'stall' && !result.passed.includes('syntax'))
      ) {
        process.exitCode = 1
        break
      }
    }
  } else if (mode !== 'check') process.exitCode = 2
} catch {
  globalThis.console.error('Worker stopped. Check the job ID, manifest and local runtime.')
  process.exitCode = 1
}
