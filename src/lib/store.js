import seed from '../../data/studio.json'
import { bookingSlot, normalizePhone, selection, validContact } from './schedule.js'

const KEY = 'studio-effe:demo:v1'
const SESSION = 'studio-effe:client'
export const STORE_EVENT = 'effe-demo-change'
const id = () => crypto.randomUUID()

export function readState() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    return saved ? { ...structuredClone(seed), ...saved } : structuredClone(seed)
  } catch {
    return structuredClone(seed)
  }
}

export function updateState(edit) {
  const state = readState()
  const result = edit(state)
  localStorage.setItem(KEY, JSON.stringify(state))
  window.dispatchEvent(new Event(STORE_EVENT))
  return result
}

export function changeLog(state, text) {
  state.history.unshift({ id: id(), text, date: new Date().toISOString() })
  state.history = state.history.slice(0, 150)
}

export const sessionClient = () => readState().clients.find((client) => client.id === sessionStorage.getItem(SESSION)) || null
export function setClient(clientId) {
  if (clientId) sessionStorage.setItem(SESSION, clientId)
  else sessionStorage.removeItem(SESSION)
  window.dispatchEvent(new Event(STORE_EVENT))
}

export function findOrCreateClient(state, info, clientId) {
  const match = state.clients.find((client) => client.id === clientId ||
    (!client.account && normalizePhone(client.phone) === normalizePhone(info.phone)))
  if (match) return match
  const client = { id: id(), name: info.name.trim(), phone: info.phone.trim(), email: (info.email || '').trim() }
  state.clients.push(client)
  return client
}

export const codeFor = () => 'EF-' + id().replaceAll('-', '').slice(0, 12).toUpperCase()

export async function commitBooking(draft, contact, options = {}) {
  if (!validContact(contact)) throw new Error('Preencha um nome, telefone e e-mail válidos.')
  const guard = async () => {
    const state = readState()
    if (!bookingSlot(state, draft)) throw new Error('Esse horário ficou indisponível. Escolha outro para continuar.')
    // The API checks the same rules against the supplied demo scheduling data.
    // Contact details and local accounts are never sent.
    const demo = {
      settings: state.settings, services: state.services, professionals: state.professionals,
      blocks: state.blocks, appointments: state.appointments.map(({ id, day, start, duration, professional, status }) =>
        ({ id, day, start, duration, professional, status })),
    }
    const response = await fetch('/api/availability', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ draft, demo }),
    })
    if (response.status === 409) throw new Error('Esse horário ficou indisponível. Escolha outro para continuar.')
    if (!response.ok) throw new Error('Não foi possível validar o horário agora. Tente novamente.')
    return updateState((latest) => {
      const slot = bookingSlot(latest, draft)
      if (!slot) throw new Error('Esse horário ficou indisponível. Escolha outro para continuar.')
      const previous = options.editId && latest.appointments.find((booking) => booking.id === options.editId)
      if (options.editId && !previous) throw new Error('O agendamento não está mais disponível.')
      const totals = selection(latest, draft.ids)
      const client = findOrCreateClient(latest, contact, options.clientId)
      const booking = {
        id: previous?.id || id(), code: previous?.code || codeFor(), clientId: client.id,
        contact: { name: contact.name.trim(), phone: contact.phone.trim(), email: (contact.email || '').trim() },
        ids: [...draft.ids], serviceNames: totals.services.map((service) => service.name),
        professional: slot.professional, day: draft.day, start: draft.start,
        duration: totals.duration, total: totals.total, status: previous?.status || 'confirmado',
        createdAt: previous?.createdAt || new Date().toISOString(),
      }
      latest.appointments = [...latest.appointments.filter((item) => item.id !== booking.id), booking]
      changeLog(latest, `${previous ? 'Reagendado' : 'Criado'} ${booking.code}`)
      return booking
    })
  }
  return navigator.locks ? navigator.locks.request(KEY, guard) : guard()
}

const toHex = (buffer) => Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('')
export async function passwordHash(password, salt) {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  return toHex(await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: 310000,
  }, key, 256))
}
