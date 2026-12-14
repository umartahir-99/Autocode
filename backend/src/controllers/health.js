// Liveness only. No route or network listener is registered here.
export function health(_request, response) {
  return response.status(200).json({ status: 'ok' })
}
