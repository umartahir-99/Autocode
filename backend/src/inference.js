import { clearTimeout, setTimeout } from 'node:timers'
import messages from '../../shared/inference-errors.json' with { type: 'json' }
import web from '../../shared/examples/web.request.json' with { type: 'json' }
import success from '../../shared/examples/web.success.json' with { type: 'json' }
import mobileError from '../../shared/examples/mobile.error.json' with { type: 'json' }
import { requestError, responseError } from './specification.js'

function failure(code) {
  return { code, message: messages[code], request_id: 'offline-' + code.toLowerCase() }
}

function mock(input) {
  if (input.platform === 'mobile') return mobileError
  if (input.requirements !== web.requirements) return failure('UNSUPPORTED_CAPABILITY')
  return structuredClone(success)
}

// Explicit opt-in only. The provider label stays outside the Track A envelope.
export function createInference({ provider, timeoutMs = 5000 }, invoke = mock) {
  if (provider !== 'mock') throw new RangeError('Only the offline mock is available.')
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60000)
    throw new RangeError('Timeout must be between 1 and 60000 milliseconds.')

  return async function analyze(input) {
    const invalid = requestError(input)
    if (invalid) return { provider, response: failure(invalid) }
    const request = { ...input, requirements: input.requirements.trim() }
    const controller = new globalThis.AbortController()
    let timer
    const deadline = new Promise((resolve) => {
      timer = setTimeout(() => {
        resolve(failure('TIMEOUT'))
        controller.abort()
      }, timeoutMs)
    })
    try {
      const response = await Promise.race([invoke({ ...request }, controller.signal), deadline])
      const code = responseError(request, response)
      if (!code) return { provider, response }
      if (request.platform === 'mobile' && code === mobileError.code)
        return { provider, response: { ...mobileError } }
      return { provider, response: failure(code) }
    } catch {
      return { provider, response: failure('UNAVAILABLE') }
    } finally {
      clearTimeout(timer)
    }
  }
}
