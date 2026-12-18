import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight, CalendarCheck2, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3,
  Globe2, Info, UsersRound,
} from 'lucide-react'
import { ServiceIcon, useStudio } from '../ui.jsx'
import {
  addDays, canChange, clock, compatible, dateKey, dateLabel, money, selection, slotsFor,
  STUDIO_ZONE, timeLabel, weekDay, zones,
} from '../lib/schedule.js'
import { changeLog, commitBooking, sessionClient, updateState } from '../lib/store.js'

const steps = ['Serviços', 'Profissional', 'Data e hora', 'Revisão']

function Calendar({ month, setMonth, day, chooseDay, availability, horizon }) {
  const start = month + '-01'
  const last = new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate()
  const today = dateKey()
  const tomorrowMonth = (offset) => {
    const [year, number] = month.split('-').map(Number)
    return new Date(Date.UTC(year, number - 1 + offset, 1)).toISOString().slice(0, 7)
  }
  const labels = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
  return <div className="calendar">
    <div className="calendar-head">
      <button className="icon-button" type="button" disabled={month <= today.slice(0, 7)} aria-label="Mês anterior" onClick={() => setMonth(tomorrowMonth(-1))}><ChevronLeft size={17} /></button>
      <strong>{dateLabel(start, { month: 'long', year: 'numeric' })}</strong>
      <button className="icon-button" type="button" disabled={month >= addDays(today, horizon).slice(0, 7)} aria-label="Próximo mês" onClick={() => setMonth(tomorrowMonth(1))}><ChevronRight size={17} /></button>
    </div>
    <div className="calendar-grid">
      {labels.map((label, index) => <span key={index} className="weekday">{label}</span>)}
      {Array.from({ length: weekDay(start) }, (_, index) => <span key={'empty' + index} />)}
      {Array.from({ length: last }, (_, index) => {
        const value = addDays(start, index)
        return <button type="button" key={value} disabled={!availability(value)} aria-label={dateLabel(value)} aria-pressed={day === value} className={day === value ? 'selected' : ''} onClick={() => chooseDay(value)}>{index + 1}</button>
      })}
    </div>
  </div>
}

export function saveGuestAccess(booking) {
  const keys = JSON.parse(sessionStorage.getItem('effe-guest-access') || '[]')
  sessionStorage.setItem('effe-guest-access', JSON.stringify([...new Set([...keys, booking.code])]))
}

function guestHasAccess(code) {
  return JSON.parse(sessionStorage.getItem('effe-guest-access') || '[]').includes(code)
}

