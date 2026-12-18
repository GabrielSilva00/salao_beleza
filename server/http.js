export function json(response, status, body) {
  response.statusCode = status
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.setHeader('Cache-Control', 'no-store')
  response.end(JSON.stringify(body))
}

export async function readJson(request) {
  const limit = 512 * 1024
  if (request.body && typeof request.body === 'object') {
    if (JSON.stringify(request.body).length > limit) throw new Error('Requisição muito grande.')
    return request.body
  }
  if (typeof request.body === 'string') {
    if (request.body.length > limit) throw new Error('Requisição muito grande.')
    return JSON.parse(request.body)
  }
  let data = ''
  for await (const chunk of request) {
    data += chunk.toString()
    if (data.length > limit) throw new Error('Requisição muito grande.')
  }
  return JSON.parse(data)
}
