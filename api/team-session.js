import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { json, readJson } from '../server/http.js'

const cookieName = 'effe_team'
const maxAge = 8 * 60 * 60
const demoEnabled = !process.env.EFFE_TEAM_SECRET && !process.env.EFFE_TEAM_PASSWORD
const signingKey = process.env.EFFE_TEAM_SECRET || (demoEnabled ? 'studio-effe-public-demo-session' : null)
const digest = (value) => createHash('sha256').update(value).digest()
const same = (left, right) => timingSafeEqual(digest(left), digest(right))

function signature(payload) {
  return createHmac('sha256', signingKey).update(payload).digest('base64url')
}

function session(request) {
  const cookie = (request.headers.cookie || '').split(';').map((item) => item.trim())
    .find((item) => item.startsWith(cookieName + '='))
  if (!cookie) return null
  const [role, expires, mac] = cookie.slice(cookieName.length + 1).split('.')
  if (!['admin', 'staff'].includes(role) || !mac || Number(expires) <= Date.now() ||
      !same(mac, signature(`${role}.${expires}`))) return null
  return role
}

export default async function handler(request, response) {
  if (!signingKey || (!demoEnabled && (!process.env.EFFE_TEAM_PASSWORD || signingKey.length < 32))) {
    return json(response, 503, { error: 'Acesso da equipe indisponível.' })
  }
  const secure = process.env.VERCEL || request.headers['x-forwarded-proto'] === 'https'
  const flags = `Path=/; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`
  if (request.method === 'GET') return json(response, 200, { role: demoEnabled ? 'admin' : session(request), demo: demoEnabled })
  if (request.method === 'DELETE') {
    response.setHeader('Set-Cookie', `${cookieName}=; Max-Age=0; ${flags}`)
    return json(response, 200, { role: null })
  }
  if (request.method !== 'POST') return json(response, 405, { error: 'Método não permitido.' })
  try {
    const { email, password } = await readJson(request)
    const adminEmail = process.env.EFFE_TEAM_EMAIL || 'gestao@studioeffe.demo'
    const adminPassword = process.env.EFFE_TEAM_PASSWORD || 'EffeDemo2026!'
    const staffPassword = process.env.EFFE_STAFF_PASSWORD || (demoEnabled ? 'RecepcaoDemo2026!' : '')
    const staffEmail = process.env.EFFE_STAFF_EMAIL || 'recepcao@studioeffe.demo'
    if (typeof email !== 'string' || typeof password !== 'string') throw new Error('invalid')
    let role = null
    if (email.toLowerCase() === adminEmail && same(password, adminPassword)) role = 'admin'
    else if (staffPassword && email.toLowerCase() === staffEmail && same(password, staffPassword)) role = 'staff'
    if (!role) return json(response, 401, { error: 'E-mail ou senha de equipe inválidos.' })
    const payload = `${role}.${Date.now() + maxAge * 1000}`
    response.setHeader('Set-Cookie', `${cookieName}=${payload}.${signature(payload)}; Max-Age=${maxAge}; ${flags}`)
    return json(response, 200, { role, demo: demoEnabled })
  } catch {
    return json(response, 400, { error: 'Dados de acesso inválidos.' })
  }
}
