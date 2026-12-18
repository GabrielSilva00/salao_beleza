import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import {
  ArrowRight, BarChart3, CalendarDays, ChevronLeft, ChevronRight, ClipboardList, Clock3,
  LayoutList, LogOut, Plus, Scissors, Settings2, ShieldCheck, UserRound, UsersRound,
} from 'lucide-react'
import { Brand, useMobile, useStudio, Workspace } from '../ui.jsx'
import {
  addDays, clock, dateKey, dateLabel, dayNames, minutesOf, money, selection, slotsFor, validContact, weekDay,
} from '../lib/schedule.js'
import { changeLog, commitBooking, passwordHash, readState, updateState } from '../lib/store.js'
import { PasswordField } from './Account.jsx'

const sections = [
  ['Visão geral', '/admin', ClipboardList],
  ['Agenda', '/admin/agenda', CalendarDays],
  ['Clientes', '/admin/clientes', UsersRound],
  ['Serviços', '/admin/servicos', Scissors],
  ['Profissionais', '/admin/profissionais', UserRound],
  ['Horários e bloqueios', '/admin/horarios', Clock3],
  ['Relatórios', '/admin/relatorios', BarChart3],
  ['Configurações', '/admin/configuracoes', Settings2],
]
const statuses = ['pendente', 'confirmado', 'concluído', 'cancelado']
const newId = () => crypto.randomUUID()
const checkList = (form, name) => form.getAll(name).map(String)
const localDate = (day) => dateLabel(day, { day: 'numeric', month: 'short' })
const findPerson = (state, id) => state.professionals.find((person) => person.id === id)?.name || 'Profissional indisponível'
const safeImage = (url) => /^\/images\/[\w.-]+$/.test(url) || /^https:\/\/[^\s]+$/.test(url)
const normalize = (value) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

async function teamRequest(method = 'GET', body) {
  const result = await fetch('/api/team-session', {
    method, ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  })
  const data = await result.json()
  if (!result.ok) throw new Error(data.error)
  return data
}

function TeamLogin({ onLogin, demo }) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function login(event) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    try {
      const credentials = Object.fromEntries(new FormData(event.currentTarget))
      const member = demo && readState().users.find(user=>user.email===credentials.email.toLowerCase())
      if (member) {
        if (!member.active || await passwordHash(credentials.password,member.salt)!==member.hash) throw new Error('Acesso inválido.')
        sessionStorage.setItem('effe-member', member.id)
        onLogin({demo:true,member:member.id})
      } else onLogin(await teamRequest('POST', credentials))
    }
    catch (error) { setMessage(error.message) }
    finally { setBusy(false) }
  }
  return <main className="team-login"><Brand /><section className="paper"><span className="eyebrow"><i /> ACESSO DA EQUIPE</span><h1>Gestão do Studio</h1><p>Entre para gerenciar a agenda, o catálogo e os clientes de demonstração.</p>
    <form className="stack-form" onSubmit={login}>
      <label>E-mail da equipe<input required name="email" type="email" autoComplete="email" /></label><PasswordField />
      {message && <p className="message error" role="alert">{message}</p>}
      <button className="button" disabled={busy}>{busy ? 'Entrando…' : 'Entrar no painel'} <ArrowRight size={17} /></button>
    </form>
    {demo && <div className="hint admin-credentials"><ShieldCheck size={20} /><div><strong>Acessos públicos de demonstração</strong><br />Gestão: <code>gestao@studioeffe.demo</code> / <code>EffeDemo2026!</code><br />Recepção: <code>recepcao@studioeffe.demo</code> / <code>RecepcaoDemo2026!</code></div></div>}
    <p><Link className="under-link" to="/">Voltar ao site</Link></p>
  </section></main>
}

function BookingRow({ item, state, onEdit, onStatus }) {
  return <article className="admin-row">
    <div><strong>{clock(item.start)}</strong><small>{localDate(item.day)}</small></div>
    <div><strong>{item.contact.name}</strong><small>{item.serviceNames.join(', ')} · {findPerson(state, item.professional)}</small></div>
    <span className="status-label" data-status={item.status}>{item.status}</span>
    <div className="row-actions">{onStatus && <label className="sr-only" htmlFor={'status-' + item.id}>Status de {item.contact.name}</label>}
      {onStatus && <select id={'status-' + item.id} value={item.status} onChange={(event) => onStatus(item, event.target.value)}>{statuses.map((value) => <option key={value}>{value}</option>)}</select>}
      {onEdit && <button className="button button-outline" onClick={() => onEdit(item)}>Detalhes</button>}
    </div>
  </article>
}

