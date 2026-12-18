import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CalendarDays, Eye, EyeOff, Search } from 'lucide-react'
import { Brand, useMobile, useStudio, Workspace } from '../ui.jsx'
import { canChange, clock, dateLabel, money, normalizePhone, validContact } from '../lib/schedule.js'
import { changeLog, passwordHash, readState, sessionClient, setClient, updateState } from '../lib/store.js'
import { saveGuestAccess } from './Booking.jsx'

export function PasswordField({ label = 'Senha', name = 'password', autoComplete = 'current-password', minLength, required = true }) {
  const [visible, setVisible] = useState(false)
  return <label>{label}
    <span className="password-input"><input name={name} type={visible ? 'text' : 'password'} autoComplete={autoComplete} minLength={minLength} required={required} />
      <button type="button" className="icon-button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button>
    </span>
  </label>
}

export default function Account({ create = false }) {
  const state = useStudio()
  const client = sessionClient()
  const navigate = useNavigate()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [recovery, setRecovery] = useState(false)
  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setMessage('')
    setBusy(true)
    const form = Object.fromEntries(new FormData(event.currentTarget))
    const email = form.email.trim().toLowerCase()
    try {
      if (create) {
        if (!validContact({ ...form, email })) throw new Error('Confira o nome, telefone e e-mail.')
        if (form.password !== form.confirmation) throw new Error('As senhas precisam ser iguais.')
        const salt = crypto.randomUUID()
        const hash = await passwordHash(form.password, salt)
        const saved = updateState((latest) => {
          if (latest.clients.some((item) => item.account && item.email.toLowerCase() === email)) throw new Error('Este e-mail já tem conta de demonstração.')
          // Creating a local account does not grant access to guest bookings.
          const item = { id: crypto.randomUUID(), name: form.name.trim(), phone: form.phone.trim(), email, account: { salt, hash } }
          latest.clients.push(item)
          return item
        })
        setClient(saved.id)
      } else {
        const match = readState().clients.find((item) => item.account && item.email.toLowerCase() === email)
        if (!match || await passwordHash(form.password, match.account.salt) !== match.account.hash) throw new Error('E-mail ou senha inválidos neste navegador.')
        setClient(match.id)
      }
      navigate('/meus-agendamentos')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setBusy(false)
    }
  }
  const mobile = useMobile()
  if (mobile && client) {
    const next = state.appointments.filter(item => item.clientId === client.id && canChange(item, 0))
      .sort((a,b) => a.day.localeCompare(b.day) || a.start-b.start)[0]
    function saveProfile(event) {
      event.preventDefault()
      const data = Object.fromEntries(new FormData(event.currentTarget))
      if (!validContact(data)) return setMessage('Confira o nome e o telefone.')
      updateState(latest => Object.assign(latest.clients.find(item => item.id === client.id), data))
      setMessage('Perfil atualizado.')
    }
    return <Workspace topActions={<button className="text-link" onClick={()=>{setMessage('');setClient(null)}}>Sair</button>}>
      <section className="profile">
        <div className="welcome"><span>MINHA CONTA</span><h1>Olá, {client.name.split(' ')[0]}.</h1>
          <p>{next ? next.serviceNames.join(', ') + ' · ' + dateLabel(next.day) + ' às ' + clock(next.start) : 'Você ainda não tem horários marcados.'}</p>
          <Link className="button button-ivory" to={next?'/meus-agendamentos':'/agendar'}>{next?'Ver reserva':'Escolher horário'} <ArrowRight size={18}/></Link>
        </div>
        <form className="stack-form" onSubmit={saveProfile}><h2>Dados pessoais</h2>
          <label>Nome completo<input name="name" required defaultValue={client.name}/></label>
          <label>Telefone<input type="tel" name="phone" required defaultValue={client.phone}/></label>
          <label>E-mail de acesso<input readOnly value={client.email}/></label>
          <button className="button">Salvar alterações</button><p role="status">{message}</p>
        </form>
      </section>
    </Workspace>
  }
  return <main className="account-layout">
    <div className="account-visual"><Brand light /><figure><img src={mobile ? '/images/capa.webp' : '/images/studio.webp'} alt="Studio Effe · imagem ilustrativa" /><figcaption>Imagem ilustrativa</figcaption></figure></div>
    <section className="account-content">
      <Link className="under-link" to="/"><ArrowLeft size={17} /> Voltar ao site</Link>
      <span className="eyebrow"><i /> ÁREA DO CLIENTE</span>
      {client ? <><h1>Olá, <em>{client.name.split(' ')[0]}.</em></h1><p>Você entrou na sua conta de demonstração neste navegador.</p>
        <div className="action-row"><Link className="button" to="/meus-agendamentos">Meus agendamentos <ArrowRight size={17} /></Link><button className="button button-outline" onClick={() => setClient(null)}>Sair</button></div>
      </> : <>
        <h1>{create ? <>Crie sua <em>conta.</em></> : <>Entre na sua <em>conta.</em></>}</h1>
        <p>{create ? 'Cadastre-se para reunir seus próximos agendamentos de demonstração.' : 'Consulte as reservas feitas com sua conta neste navegador.'}</p>
        <form className="stack-form" onSubmit={submit}>
          {create && <><label>Nome completo<input name="name" autoComplete="name" required minLength={3} maxLength={100} /></label><label>Telefone<input name="phone" type="tel" autoComplete="tel" required /></label></>}
          <label>E-mail<input name="email" type="email" autoComplete="email" required /></label>
          <PasswordField autoComplete={create ? 'new-password' : 'current-password'} minLength={create ? 8 : undefined} />
          {create && <PasswordField label="Confirme sua senha" name="confirmation" autoComplete="new-password" minLength={8} />}
          {message && <p role="alert" className="message error">{message}</p>}
          <button className="button" disabled={busy}>{busy ? 'Aguarde…' : create ? 'Criar conta de teste' : 'Entrar'} <ArrowRight size={18} /></button>
        </form>
        <div className="account-links">
          <Link className="under-link" to={create ? '/conta' : '/cadastro'}>{create ? 'Já tenho conta' : 'Criar uma conta'}</Link>
          {!create && <button className="compact-link" onClick={() => setRecovery(!recovery)} aria-expanded={recovery}>Esqueci minha senha</button>}
        </div>
        {recovery && <p className="hint">A recuperação por e-mail precisa de um serviço de envio. Este protótipo guarda a conta somente no navegador em que ela foi criada.</p>}
        <Link className="text-link" to="/agendar">Agendar sem entrar <ArrowRight size={16} /></Link>
      </>}
    </section>
  </main>
}

