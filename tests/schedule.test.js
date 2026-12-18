import { test } from 'node:test'
import assert from 'node:assert/strict'
import demo from '../data/studio.json' with { type: 'json' }
import { bookingSlot, compatible, selection, slotsFor, studioInstant, timeLabel } from '../src/lib/schedule.js'

const now = new Date('2026-02-02T12:00:00Z')
const day = '2026-02-03'
const draft = { ids: ['corte'], professional: 'lara', day, start: 600 }
const state = () => structuredClone(demo)

test('intersects schedules, blocks intervals and validates lead time and horizon', () => {
  const config = state()
  assert.ok(bookingSlot(config, draft, now))
  assert.equal(bookingSlot(config, { ...draft, day: '2026-02-01' }, now), null)
  assert.equal(bookingSlot(config, { ...draft, start: 17 * 60 + 45 }, now), null)
  assert.equal(bookingSlot(config, { ...draft, start: 11 * 60 + 30 }, now), null)
  assert.equal(bookingSlot(config, { ...draft, day: '2026-02-02', start: 570 }, now), null)
  assert.equal(bookingSlot(config, { ...draft, day: '2026-04-10' }, now), null)
  assert.deepEqual(slotsFor(config, { ...draft, day: '2026-02-30' }, now), [])
})

test('calculates totals and accepts a professional only if they perform all selected services', () => {
  const config = state()
  assert.equal(selection(config, ['corte', 'escova']).duration, 105)
  assert.equal(selection(config, ['corte', 'escova']).total, 160)
  assert.deepEqual(compatible(config, ['corte', 'manicure']), [])
  assert.equal(bookingSlot(config, { ...draft, ids: ['manicure'] }, now), null)
  assert.equal(bookingSlot(config, { ...draft, ids: ['corte', 'corte'] }, now), null)
  config.services.find((item) => item.id === 'corte').active = false
  assert.equal(bookingSlot(config, draft, now), null)
})

test('rejects overlap and blocks, and permits adjacent appointments and valid edits', () => {
  const config = state()
  config.appointments.push({ id: 'existing', status: 'confirmado', day, start: 570, duration: 60, professional: 'lara' })
  assert.equal(bookingSlot(config, draft, now), null)
  assert.ok(bookingSlot(config, { ...draft, start: 630 }, now))
  assert.ok(bookingSlot(config, { ...draft, exclude: 'existing' }, now))
  config.appointments[0].status = 'cancelado'
  assert.ok(bookingSlot(config, draft, now))
  config.blocks.push({ day, endDay: '2026-02-04', start: '10:30', end: '11:15', professional: 'lara' })
  assert.equal(bookingSlot(config, draft, now), null)
  assert.equal(bookingSlot(config, { ...draft, professional: 'any' }, now)?.professional, 'nina')
  config.blocks.push({ day, professional: '', start: '', end: '' })
  assert.equal(bookingSlot(config, { ...draft, professional: 'any' }, now), null)
})

test('renders alternate timezones without changing the studio time stored on the booking', () => {
  assert.equal(studioInstant(day, 600).toISOString(), '2026-02-03T13:00:00.000Z')
  assert.equal(timeLabel(day, 600, 'America/Manaus'), '09:00')
  assert.equal(timeLabel(day, 600, 'UTC'), '13:00')
  assert.equal(timeLabel(day, 600), '10:00')
})