function Reception({ state }) {
  const [date, setDate] = useState(dateKey())
  const [service, setService] = useState(state.services.find(item => item.active)?.id || '')
  const [editor, setEditor] = useState(null)
  const [message, setMessage] = useState('')
  const active = state.professionals.filter(person => person.active)
  return <section className="paper">
    <div className="toolbar">
      <h2>Recepção</h2>
      <label>Dia de atendimento<input type="date" value={date} onChange={event => setDate(event.target.value || dateKey())}/></label>
      <label>Ver vagas para<select value={service} onChange={event => setService(event.target.value)}>
        {state.services.filter(item => item.active).map(item => <option key={item.id} value={item.id}>{item.name} · {item.minutes} min</option>)}
      </select></label>
    </div>
    {message && <p role="status">{message}</p>}
    {editor && <BookingEditor key={JSON.stringify(editor)} item={editor.id ? editor : null} preset={editor} state={state}
      close={()=>setEditor(null)} afterSave={text=>{setEditor(null);setMessage(text)}} />}
    <div className="roster">{active.map(person=>{
      const taken = state.appointments.filter(item=>item.professional===person.id && item.day===date && item.status!=='cancelado').sort((a,b)=>a.start-b.start)
      const slots = slotsFor(state,{ids:[service],professional:person.id,day:date}).filter(slot=>slot.professional)
      return <article key={person.id}>
        <div className="action-row">{person.image && <img src={person.image} alt=""/>}<strong>{person.name}</strong></div>
        <p>{taken.length} atendimento(s)</p>
        {taken.map(item=><button key={item.id} className="occupied" onClick={()=>setEditor(item)}>{clock(item.start)} – {clock(item.start+item.duration)} · {item.contact.name} · {item.status}</button>)}
        <p className="muted">{!person.services.includes(service) ? 'Não realiza este serviço' : slots.length ? 'Toque para reservar' : 'Sem vagas nesta data'}</p>
        {slots.map(slot=><button key={slot.start} onClick={()=>setEditor({day:date,ids:[service],professional:person.id,start:slot.start})}>{clock(slot.start)}</button>)}
      </article>
    })}</div>
  </section>
}

function Overview({ state }) {
  const today = dateKey()
  const todayItems = state.appointments.filter((item) => item.day === today).sort((a, b) => a.start - b.start)
  const pending = state.appointments.filter((item) => item.status === 'pendente' && item.day >= today)
  const future = state.appointments.filter((item) => item.day > today && item.status === 'confirmado')
    .sort((a, b) => (a.day + clock(a.start)).localeCompare(b.day + clock(b.start))).slice(0, 4)
  return <><Reception state={state}/><div className="admin-overview">
    <section className="office-intro"><span className="eyebrow"><i /> {dateLabel(today)}</span><h2>Agenda de hoje</h2><p>{todayItems.length ? `${todayItems.filter((item) => item.status !== 'cancelado').length} atendimento(s) no dia.` : 'Ainda não há atendimentos registrados para hoje.'}</p><Link className="button button-ivory" to="/admin/agenda">Abrir agenda <ArrowRight size={17} /></Link></section>
    <section className="paper"><h2>Para acompanhar</h2><ul className="plain-list"><li><Link to="/admin/agenda?status=pendente">Pendentes de confirmação <strong>{pending.length}</strong></Link></li><li><Link to="/admin/clientes">Clientes cadastrados <strong>{state.clients.length}</strong></Link></li><li><Link to="/admin/relatorios">Relatórios por período <ArrowRight size={17} /></Link></li></ul></section>
    <section className="paper"><h2>Atendimentos do dia</h2>{todayItems.length ? todayItems.map((item) => <BookingRow key={item.id} item={item} state={state} />) : <p className="empty">Nenhum atendimento para hoje.</p>}</section>
    <section className="paper"><h2>Próximos confirmados</h2>{future.length ? future.map((item) => <BookingRow key={item.id} item={item} state={state} />) : <p className="empty">Nenhuma reserva futura confirmada.</p>}</section>
  </div></>
}

