import { bookingSlot } from '../src/lib/schedule.js'
import { json, readJson } from '../server/http.js'

export default async function handler(request, response) {
  if (request.method !== 'POST') return json(response, 405, { error: 'Método não permitido.' })
  try {
    const { draft, demo } = await readJson(request)
    if (!draft || !demo?.settings || !Array.isArray(demo.services) || !Array.isArray(demo.professionals) ||
        !Array.isArray(demo.appointments) || !Array.isArray(demo.blocks) ||
        !Number.isInteger(demo.settings.horizon) || demo.settings.horizon < 1 || demo.settings.horizon > 365) {
      return json(response, 400, { error: 'Dados de demonstração inválidos.' })
    }
    const slot = bookingSlot(demo, draft)
    if (!slot) return json(response, 409, { error: 'Horário indisponível.' })
    return json(response, 200, { available: true })
  } catch {
    return json(response, 400, { error: 'Não foi possível ler o horário solicitado.' })
  }
}