export function MyBookings() {
  const state = useStudio()
  const client = sessionClient()
  const [guestCode, setGuestCode] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const bookings = state.appointments.filter((item) => item.clientId === client?.id || item.code === guestCode)
    .sort((a, b) => (a.day + clock(a.start)).localeCompare(b.day + clock(b.start)))

  function lookup(event) {
    event.preventDefault()
    setError('')
    setGuestCode('')
    const data = Object.fromEntries(new FormData(event.currentTarget))
    const booking = state.appointments.find((item) => item.code === data.code.trim().toUpperCase() &&
      normalizePhone(item.contact.phone) === normalizePhone(data.phone))
    if (!booking) { setError('Reserva não encontrada neste navegador. Confira o código e o telefone.'); return }
    saveGuestAccess(booking)
    setGuestCode(booking.code)
  }

  function cancel(booking) {
    if (!window.confirm('Cancelar esta reserva de demonstração?')) return
    try {
      updateState((latest) => {
        const entry = latest.appointments.find((item) => item.id === booking.id)
        if (!entry || !canChange(entry, latest.settings.cancelLead)) throw new Error('O prazo de cancelamento terminou.')
        entry.status = 'cancelado'
        changeLog(latest, `Cancelado ${entry.code}`)
      })
      setMessage('Reserva cancelada. O horário voltou para a agenda de demonstração.')
    } catch (failure) { setError(failure.message) }
  }

  return <Workspace><div className="page-heading"><span className="eyebrow"><i /> ÁREA DO CLIENTE</span><h1>Meus agendamentos</h1><p>Consulte as reservas salvas neste navegador.</p></div>
    <div className="lookup-grid">
      <section className="paper"><h2>Buscar pelo código</h2><p>Informe o código recebido na confirmação e o telefone usado na reserva.</p>
        <form className="stack-form" onSubmit={lookup}>
          <label>Código<input required name="code" placeholder="EF-…" /></label>
          <label>Telefone<input required type="tel" name="phone" autoComplete="tel" /></label>
          <button className="button"><Search size={17} /> Buscar reserva</button>
        </form>
        {error && <p className="message error" role="alert">{error}</p>}
        {!client && <p><Link className="under-link" to="/conta">Entrar na minha conta <ArrowRight size={16} /></Link></p>}
      </section>
      <section className="paper"><h2>Reservas encontradas</h2>
        {message && <p className="message" role="status">{message}</p>}
        {!bookings.length && <div className="empty"><CalendarDays size={25} /><p>Nenhuma reserva para exibir.</p><Link className="under-link" to="/agendar">Agendar um horário</Link></div>}
        {bookings.map((booking) => <article className="reservation" key={booking.id}>
          <span className="status-label" data-status={booking.status}>{booking.status}</span><h3>{booking.serviceNames.join(', ')}</h3>
          <p>{dateLabel(booking.day)} às {clock(booking.start)} em Bauru · {booking.duration} min · {money(booking.total)}</p>
          <p>{state.professionals.find((item) => item.id === booking.professional)?.name} · <strong>{booking.code}</strong></p>
          <div className="action-row">
            {canChange(booking, state.settings.rescheduleLead) && <Link to={`/agendar?editar=${booking.code}`} className="button button-outline">Reagendar</Link>}
            {canChange(booking, state.settings.cancelLead) && <button className="compact-link" onClick={() => cancel(booking)}>Cancelar</button>}
          </div>
        </article>)}
      </section>
    </div>
  </Workspace>
}