function BookingEditor({ item, state, close, afterSave, preset = item }) {
  const [ids, setIds] = useState(preset?.ids || [])
  const [person, setPerson] = useState(preset?.professional || '')
  const [date, setDate] = useState(preset?.day || dateKey())
  const [start, setStart] = useState(preset?.start ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const options = state.professionals.filter((entry) => entry.active && ids.length && ids.every((id) => entry.services.includes(id)))
  const totals = selection(state, ids)
  const slots = slotsFor(state, { ids, professional: person, day: date, exclude: item?.id }).filter((slot) => slot.professional)
  async function save(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const form = Object.fromEntries(new FormData(event.currentTarget))
      if (start === '') throw new Error('Selecione um horário disponível.')
      const saved = await commitBooking({ ids, professional: person, day: date, start: Number(start), exclude: item?.id },
        { name: form.name, phone: form.phone, email: form.email }, { clientId: item?.clientId, editId: item?.id })
      afterSave(`Reserva ${saved.code} salva.`)
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }
  return <section className="paper editor"><EditorTitle title={item ? 'Detalhes da reserva' : 'Novo agendamento'} close={close} />
    {item && <p>{item.code} · {item.status} · {localDate(item.day)} às {clock(item.start)}</p>}
    <form className="stack-form" onSubmit={save}>
      <div className="editor-fields"><label>Cliente<input name="name" required defaultValue={item?.contact.name} autoComplete="name" /></label><label>Telefone<input name="phone" required type="tel" defaultValue={item?.contact.phone} /></label><label>E-mail<input name="email" type="email" defaultValue={item?.contact.email} /></label></div>
      <fieldset><legend>Serviços</legend><div className="check-group">{state.services.filter((service) => service.active).map((service) => <label key={service.id}><input type="checkbox" checked={ids.includes(service.id)} onChange={() => {
        const next = ids.includes(service.id) ? ids.filter((id) => id !== service.id) : [...ids, service.id]
        setIds(next); setStart('')
        if (!next.every((id) => state.professionals.find((entry) => entry.id === person)?.services.includes(id))) setPerson('')
      }} />{service.name}</label>)}</div></fieldset>
      <div className="editor-fields">
        <label>Profissional<select required value={person} onChange={(event) => { setPerson(event.target.value); setStart('') }}><option value="">Selecione</option>{options.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
        <label>Data<input required type="date" min={dateKey()} value={date} onChange={(event) => { setDate(event.target.value); setStart('') }} /></label>
        <label>Horário em Bauru<select required value={start} onChange={(event) => setStart(event.target.value)}><option value="">Selecione</option>{slots.map((slot) => <option key={slot.start} value={slot.start}>{clock(slot.start)}</option>)}</select></label>
      </div>
      <p className="muted">{totals.duration} min · {money(totals.total)}</p>
      {error && <p className="message error" role="alert">{error}</p>}
      <button className="button" disabled={busy || !slots.some((slot) => slot.start === Number(start)) || start === ''}>{busy ? 'Validando…' : 'Salvar agendamento'}</button>
    </form>
  </section>
}

function Agenda({ state }) {
  const [view, setView] = useState('list')
  const [day, setDay] = useState(dateKey())
  const [filter, setFilter] = useState({ query: '', professional: '', service: '', status: new URLSearchParams(location.search).get('status') || '', date: '' })
  const [editing, setEditing] = useState(null)
  const [message, setMessage] = useState('')
  const activities = state.appointments.filter((item) => (!filter.query || normalize(item.contact.name + ' ' + item.contact.phone + ' ' + item.code).includes(normalize(filter.query))) &&
    (!filter.professional || item.professional === filter.professional) && (!filter.service || item.ids.includes(filter.service)) &&
    (!filter.status || filter.status === item.status) && (view !== 'list' || !filter.date || item.day === filter.date))
    .sort((a, b) => (a.day + clock(a.start)).localeCompare(b.day + clock(b.start)))
  const first = view === 'week' ? addDays(day, -((weekDay(day) + 6) % 7)) : view === 'month' ? day.slice(0, 7) + '-01' : day
  const monthDays = new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)), 0).getDate()
  const visibleDays = Array.from({ length: view === 'week' ? 7 : view === 'month' ? monthDays : 1 }, (_, index) => addDays(first, index))
  const freeTimes = view === 'day' && filter.professional && filter.service
    ? slotsFor(state, { ids: [filter.service], professional: filter.professional, day }).filter((item) => item.professional)
    : null
  function setStatus(item, value) {
    try {
      updateState((latest) => {
        const entry = latest.appointments.find((booking) => booking.id === item.id)
        if (!entry) throw new Error('Reserva não encontrada.')
        if (entry.status === 'cancelado' && value !== 'cancelado') throw new Error('Crie uma nova reserva para voltar a ocupar esse horário.')
        entry.status = value
        changeLog(latest, `${entry.code}: ${value}`)
      })
      setMessage('Status atualizado.')
    } catch (error) { setMessage(error.message) }
  }
  function move(offset) {
    if (view === 'month') {
      const [year, month] = day.split('-').map(Number)
      setDay(new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 10))
    } else setDay(addDays(day, offset * (view === 'week' ? 7 : 1)))
  }
  const listed = (items) => items.length ? items.map((item) => <BookingRow key={item.id} item={item} state={state} onEdit={setEditing} onStatus={setStatus} />) : <p className="empty">Nenhum agendamento com os filtros selecionados.</p>
  return <>
    <div className="toolbar"><div className="filters">{[['list','Lista',LayoutList],['day','Dia',Clock3],['week','Semana',CalendarDays],['month','Calendário',CalendarDays]].map(([value, label, Icon]) =>
      <button key={value} className={view === value ? 'selected' : ''} aria-pressed={view === value} onClick={() => setView(value)}><Icon size={15} /> {label}</button>)}</div>
      <button className="button" onClick={() => setEditing('new')}><Plus size={17} /> Agendamento</button></div>
    {editing && <BookingEditor key={editing.id || 'new'} item={editing === 'new' ? null : editing} state={state} close={() => setEditing(null)} afterSave={(value) => { setEditing(null); setMessage(value) }} />}
    {message && <p className="message" role="status">{message}</p>}
    <section className="paper">
      <div className="filter-fields"><label>Buscar cliente<input placeholder="Nome, telefone ou código" value={filter.query} onChange={(event) => setFilter({ ...filter, query: event.target.value })} /></label>
        <label>Profissional<select value={filter.professional} onChange={(event) => setFilter({ ...filter, professional: event.target.value })}><option value="">Todos</option>{state.professionals.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Serviço<select value={filter.service} onChange={(event) => setFilter({ ...filter, service: event.target.value })}><option value="">Todos</option>{state.services.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Status<select value={filter.status} onChange={(event) => setFilter({ ...filter, status: event.target.value })}><option value="">Todos</option>{statuses.map((item) => <option key={item}>{item}</option>)}</select></label>
        {view === 'list' && <label>Data<input type="date" value={filter.date} onChange={(event) => setFilter({ ...filter, date: event.target.value })} /></label>}
      </div>
      {view === 'list' ? listed(activities) : <>
        <div className="toolbar range-toolbar"><button className="icon-button" onClick={() => move(-1)} aria-label="Período anterior"><ChevronLeft /></button>
          <strong>{view === 'month' ? dateLabel(day, { month: 'long', year: 'numeric' }) : `${localDate(first)}${view === 'week' ? ' – ' + localDate(visibleDays.at(-1)) : ''}`}</strong>
          <button className="icon-button" onClick={() => move(1)} aria-label="Próximo período"><ChevronRight /></button><button className="compact-link" onClick={() => setDay(dateKey())}>Hoje</button></div>
        {view === 'day' ? <>
          {listed(activities.filter((item) => item.day === day))}
          <div className="history"><h3>Disponibilidade do dia</h3>
            {freeTimes ? <p className="muted">{freeTimes.length ? freeTimes.map((item) => clock(item.start)).join(' · ') : 'Sem horários disponíveis para esses filtros.'}</p>
              : <p className="muted">Selecione um profissional e um serviço nos filtros para consultar os horários livres.</p>}
          </div>
        </> : <div className="agenda-calendar">
          {view === 'month' && Array.from({ length: (weekDay(first) + 6) % 7 }, (_, index) => <span key={index} />)}
          {visibleDays.map((value) => {
            const entries = activities.filter((item) => item.day === value)
            return <button key={value} onClick={() => { setDay(value); setView('day') }}>
              <strong>{view === 'week' ? dayNames[weekDay(value)] + ' ' : ''}{Number(value.slice(-2))}</strong>
              {entries.length ? <span>{entries.length} atendimento(s)</span> : <small>{state.settings.openDays.includes(weekDay(value)) ? 'Sem reservas' : 'Fechado'}</small>}
            </button>
          })}
        </div>}
      </>}
    </section>
  </>
}

function EditorTitle({ title, close }) {
  return <div className="toolbar"><h2>{title}</h2><button type="button" className="compact-link" onClick={close}>Fechar formulário</button></div>
}

function EntityManager({ state, type, readOnly }) {
  const [chosen, setChosen] = useState(null)
  const [search, setSearch] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const clients = type === 'clients'
  const services = type === 'services'
  const entities = state[type]
  const label = clients ? 'cliente' : services ? 'serviço' : 'profissional'
  const displayed = entities.filter((entity) => normalize(entity.name + ' ' + (entity.phone || entity.specialty || entity.category || '')).includes(normalize(search)))
  const history = clients && chosen?.id ? state.appointments.filter((item) => item.clientId === chosen.id) : []
  function save(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const data = Object.fromEntries(form)
    const name = data.name.trim()
    setError('')
    try {
      if (name.length < 2) throw new Error('Informe um nome válido.')
      let next
      if (clients) {
        if (!validContact(data)) throw new Error('Confira o nome, telefone e e-mail.')
        next = { name, phone: data.phone.trim(), email: data.email.trim() }
      } else if (services) {
        next = { name, description: data.description.trim(), category: data.category.trim(), minutes: Number(data.minutes), price: Number(data.price), icon: data.icon, active: form.has('active') }
        if (!next.category || !next.description || next.minutes < 15 || next.minutes > 600 || next.price < 0) throw new Error('Confira categoria, descrição, duração e preço.')
      } else {
        const days = checkList(form, 'days').map(Number)
        next = { name, specialty: data.specialty.trim(), bio: data.bio.trim(), image: data.image.trim(), active: form.has('active'),
          services: checkList(form, 'services'), days, start: data.start, end: data.end, breakStart: data.breakStart, breakEnd: data.breakEnd }
        if (!days.length || !next.services.length || !validHours(next.start, next.end, next.breakStart, next.breakEnd) || (next.image && !safeImage(next.image))) throw new Error('Confira os serviços, dias, horários e a URL da foto.')
      }
      updateState((latest) => {
        const id = chosen.id || newId()
        const existing = latest[type].find((item) => item.id === id)
        if (existing) Object.assign(existing, next)
        else latest[type].push({ id, ...next })
        if (services) {
          const assigned = checkList(form, 'professionals')
          latest.professionals.forEach((entry) => {
            entry.services = entry.services.filter((value) => value !== id)
            if (assigned.includes(entry.id)) entry.services.push(id)
          })
        }
        changeLog(latest, `${label} salvo: ${name}`)
      })
      setChosen(null)
      setMessage('Cadastro salvo.')
    } catch (failure) { setError(failure.message) }
  }
  return <>
    <div className="toolbar"><label>Buscar {label}<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={clients ? 'Nome ou telefone' : 'Nome ou categoria'} /></label>
      {!readOnly && <button className="button" onClick={() => { setChosen({}); setError('') }}><Plus size={17} /> Adicionar {label}</button>}</div>
    {message && <p role="status" className="message">{message}</p>}
    {chosen && <section className="paper editor" key={chosen.id || 'new'}><EditorTitle title={chosen.id ? chosen.name : `Cadastrar ${label}`} close={() => setChosen(null)} />
      <form className="stack-form" onSubmit={save}>
        <fieldset disabled={readOnly} className="entity-fields">
          <div className="editor-fields"><label>Nome<input name="name" required defaultValue={chosen.name} /></label>
            {clients && <><label>Telefone<input name="phone" type="tel" required defaultValue={chosen.phone} /></label><label>E-mail<input name="email" type="email" defaultValue={chosen.email} /></label></>}
            {services && <><label>Categoria<input name="category" required defaultValue={chosen.category} /></label><label>Duração em minutos<input type="number" name="minutes" required min={15} max={600} defaultValue={chosen.minutes || 45} /></label><label>Preço em reais<input type="number" step=".01" min={0} name="price" required defaultValue={chosen.price} /></label>
              <label>Símbolo<select name="icon" defaultValue={chosen.icon || 'scissors'}><option value="scissors">Tesoura</option><option value="wind">Escova</option><option value="sparkles">Brilho</option><option value="droplets">Gotas</option><option value="hand">Mão</option></select></label></>}
            {!services && !clients && <><label>Especialidade<input name="specialty" required defaultValue={chosen.specialty} /></label><label>Foto<input name="image" placeholder="https://…" defaultValue={chosen.image} /></label></>}
          </div>
          {services && <><label>Descrição<textarea required name="description" rows={2} defaultValue={chosen.description} /></label>
            <fieldset><legend>Profissionais habilitados</legend><div className="check-group">{state.professionals.map((entry) => <label key={entry.id}><input type="checkbox" name="professionals" value={entry.id} defaultChecked={entry.services.includes(chosen.id)} /> {entry.name}</label>)}</div></fieldset></>}
          {!clients && !services && <>
            <label>Apresentação<textarea name="bio" rows={2} defaultValue={chosen.bio} /></label>
            <fieldset><legend>Serviços realizados</legend><div className="check-group">{state.services.map((entry) => <label key={entry.id}><input name="services" type="checkbox" value={entry.id} defaultChecked={chosen.services?.includes(entry.id)} /> {entry.name}</label>)}</div></fieldset>
            <WeekChecks selected={chosen.days || state.settings.openDays} />
            <HoursFields item={chosen} />
          </>}
          {!clients && <label className="check"><input type="checkbox" name="active" defaultChecked={chosen.active ?? true} /> Disponível para agendamento</label>}
        </fieldset>
        {error && <p role="alert" className="message error">{error}</p>}
        {!readOnly && <button className="button">Salvar cadastro</button>}
      </form>
      {clients && chosen.id && <div className="history"><h3>Histórico de atendimentos</h3>{history.length ? history.map((item) => <BookingRow key={item.id} item={item} state={state} />) : <p>Nenhuma reserva vinculada.</p>}</div>}
      {!services && !clients && chosen.id && <div className="history"><h3>Agenda individual</h3>{state.appointments.filter((item) => item.professional === chosen.id && item.day >= dateKey()).map((item) => <BookingRow key={item.id} item={item} state={state} />)}<Link className="under-link" to="/admin/horarios">Gerenciar bloqueios</Link></div>}
    </section>}
    <section className="paper">{displayed.length ? displayed.map((entity) => <article className="entity-row" key={entity.id}>
      <div><strong>{entity.name}</strong><small>{clients ? [entity.phone, entity.email].filter(Boolean).join(' · ') : services ? `${entity.category} · ${entity.minutes} min · ${money(entity.price)}` : entity.specialty}</small></div>
      {clients && state.appointments.filter((item) => item.clientId === entity.id && item.status === 'concluído').length > 1 && <span className="status-label">Recorrente</span>}
      {!clients && <span className="status-label">{entity.active ? 'Ativo' : 'Inativo'}</span>}
      <button className="button button-outline" onClick={() => { setChosen(entity); setError('') }}>{clients ? 'Abrir perfil' : 'Editar'}</button>
    </article>) : <p className="empty">Nenhum resultado.</p>}</section>
  </>
}

function WeekChecks({ selected }) {
  return <fieldset><legend>Dias de atendimento</legend><div className="check-group">{dayNames.map((day, index) => <label key={day}><input type="checkbox" name="days" value={index} defaultChecked={selected.includes(index)} />{day}</label>)}</div></fieldset>
}

function HoursFields({ item }) {
  return <div className="editor-fields">
    <label>Início<input type="time" name="start" required defaultValue={item.start || '08:00'} /></label>
    <label>Fim<input type="time" name="end" required defaultValue={item.end || '18:30'} /></label>
    <label>Início do intervalo<input type="time" name="breakStart" defaultValue={item.breakStart || ''} /></label>
    <label>Fim do intervalo<input type="time" name="breakEnd" defaultValue={item.breakEnd || ''} /></label>
  </div>
}

function validHours(start, end, breakStart, breakEnd) {
  return minutesOf(start) < minutesOf(end) && ((!breakStart && !breakEnd) ||
    (minutesOf(start) <= minutesOf(breakStart) && minutesOf(breakStart) < minutesOf(breakEnd) && minutesOf(breakEnd) <= minutesOf(end)))
}

function Hours({ state }) {
  const [message, setMessage] = useState('')
  const today = dateKey()

  function saveHours(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const data = Object.fromEntries(form)
    const days = checkList(form, 'days').map(Number)
    if (!days.length || !validHours(data.start, data.end, data.breakStart, data.breakEnd)) {
      setMessage('Selecione os dias e confira a ordem dos horários.')
      return
    }
    updateState((latest) => {
      latest.settings = {
        ...latest.settings, openDays: days, opens: data.start, closes: data.end,
        breakStart: data.breakStart, breakEnd: data.breakEnd, lead: Number(data.lead),
        horizon: Number(data.horizon), cancelLead: Number(data.cancelLead), rescheduleLead: Number(data.rescheduleLead),
        anyProfessional: form.has('anyProfessional'), policy: data.policy.trim(),
      }
      changeLog(latest, 'Regras da agenda atualizadas')
    })
    setMessage('Regras salvas. A disponibilidade de novas reservas foi atualizada.')
  }

  function addBlock(event) {
    event.preventDefault()
    const target = event.currentTarget
    const data = Object.fromEntries(new FormData(target))
    if ((data.endDay && data.endDay < data.day) ||
        ((data.start || data.end) && !(minutesOf(data.start) < minutesOf(data.end)))) {
      setMessage('Confira as datas e os horários do bloqueio.')
      return
    }
    updateState((latest) => {
      latest.blocks.push({ ...data, id: newId(), reason: data.reason.trim() || 'Indisponibilidade' })
      changeLog(latest, 'Bloqueio de agenda criado')
    })
    target.reset()
    setMessage('Bloqueio adicionado. As reservas existentes foram preservadas.')
  }
  return <>{message && <p className="message" role="status">{message}</p>}
    <div className="admin-settings">
      <section className="paper"><h2>Funcionamento do salão</h2><form className="stack-form" onSubmit={saveHours}>
        <WeekChecks selected={state.settings.openDays} />
        <HoursFields item={{ ...state.settings, start: state.settings.opens, end: state.settings.closes }} />
        <div className="editor-fields">
          <label>Antecedência mínima (min)<input name="lead" type="number" min={0} max={43200} defaultValue={state.settings.lead} required /></label>
          <label>Limite futuro (dias)<input name="horizon" type="number" min={1} max={365} defaultValue={state.settings.horizon} required /></label>
          <label>Cancelar com antecedência (min)<input name="cancelLead" type="number" min={0} max={43200} defaultValue={state.settings.cancelLead} required /></label>
          <label>Reagendar com antecedência (min)<input name="rescheduleLead" type="number" min={0} max={43200} defaultValue={state.settings.rescheduleLead} required /></label>
        </div>
        <label>Política de agendamento<textarea name="policy" rows={2} defaultValue={state.settings.policy} /></label>
        <label className="check"><input name="anyProfessional" type="checkbox" defaultChecked={state.settings.anyProfessional} /> Permitir qualquer profissional disponível</label>
        <button className="button">Salvar regras da agenda</button>
      </form></section>
      <section className="paper"><h2>Bloqueios e feriados</h2><p>Deixe os horários vazios para bloquear o dia inteiro.</p>
        <form className="stack-form" onSubmit={addBlock}>
          <div className="editor-fields"><label>Primeiro dia<input type="date" name="day" min={today} required /></label><label>Último dia (opcional)<input type="date" name="endDay" min={today} /></label><label>Início<input type="time" name="start" /></label><label>Fim<input type="time" name="end" /></label></div>
          <label>Profissional<select name="professional"><option value="">Todo o salão</option>{state.professionals.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label>Motivo<input name="reason" placeholder="Feriado, folga ou intervalo especial" /></label>
          <button className="button"><Plus size={17} /> Adicionar bloqueio</button>
        </form>
        <div className="history">{state.blocks.length ? state.blocks.map((block) => <article key={block.id} className="entity-row"><div><strong>{block.reason}</strong><small>{localDate(block.day)}{block.endDay ? ' a ' + localDate(block.endDay) : ''} · {block.start ? `${block.start}–${block.end}` : 'Dia inteiro'} · {block.professional ? findPerson(state, block.professional) : 'Todo o salão'}</small></div>
          <button className="compact-link" onClick={() => { updateState((latest) => { latest.blocks = latest.blocks.filter((item) => item.id !== block.id); changeLog(latest, 'Bloqueio removido') }); setMessage('Bloqueio removido.') }}>Remover</button></article>) : <p className="muted">Nenhum bloqueio registrado.</p>}</div>
      </section>
    </div>
  </>
}

function Reports({ state }) {
  const today = dateKey()
  const [from, setFrom] = useState(today.slice(0, 7) + '-01')
  const [to, setTo] = useState(addDays(today, 30))
  const within = state.appointments.filter((item) => (!from || item.day >= from) && (!to || item.day <= to))
  const active = within.filter((item) => item.status !== 'cancelado')
  const complete = active.filter((item) => item.status === 'concluído')
  const firstByClient = new Map()
  state.appointments.filter((item) => item.status !== 'cancelado').forEach((item) => {
    const earlier = firstByClient.get(item.clientId)
    if (!earlier || item.day < earlier) firstByClient.set(item.clientId, item.day)
  })
  const unique = [...new Set(active.map((item) => item.clientId))]
  const fresh = unique.filter((id) => !from || firstByClient.get(id) >= from).length
  const group = (entries) => Object.entries(entries.reduce((counts, key) => ({ ...counts, [key]: (counts[key] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1])
  function download() {
    const rows = [['Dia','Hora','Código','Serviços','Profissional','Status','Preço demonstrativo'],
      ...within.map(item=>[item.day,clock(item.start),item.code,item.serviceNames.join(', '),findPerson(state,item.professional),item.status,item.total])]
    const csv = rows.map(row=>row.map(cell=>'"'+String(cell).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(';')).join('\r\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}))
    link.download = 'agenda-effe.csv'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  }
  const ranking = (items) => items.length ? <ol className="rank-list">{items.map(([label, count]) => <li key={label}><span>{label}</span><strong>{count}</strong></li>)}</ol> : <p className="empty">Sem registros neste período.</p>
  return <>
    <div className="toolbar"><button className="button" onClick={download}>Exportar CSV</button><label>De<input type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} /></label><label>Até<input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} /></label></div>
    <section className="paper report-stats"><dl>{[['Agendamentos', within.length], ['Cancelados', within.length - active.length], ['Clientes novos', fresh], ['Clientes recorrentes', unique.length - fresh], ['Receita estimada de demonstração', money(complete.reduce((total, item) => total + item.total, 0))]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><p className="muted">A receita estimada soma os preços demonstrativos de atendimentos marcados como concluídos.</p></section>
    <div className="admin-settings"><section className="paper"><h2>Serviços mais agendados</h2>{ranking(group(active.flatMap((item) => item.serviceNames)))}</section>
      <section className="paper"><h2>Atendimentos por profissional</h2>{ranking(group(complete.map((item) => findPerson(state, item.professional))))}</section></div>
  </>
}

function TeamAccounts({state}) {
  const [message,setMessage] = useState('')
  async function create(event) {
    event.preventDefault()
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form))
    const email = values.email.trim().toLowerCase()
    const salt = newId()
    const hash = await passwordHash(values.password,salt)
    if (readState().users.some(user=>user.email===email) || email.endsWith('@studioeffe.demo')) {
      setMessage('E-mail já utilizado ou reservado.')
      return
    }
    updateState(latest=>{
      latest.users.push({id:newId(),name:values.name,email,hash,salt,role:values.role,active:true})
      changeLog(latest,'Acesso criado para '+values.name)
    })
    form.reset()
    setMessage('Acesso local criado.')
  }
  function edit(id,patch) {
    updateState(latest=>{
      const user = latest.users.find(item=>item.id===id)
      Object.assign(user,patch)
      changeLog(latest,'Permissões atualizadas para '+user.name)
    })
  }
  return <section className="paper editor"><h2>Usuários da equipe</h2>
    <p>Cadastro local de demonstração. No celular, a demonstração permite acesso direto à gestão.</p>
    <form className="stack-form" onSubmit={create}><div className="editor-fields">
      <label>Nome<input name="name" required/></label><label>E-mail<input type="email" name="email" required/></label>
      <PasswordField minLength={8} autoComplete="new-password"/>
      <label>Perfil<select name="role"><option value="staff">Recepção</option><option value="admin">Gestão</option></select></label>
    </div><button className="button">Criar acesso</button></form>
    <p role="status">{message}</p>
    {state.users.map(user=><div key={user.id} className="entity-row"><strong>{user.name} · {user.email}</strong>
      <label>Perfil<select value={user.role} onChange={event=>edit(user.id,{role:event.target.value})}><option value="staff">Recepção</option><option value="admin">Gestão</option></select></label>
      <button className="compact-link" onClick={()=>edit(user.id,{active:!user.active})}>{user.active?'Desativar':'Reativar'}</button></div>)}
  </section>
}

function Settings({ state, demo }) {
  const [message, setMessage] = useState('')
  function save(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    updateState((latest) => {
      latest.business = { ...latest.business, ...Object.fromEntries(['name', 'address', 'postal', 'phone', 'instagram', 'whatsapp']
        .map((field) => [field, String(data.get(field)).trim()])) }
      latest.settings.payments = String(data.get('payments')).trim()
      latest.settings.staffCatalog = data.has('staffCatalog')
      changeLog(latest, 'Configurações gerais salvas')
    })
    setMessage('Configurações salvas neste navegador.')
  }
  return <>{demo && <TeamAccounts state={state}/>}{message && <p className="message" role="status">{message}</p>}<div className="admin-settings">
    <section className="paper"><h2>Dados do Studio</h2><form className="stack-form" onSubmit={save}>
      <label>Nome do salão<input name="name" required defaultValue={state.business.name} /></label>
      <label>Endereço<input name="address" required defaultValue={state.business.address} /></label>
      <div className="editor-fields"><label>CEP<input name="postal" required defaultValue={state.business.postal} /></label><label>Telefone<input name="phone" type="tel" required defaultValue={state.business.phone} /></label></div>
      <label>WhatsApp<input name="whatsapp" type="url" pattern="https://.*" required defaultValue={state.business.whatsapp} /></label>
      <label>Instagram<input name="instagram" type="url" pattern="https://.*" required defaultValue={state.business.instagram} /></label>
      <label>Formas de pagamento<input name="payments" required defaultValue={state.settings.payments} /></label>
      <fieldset><legend>Permissões da equipe no protótipo</legend><p>Gestão edita as configurações. Recepção trabalha com agenda e clientes.</p><label className="check"><input type="checkbox" name="staffCatalog" defaultChecked={state.settings.staffCatalog} /> Permitir que a recepção edite serviços e profissionais neste navegador</label></fieldset>
      <button className="button">Salvar dados</button></form></section>
    <section className="paper"><h2>Histórico de alterações</h2>{state.history.length ? <ul className="rank-list">{state.history.map((entry) => <li key={entry.id}><span>{entry.text}</span><small>{new Date(entry.date).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</small></li>)}</ul> : <p className="empty">Nenhuma alteração registrada.</p>}</section>
  </div></>
}

export default function Admin() {
  const mobile = useMobile()
  const { module } = useParams()
  const state = useStudio()
  const [session, setSession] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { teamRequest().then(data=>setSession({...data,member:sessionStorage.getItem('effe-member')})).catch((failure) => setError(failure.message)) }, [])
  if (!session) return <main className="team-login"><Brand /><p role="status">{error || 'Consultando acesso da equipe…'}</p><Link className="under-link" to="/">Voltar ao site</Link></main>
  const member = session.demo && state.users.find(user=>user.active && user.id===session.member)
  const direct = mobile && session.demo && !session.role && !member
  const role = direct ? 'admin' : session.role || member?.role
  if (!role) return <TeamLogin demo={session.demo} onLogin={setSession} />
  const admin = role === 'admin'
  const catalog = admin || !!state.settings.staffCatalog
  const visible = sections.filter(([, url]) => admin || !['/admin/horarios','/admin/configuracoes','/admin/relatorios'].includes(url))
  const route = '/admin' + (module ? '/' + module : '')
  const title = visible.find(([, url]) => url === route)?.[0]
  if (!title) return <Navigate replace to="/admin" />
  async function logout() {
    try { sessionStorage.removeItem('effe-member'); setSession({ demo:session.demo, ...await teamRequest('DELETE') }) }
    catch (failure) { setError(failure.message) }
  }
  const screens = {
    agenda: <Agenda state={state} />, clientes: <EntityManager key="clientes" state={state} type="clients" />,
    servicos: <EntityManager key="servicos" state={state} type="services" readOnly={!catalog} />,
    profissionais: <EntityManager key="profissionais" state={state} type="professionals" readOnly={!catalog} />,
    horarios: <Hours state={state} />, relatorios: <Reports state={state} />, configuracoes: <Settings state={state} demo={session.demo} />,
  }
  return <Workspace kind="admin" sideItems={visible} footer={direct ? <Link to="/conta"><UserRound size={17}/> Área do cliente</Link> : <button className="text-link" onClick={logout}><LogOut size={17} /> Sair da equipe</button>} topActions={<span className="role-badge"><ShieldCheck size={16} />{admin ? 'Gestão' : 'Recepção'}</span>}>
    <div className="page-heading"><span className="eyebrow"><i /> GESTÃO STUDIO EFFE</span><h1>{title}</h1><p>Operação de demonstração. As mudanças ficam neste navegador.</p></div>
    {error && <p className="message error" role="alert">{error}</p>}
    {module ? screens[module] : <Overview state={state} />}
  </Workspace>
}
