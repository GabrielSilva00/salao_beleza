export const STUDIO_ZONE = 'America/Sao_Paulo'
export const zones = {
  'America/Sao_Paulo': 'Bauru · Brasília',
  'America/Manaus': 'Manaus',
  UTC: 'UTC',
}
export const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const money = (value) => currency.format(value)
const dateKeys = new Map()
export function dateKey(date = new Date(), zone = STUDIO_ZONE) {
  if (!dateKeys.has(zone)) dateKeys.set(zone, new Intl.DateTimeFormat('sv-SE', { timeZone: zone }))
  return dateKeys.get(zone).format(date)
}
export const addDays = (day, count) => new Date(Date.parse(day + 'T12:00:00Z') + count * 86400000).toISOString().slice(0, 10)
export const weekDay = (day) => new Date(day + 'T12:00:00Z').getUTCDay()
export const dateLabel = (day, options = { day: 'numeric', month: 'long', weekday: 'long' }) =>
  new Intl.DateTimeFormat('pt-BR', { ...options, timeZone: 'UTC' }).format(new Date(day + 'T12:00:00Z'))
export const minutesOf = (time = '') => {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return NaN
  const [hour, minutes] = time.split(':').map(Number)
  return hour * 60 + minutes
}
export const clock = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
const clocks = new Map()
function zonedClock(instant, zone) {
  if (!clocks.has(zone)) clocks.set(zone, new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }))
  return clocks.get(zone).format(instant)
}

export function studioInstant(day, minute) {
  const guess = new Date(day + 'T' + clock(minute) + ':00Z')
  const localDay = dateKey(guess, STUDIO_ZONE)
  const deltaDays = Math.round((Date.parse(day) - Date.parse(localDay)) / 86400000)
  return new Date(+guess + (minute - minutesOf(zonedClock(guess, STUDIO_ZONE)) + deltaDays * 1440) * 60000)
}

export const timeLabel = (day, minute, zone = STUDIO_ZONE) => {
  const instant = studioInstant(day, minute)
  const time = zonedClock(instant, zone)
  return dateKey(instant, zone) === day ? time : `${time} · ${dateLabel(dateKey(instant, zone), { day: 'numeric', month: 'short' })}`
}

const overlaps = (start, end, otherStart, otherEnd) => start < otherEnd && end > otherStart
const validDay = (day) => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) &&
  Number.isFinite(Date.parse(day)) && new Date(day + 'T12:00Z').toISOString().slice(0, 10) === day

export function compatible(state, ids) {
  if (!ids.length) return []
  return state.professionals.filter((person) => person.active && ids.every((id) => person.services.includes(id)))
}

export function selection(state, ids) {
  const services = ids.map((id) => state.services.find((service) => service.id === id && service.active))
  return {
    services: services.filter(Boolean),
    valid: ids.length > 0 && ids.length === new Set(ids).size && services.every(Boolean),
    duration: services.reduce((sum, service) => sum + (service?.minutes || 0), 0),
    total: services.reduce((sum, service) => sum + (service?.price || 0), 0),
  }
}

export function slotsFor(state, { ids, professional, day, exclude }, now = new Date()) {
  const { valid, duration } = selection(state, ids)
  const settings = state.settings
  const today = dateKey(now)
  if (!valid || !professional || !validDay(day) || day < today ||
      day > addDays(today, settings.horizon) || !settings.openDays.includes(weekDay(day))) return []
  if (professional === 'any' && !settings.anyProfessional) return []
  const candidates = compatible(state, ids).filter((person) =>
    (professional === 'any' || person.id === professional) && person.days.includes(weekDay(day)),
  )
  if (!candidates.length) return []
  const opens = minutesOf(settings.opens)
  const closes = minutesOf(settings.closes)
  const activeBookings = state.appointments.filter((booking) => booking.day === day && booking.id !== exclude && booking.status !== 'cancelado')
  const blocks = state.blocks.filter((block) => day >= block.day && day <= (block.endDay || block.day))
  if (!Number.isFinite(opens) || !Number.isFinite(closes) || opens >= closes) return []
  const earliest = +now + settings.lead * 60000
  const openingInstant = +studioInstant(day, opens)
  const slots = []
  for (let start = opens; start + duration <= closes; start += 30) {
    const end = start + duration
    const future = openingInstant + (start - opens) * 60000 >= earliest
    const salonBreak = overlaps(start, end, minutesOf(settings.breakStart), minutesOf(settings.breakEnd))
    if (!future || salonBreak) {
      slots.push({ start, professional: null })
      continue
    }
    const first = candidates.find((person) =>
      start >= minutesOf(person.start) && end <= minutesOf(person.end) &&
      !overlaps(start, end, minutesOf(person.breakStart), minutesOf(person.breakEnd)) &&
      !blocks.some((block) => (!block.professional || block.professional === person.id) &&
        overlaps(start, end, minutesOf(block.start || '00:00'), block.end ? minutesOf(block.end) : 1440)) &&
      !activeBookings.some((booking) => booking.professional === person.id &&
        overlaps(start, end, booking.start, booking.start + booking.duration)),
    )
    slots.push({ start, professional: first?.id || null })
  }
  return slots
}

export function bookingSlot(state, draft, now = new Date()) {
  if (!draft || !Array.isArray(draft.ids) || !draft.ids.every((id) => typeof id === 'string') ||
      !Number.isInteger(draft.start)) return null
  return slotsFor(state, draft, now).find((slot) => slot.start === draft.start && slot.professional) || null
}

export const canChange = (booking, lead, now = new Date()) =>
  !['cancelado', 'concluído'].includes(booking.status) && +studioInstant(booking.day, booking.start) - +now >= lead * 60000

export const normalizePhone = (value) => value.replace(/\D/g, '')
export const validContact = ({ name, phone, email = '' }) => name.trim().length >= 3 &&
  /^\d{10,13}$/.test(normalizePhone(phone)) && (!email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
