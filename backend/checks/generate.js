import request from '../../shared/examples/web.request.json' with { type: 'json' }
import { createInference } from '../src/inference.js'
import { generateProject } from '../src/generator/index.js'

const analyze = createInference({ provider: 'mock' })
const result = await analyze(request)
const { provider, status, project, files } = await generateProject(request, result)
globalThis.console.log({ provider, status, project, files: files.length })
