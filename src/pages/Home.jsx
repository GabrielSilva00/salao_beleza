import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDownToLine, ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays, Camera, Check,
  Clock3, MapPin, MessageCircle, Smartphone,
} from 'lucide-react'
import { Brand, ServiceIcon, SiteHeader, useInstall, useStudio } from '../ui.jsx'
import { dayNames, money } from '../lib/schedule.js'

export default function Home() {
  const { business, settings, services, professionals } = useStudio()
  const [category, setCategory] = useState('Todos')
  const install = useInstall()
  const active = services.filter((item) => item.active)
  const categories = ['Todos', ...new Set(active.map((item) => item.category))]
  const mapQuery = encodeURIComponent(business.address + ' ' + business.postal)
  const directions = `https://www.google.com/maps/search/?api=1&query=${mapQuery}`
  const opening = settings.openDays.join() === '1,2,3,4,5,6' ? 'Segunda a sábado' : settings.openDays.map((day) => dayNames[day]).join(', ')
  return <>
    <a className="skip-link" href="#main">Ir para o conteúdo</a>
    <SiteHeader />
    <main id="main">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <span className="eyebrow hero-kicker"><i /> SALÃO DE BELEZA  /  BAURU, SP</span>
          <h1 id="hero-title">Studio<br /><em>Effe</em></h1>
          <p>Cortes, cor e unhas na Rodrigues Alves. Escolha o serviço e veja quem tem horário livre.</p>
          <div className="hero-actions">
            <Link className="button button-ivory" to="/agendar"><CalendarDays size={19} strokeWidth={1.6} /> Agendar meu horário <ArrowRight size={19} strokeWidth={1.5} /></Link>
            <a className="hero-link" href="#servicos">Ver serviços <ArrowDownRight size={16} /></a>
          </div>
        </div>
        <figure className="hero-photo">
          <img src="/images/capa.webp" alt="Retrato com cabelo castanho em movimento, em imagem ilustrativa" fetchPriority="high" />
          <figcaption>Imagem ilustrativa</figcaption>
        </figure>
      </section>
      <div className="quick-band">
        <div className="container quick-inner">
          <a href={directions} target="_blank" rel="noreferrer"><MapPin /><span><strong>Centro de Bauru</strong><small>{business.address.split(", Centro")[0]}</small></span><ArrowUpRight className="quick-arrow" size={15} /></a>
          <a href="#contato"><Clock3 /><span><strong>{settings.opens} às {settings.closes}</strong><small>{opening} · horários de demonstração</small></span></a>
          <a href={business.whatsapp} target="_blank" rel="noreferrer"><MessageCircle /><span><strong>Fale com o Studio</strong><small>{business.phone}</small></span><ArrowUpRight className="quick-arrow" size={15} /></a>
        </div>
      </div>
      <section id="servicos" className="section container service-section">
        <div className="section-head">
          <div><span className="eyebrow"><i /> MENU DE SERVIÇOS</span><h2>Cabelo, cor<br />e <em>unhas</em></h2></div>
          <p>Toque em um serviço para ver os horários. Catálogo e valores de demonstração.</p>
        </div>
        <div className="service-layout">
          <div>
            <div className="filters" aria-label="Categorias de serviços">
              {categories.map((item) => <button key={item} className={item === category ? 'selected' : ''} aria-pressed={item === category} onClick={() => setCategory(item)}>{item}</button>)}
            </div>
            <div className="service-list">
              {active.filter((item) => category === 'Todos' || item.category === category).map((item) =>
                <Link className="service-row" to={`/agendar?servico=${item.id}`} key={item.id}>
                  <span className="service-symbol"><ServiceIcon name={item.icon} /></span>
                  <span className="service-name"><strong>{item.name}</strong><small>{item.description}</small></span>
                  <span className="service-price"><strong>{money(item.price)}</strong><small>{item.minutes} min</small></span>
                  <ArrowUpRight size={19} strokeWidth={1.45} />
                </Link>)}
              {!active.some((item) => category === 'Todos' || item.category === category) && <p className="muted">Nenhum serviço nesta categoria.</p>}
            </div>
          </div>
          <figure className="service-photo"><img src={category === 'Unhas' ? '/images/unhas.webp' : '/images/hero.webp'} loading="lazy" alt={category === 'Unhas' ? 'Esmaltação bordô ilustrativa' : 'Mechas em tons de caramelo, imagem ilustrativa'} /><figcaption>Imagem ilustrativa</figcaption></figure>
        </div>
      </section>
      <section className="studio-section" id="studio">
        <div className="container studio-grid">
          <figure><img src="/images/studio.webp" alt="Composição ilustrativa de um salão com espelhos em arco" loading="lazy" /><figcaption>Imagem ilustrativa do ambiente</figcaption></figure>
          <div>
            <span className="eyebrow"><i /> O STUDIO</span>
            <h2>Na Rodrigues Alves, <em>8-37</em></h2>
            <p>Vai mudar a cor ou só acertar as pontas? Se estiver em dúvida sobre qual serviço reservar, mande uma foto de referência pelo WhatsApp.</p>
            <a className="under-link" href="#contato">Como chegar <ArrowUpRight size={18} /></a>
          </div>
        </div>
      </section>
      <section id="equipe" className="section container">
        <div className="section-head"><div><span className="eyebrow"><i /> PROFISSIONAIS</span><h2>Quem atende <em>você</em></h2></div><p>Selecione um perfil para consultar a agenda individual. Equipe ilustrativa.</p></div>
        <div className="team-grid">
          {professionals.filter((person) => person.active).map((person) => <article className="team-profile" key={person.id}>
            {person.image ? <img src={person.image} alt="" loading="lazy" /> : <div className="team-placeholder" aria-hidden="true">{person.name.charAt(0)}</div>}
            <div><h3>{person.name}</h3><p>{person.specialty}</p><p>{person.bio}</p></div>
            <Link className="icon-button round-arrow" to={`/agendar?profissional=${person.id}`} aria-label={`Agendar com ${person.name}`}><ArrowUpRight size={20} /></Link>
          </article>)}
        </div>
      </section>
      <section id="galeria" className="gallery-section">
        <div className="container gallery-grid">
          <div><span className="eyebrow"><i /> GALERIA</span><h2>Inspirações</h2><p>Imagens ilustrativas de cor, finalização e esmaltação. Veja as publicações do salão no Instagram.</p><a className="under-link" href={business.instagram} target="_blank" rel="noreferrer"><Camera size={19} /> @studioeffebauru <ArrowUpRight size={16} /></a></div>
          <img src="/images/mechas.webp" loading="lazy" alt="Ilustração fotográfica de ondas com mechas" />
          <img src="/images/unhas.webp" loading="lazy" alt="Ilustração fotográfica de esmaltação vinho" />
        </div>
      </section>
      <section id="app" className="section container">
        <div className="app-feature">
          <div>
            <span className="eyebrow"><i /> APLICATIVO STUDIO EFFE</span>
            <h2>Um toque para <em>voltar à agenda</em></h2>
            <p>Instale pelo navegador e volte aos seus horários direto da tela inicial do seu dispositivo.</p>
            <button className="button" onClick={install}><ArrowDownToLine size={18} /> Instalar aplicativo <ArrowRight size={18} /></button>
          </div>
          <div className="phone-preview" aria-hidden="true">
            <div className="phone-notch" /><div className="phone-header"><span>E</span> Studio Effe</div>
            <div className="phone-body"><small>AGENDAMENTO</small><strong>Escolha seu horário</strong><div className="phone-calendar">{['Seg','Ter','Qua','Qui','Sex'].map((day, index) => <span key={day}>{day}<b className={index === 2 ? 'picked' : ''}>{12 + index}</b></span>)}</div>
              <div className="phone-times"><span>10:00</span><span className="picked">10:30</span><span>11:00</span></div><div className="phone-confirm"><Check size={14} /> Revisar agendamento</div>
              <div className="phone-foot"><Smartphone size={13} /> Prévia do aplicativo</div>
            </div>
          </div>
        </div>
      </section>
      <section id="contato" className="contact-section">
        <div className="container contact-grid">
          <div><span className="eyebrow"><i /> CONTATO & LOCALIZAÇÃO</span><h2>Como chegar</h2>
            <address><MapPin size={19} /><span>{business.address}<br />CEP {business.postal}</span></address>
            <p><Clock3 size={18} /><span>{opening}, {settings.opens} às {settings.closes}<br /><small>Horários de demonstração</small></span></p>
            <a className="under-link" href={business.whatsapp} target="_blank" rel="noreferrer"><MessageCircle size={18} /> {business.phone} <ArrowUpRight size={16} /></a>
          </div>
          <div className="map-frame">
            <iframe title="Mapa de localização do Studio Effe" src={`https://maps.google.com/maps?q=${mapQuery}&output=embed`} referrerPolicy="no-referrer" loading="lazy" />
            <a href={directions} target="_blank" rel="noreferrer">Abrir no Google Maps <ArrowUpRight size={17} /></a>
          </div>
        </div>
      </section>
    </main>
    <footer className="site-footer">
      <div className="container footer-grid"><Brand light /><nav aria-label="Rodapé"><Link to="/agendar">Agendamento</Link><Link to="/meus-agendamentos">Minhas reservas</Link><Link to="/admin">Acesso da equipe</Link></nav>
        <a className="footer-social" href={business.instagram} target="_blank" rel="noreferrer"><Camera size={18} /> @studioeffebauru</a></div>
      <div className="container footer-end"><span>Studio Effe · Bauru, SP</span><span>Protótipo. Reservas de teste ficam neste navegador.</span></div>
    </footer>
  </>
}