export default function Booking() {
  const state = useStudio()
  const client = sessionClient()
  const [params] = useSearchParams()
  const requestedEdit = state.appointments.find((item) => item.code === params.get('editar'))
  const editing = requestedEdit &&
    (requestedEdit.clientId === client?.id || guestHasAccess(requestedEdit.code)) &&
    canChange(requestedEdit, state.settings.rescheduleLead) ? requestedEdit : null
  const [ids, setIds] = useState(() => editing?.ids || state.services
    .filter((item) => item.active && item.id === params.get('servico')).map((item) => item.id))
  const [professional, setProfessional] = useState(() => editing?.professional || params.get('profissional') || '')
  const [day, setDay] = useState(editing?.day || '')
  const [month, setMonth] = useState((editing?.day || dateKey()).slice(0, 7))
  const [start, setStart] = useState(editing?.start ?? null)
  const [zone, setZone] = useState(STUDIO_ZONE)
  const [contact, setContact] = useState(() => editing?.contact || {
    name: client?.name || '', email: client?.email || '', phone: client?.phone || '',
  })
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(null)
  const timing = useRef(null)

  const totals = selection(state, ids)
  const preferred = params.get('profissional')
  const filtered = state.services.filter((service) => service.active &&
    (!preferred || state.professionals.some((person) => person.id === preferred && person.services.includes(service.id))))
  const candidates = compatible(state, ids)
  const professionalName = professional === 'any' ? 'Qualquer profissional disponível' :
    state.professionals.find((person) => person.id === professional)?.name
  const draft = { ids, professional, day, start, exclude: editing?.id }
  const getSlots = (chosen) => slotsFor(state, { ...draft, day: chosen })
  const visibleSlots = day ? getSlots(day) : []
  const [step, setStep] = useState(editing ? 2 : ids.length ? 1 : 0)
  const ready = [totals.valid && candidates.length > 0, !!professional, start !== null, false]
  function go(index) {
    setStep(index)
    window.scrollTo(0, 0)
  }

  function toggleService(serviceId) {
    const next = ids.includes(serviceId) ? ids.filter((value) => value !== serviceId) : [...ids, serviceId]
    setIds(next)
    if (!next.length || (professional !== 'any' && !compatible(state, next).some((person) => person.id === professional))) setProfessional('')
    setDay('')
    setStart(null)
    setError('')
    setNotice('')
  }

  function changeZone(next) {
    setZone(next)
    setError('')
    if (start !== null) {
      setStart(null)
      go(2)
      setNotice('Fuso alterado. Escolha um novo horário. O dia, os serviços e o profissional foram mantidos.')
      timing.current?.scrollIntoView({ block: 'nearest' })
    } else {
      setNotice('Os horários disponíveis serão exibidos no fuso selecionado.')
    }
  }

  async function confirm(event) {
    event.preventDefault()
    if (start === null || submitting) return
    setError('')
    setSubmitting(true)
    try {
      if (params.has('editar') && !editing) throw new Error('O prazo para reagendar terminou ou a reserva não está disponível.')
      const booking = await commitBooking(draft, contact, { clientId: editing?.clientId || client?.id, editId: editing?.id })
      saveGuestAccess(booking)
      setSuccess(booking)
      window.scrollTo(0, 0)
    } catch (failure) {
      setError(failure.message)
      if (failure.message.includes('indisponível')) {
        setStart(null)
        go(2)
        timing.current?.querySelector('button:not([disabled])')?.focus()
      }
    } finally {
      setSubmitting(false)
    }
  }

  function simulateConflict() {
    const slot = visibleSlots.find((value) => value.start === start && value.professional)
    if (!slot) return
    updateState((latest) => {
      latest.blocks.push({ id: crypto.randomUUID(), day, start: clock(start), end: clock(start + totals.duration), professional: professional === 'any' ? '' : professional, reason: 'Conflito simulado' })
      changeLog(latest, 'Indisponibilidade simulada na agenda')
    })
    setNotice('Indisponibilidade simulada. Confirme a revisão para testar como a agenda trata este horário.')
  }

  return <div className="reserve">
    <header><Link to="/">← Studio Effe</Link><Link to="/meus-agendamentos">Minhas reservas</Link><Link to="/conta">Minha conta</Link></header>
    <main>
    {success ? <div className="success-panel">
      <div className="success-icon"><CalendarCheck2 size={32} /></div>
      <span className="eyebrow">AGENDAMENTO DE DEMONSTRAÇÃO</span>
      <h1>{editing ? 'Horário atualizado.' : 'Seu horário está reservado.'}</h1>
      <p>A reserva de teste foi salva neste navegador. Use o código e o telefone para consultá-la.</p>
      <strong className="booking-code">{success.code}</strong>
      <dl><div><dt>Serviços</dt><dd>{success.serviceNames.join(', ')}</dd></div><div><dt>Profissional</dt><dd>{state.professionals.find((person) => person.id === success.professional)?.name}</dd></div><div><dt>Data e hora em Bauru</dt><dd>{dateLabel(success.day)} às {clock(success.start)}</dd></div><div><dt>Duração e valor</dt><dd>{success.duration} min · {money(success.total)}</dd></div></dl>
      <p className="booking-policy">{state.settings.policy}</p>
      <div className="action-row"><Link className="button" to="/meus-agendamentos">Meus agendamentos <ArrowRight size={17} /></Link><Link className="button button-outline" to="/">Voltar ao site</Link></div>
    </div> : <>
      <div className="journey">
        <small>Agendamento de demonstração · {step+1} de 4</small>
        <progress max="4" value={step+1} />
        <h1>{['O que você quer fazer?', 'Quem vai te atender?', 'Quando você vem?', 'Confira sua reserva'][step]}</h1>
        <p>{totals.services.map(item => item.name).join(' + ')} {professionalName && ' · ' + professionalName}</p>
      </div>
      {params.has('editar') && !editing && <p className="message error" role="alert">A reserva não está disponível para reagendamento. <Link to="/meus-agendamentos">Consultar reservas</Link></p>}
      <div className={'stage stage-' + step}>
        <section className="book-column">
          <p>Selecione um ou mais serviços.</p>
          <div className="choices">
            {filtered.map((service) => <button className={`choice ${ids.includes(service.id) ? 'chosen' : ''}`} key={service.id} onClick={() => toggleService(service.id)} aria-pressed={ids.includes(service.id)}>
              <span className="choice-icon"><ServiceIcon name={service.icon} /></span><span><strong>{service.name}</strong><small>{service.description}</small><small>{service.minutes} min · {money(service.price)}</small></span>{ids.includes(service.id) ? <Check size={16} /> : <ChevronRight size={16} />}
            </button>)}
            {!filtered.length && <p className="empty">Nenhum serviço disponível.</p>}
          </div>
          {preferred && <Link className="compact-link" reloadDocument to="/agendar">Ver serviços de toda a equipe</Link>}
        </section>
        <section className="book-column">
          <p>Escolha quem vai atender você.</p>
          {!ids.length && <div className="empty"><UsersRound size={24} /><p>Escolha os serviços para ver quem pode realizá-los.</p></div>}
          {!!ids.length && !candidates.length && <p className="empty">Nenhum profissional realiza todos os serviços escolhidos. Experimente outra combinação.</p>}
          <div className="choices">
            {!!candidates.length && state.settings.anyProfessional && <button className={`choice ${professional === 'any' ? 'chosen' : ''}`} aria-pressed={professional === 'any'} onClick={() => { setProfessional('any'); setDay(''); setStart(null); setError(''); setNotice('') }}><span className="choice-icon"><UsersRound size={20} /></span><span><strong>Qualquer profissional</strong><small>Primeiro disponível no horário</small></span>{professional === 'any' ? <Check size={16} /> : <ChevronRight size={16} />}</button>}
            {candidates.map((person) => <button key={person.id} className={`choice ${professional === person.id ? 'chosen' : ''}`} aria-pressed={professional === person.id} onClick={() => { setProfessional(person.id); setDay(''); setStart(null); setError(''); setNotice('') }}>
              {person.image ? <img src={person.image} alt="" /> : <span className="choice-icon">{person.name.charAt(0)}</span>}<span><strong>{person.name}</strong><small>{person.specialty}</small></span>{professional === person.id ? <Check size={16} /> : <ChevronRight size={16} />}
            </button>)}
          </div>
        </section>
        <section className="book-column" ref={timing}>
          <label>Fuso horário<select value={zone} onChange={event => changeZone(event.target.value)}>{Object.entries(zones).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label><p>Os horários seguem o fuso selecionado.</p>
          {totals.valid && professional ? <>
            <Calendar month={month} setMonth={setMonth} day={day} chooseDay={(value) => { setDay(value); setStart(null); setError(''); setNotice('') }} availability={(value) => getSlots(value).some((item) => item.professional)} horizon={state.settings.horizon} />
            {day && <><h3 className="time-heading">{dateLabel(day)}</h3>
              <div className="time-meta"><Globe2 size={14} /> {zones[zone]} <Clock3 size={14} /> {totals.duration} min</div>
              <div className="time-grid">{visibleSlots.map((slot) => <button key={slot.start} type="button" disabled={!slot.professional} aria-pressed={slot.start === start} onClick={() => { setStart(slot.start); setError(''); setNotice('') }}>{timeLabel(day, slot.start, zone)}{!slot.professional && <small>Indisponível</small>}</button>)}</div>
              {!visibleSlots.some((item) => item.professional) && <p className="empty">Sem horários livres nesta data. Escolha outro dia.</p>}
            </>}
            <div className="hint" role="status"><Info size={17} /><span>{notice || 'As datas seguem o calendário de Bauru. Alterar o fuso exige escolher o horário novamente.'}</span></div>
            {start !== null && visibleSlots.some((slot) => slot.start === start && slot.professional) && <button className="compact-link" type="button" onClick={simulateConflict}>Simular horário ocupado</button>}
          </> : <div className="empty"><CalendarDays size={24} /><p>Selecione os serviços e o profissional para abrir o calendário.</p></div>}

        </section>
        <section className="book-column">
          <p>Confira os dados antes de confirmar.</p>
          <div className="review-sheet">
            <dl>
              <div><dt>Serviços</dt><dd>{totals.services.map((service) => service.name).join(', ') || 'A selecionar'}</dd></div>
              <div><dt>Profissional</dt><dd>{professionalName || 'A selecionar'}</dd></div>
              <div><dt>Data e hora</dt><dd>{day && start !== null ? `${dateLabel(day)} · ${timeLabel(day, start, zone)} (${zones[zone]})` : 'A selecionar'}</dd>{day && start !== null && zone !== STUDIO_ZONE && <small>Em Bauru: {clock(start)}</small>}</div>
              <div className="review-total"><dt>{totals.duration ? `${totals.duration} min` : 'Total'}</dt><dd>{money(totals.total)}</dd></div>
            </dl>
            <form className="stack-form" onSubmit={confirm}>
              <label>Nome completo<input required minLength={3} maxLength={100} autoComplete="name" value={contact.name} onChange={(event) => setContact({ ...contact, name: event.target.value })} /></label>
              <label>Telefone<input required type="tel" autoComplete="tel" value={contact.phone} onChange={(event) => setContact({ ...contact, phone: event.target.value })} /></label>
              <label><span className="field-caption">E-mail <small>(opcional)</small></span><input type="email" autoComplete="email" value={contact.email} onChange={(event) => setContact({ ...contact, email: event.target.value })} /></label>
              <button className="button" disabled={start === null || submitting || (params.has('editar') && !editing)}>{submitting ? 'Validando horário…' : editing ? 'Reagendar' : 'Confirmar reserva'} <ArrowRight size={15} /></button>
            </form>
          </div>
        </section>
      </div>
      {error && <p role="alert" className="message error">{error}</p>}
      {ids.length > 0 && !candidates.length && <p role="alert">Escolha serviços atendidos pelo mesmo profissional.</p>}
      <footer>
        {step > 0 && <button className="text-link" onClick={()=>go(step-1)}>← Voltar</button>}
        <strong>{totals.duration} min · {money(totals.total)}</strong>
        {step < 3 && <button className="button" disabled={!ready[step]} onClick={()=>go(step+1)}>Continuar <ArrowRight size={16}/></button>}
      </footer>
    </>}
    </main>
  </div>
}
