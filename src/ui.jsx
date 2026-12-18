import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import {
  ArrowDownToLine, ArrowLeft, ArrowRight, CalendarDays, CircleHelp, Clock3, Droplets, Hand,
  Menu, Scissors, Sparkles, UserRound, Wind, X,
} from 'lucide-react'
import { readState, STORE_EVENT } from './lib/store.js'

export const serviceIcons = { scissors: Scissors, wind: Wind, sparkles: Sparkles, droplets: Droplets, hand: Hand }
export function ServiceIcon({ name, size = 22 }) {
  const Icon = serviceIcons[name] || Sparkles
  return <Icon size={size} strokeWidth={1.45} aria-hidden="true" />
}

export function useStudio() {
  const [state, setState] = useState(readState)
  useEffect(() => {
    const refresh = () => setState(readState())
    window.addEventListener('storage', refresh)
    window.addEventListener(STORE_EVENT, refresh)
    return () => {
      window.removeEventListener('storage', refresh)
      window.removeEventListener(STORE_EVENT, refresh)
    }
  }, [])
  return state
}

export function Brand({ light = false }) {
  return <Link className={`brand ${light ? 'brand-light' : ''}`} to="/" aria-label="Studio Effe, início">
    <span className="brand-mark" aria-hidden="true">E</span>
    <span className="brand-type"><span>STUDIO</span><strong>Effe</strong><small>BAURU</small></span>
  </Link>
}


export function ScrollToPage() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0)
      return
    }
    const timer = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView())
    return () => cancelAnimationFrame(timer)
  }, [pathname, hash])
  return null
}

const InstallContext = createContext(null)
export function useInstall() { return useContext(InstallContext) }
export function InstallProvider({ children }) {
  const [prompt, setPrompt] = useState(null)
  const [installed, setInstalled] = useState(() => window.matchMedia('(display-mode: standalone)').matches || !!navigator.standalone)
  const dialog = useRef(null)
  useEffect(() => {
    const capture = (event) => { event.preventDefault(); setPrompt(event) }
    const complete = () => { setPrompt(null); setInstalled(true) }
    window.addEventListener('beforeinstallprompt', capture)
    window.addEventListener('appinstalled', complete)
    return () => {
      window.removeEventListener('beforeinstallprompt', capture)
      window.removeEventListener('appinstalled', complete)
    }
  }, [])
  async function install() {
    if (prompt) {
      try {
        await prompt.prompt()
        const { outcome } = await prompt.userChoice
        setPrompt(null)
        if (outcome === 'accepted') setInstalled(true)
        return
      } catch {
        setPrompt(null)
      }
    }
    dialog.current?.showModal()
  }
  const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  return <InstallContext.Provider value={install}>
    {children}
    <dialog ref={dialog} className="dialog">
      <div className="dialog-inner">
        <form method="dialog"><button className="icon-button close-dialog" aria-label="Fechar"><X size={22} /></button></form>
        <span className="eyebrow">Studio Effe no seu dispositivo</span>
        <h2>{installed ? 'Aplicativo instalado' : 'Instale o aplicativo'}</h2>
        {installed ? <p>Você já pode abrir o Studio Effe pela tela inicial ou pela lista de aplicativos.</p> :
          apple ? <p>No Safari, toque em <strong>Compartilhar</strong>, selecione <strong>Adicionar à Tela de Início</strong> e confirme em <strong>Adicionar</strong>.</p> :
          <p>Abra o menu do navegador e procure <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>. Se a opção não aparecer, experimente o Chrome ou o Edge.</p>}
        <p className="muted">A confirmação de horários precisa de conexão com a internet.</p>
      </div>
    </dialog>
  </InstallContext.Provider>
}

const siteLinks = [['Início', '/'], ['O salão', '/#studio'], ['Serviços', '/#servicos'], ['Profissionais', '/#equipe'], ['Galeria', '/#galeria'], ['Contato', '/#contato']]
export function SiteHeader() {
  const [open, setOpen] = useState(false)
  const install = useInstall()
  const { pathname, hash } = useLocation()
  return <header className="site-header">
    <div className="header-inner">
      <Brand />
      <button type="button" className="icon-button menu-toggle" aria-label={open ? 'Fechar menu' : 'Abrir menu'} aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      <nav id="site-nav" className={`site-nav ${open ? 'mobile-open' : ''}`} aria-label="Navegação principal">
        {siteLinks.map(([name, to]) => <Link key={to} to={to} className={pathname + hash === to ? 'current' : ''} onClick={() => setOpen(false)}>{name}</Link>)}
        <button className="text-link mobile-install" onClick={() => { setOpen(false); install() }}><ArrowDownToLine size={16} /> Instalar app</button>
        <Link className="mobile-install" to="/conta" onClick={() => setOpen(false)}>Minha conta</Link>
      </nav>
      <div className="header-actions">
        <button className="text-link install-nav" onClick={install}><ArrowDownToLine size={16} /> <span>Instalar app</span></button>
        <Link className="icon-button account-nav" to="/conta" aria-label="Minha conta" title="Minha conta"><UserRound size={20} strokeWidth={1.65} /></Link>
        <Link className="button header-book" to="/agendar">Agendar <ArrowRight size={17} /></Link>
      </div>
    </div>
  </header>
}

export function useMobile() {
  const [mobile, setMobile] = useState(() => window.innerWidth < 830)
  useEffect(() => {
    const query = window.matchMedia('(max-width: 829px)')
    const sync = () => setMobile(query.matches)
    sync()
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])
  return mobile
}

export function Workspace({ children, kind = 'booking', topActions, sideItems, footer }) {
  const mobile = useMobile()
  const [drawer, setDrawer] = useState(false)
  const [desktopOpen, setDesktopOpen] = useState(() => sessionStorage.getItem('team-menu') !== 'closed')
  const expanded = mobile ? drawer : kind !== 'admin' || desktopOpen
  function setExpanded(open) {
    if (mobile) return setDrawer(open)
    if (kind !== 'admin') return
    setDesktopOpen(open)
    sessionStorage.setItem('team-menu', open ? 'open' : 'closed')
  }
  function toggleMenu() { setExpanded(!expanded) }
  const isBooking = kind === 'booking'
  const defaultItems = [
    ['Agendar horário', '/agendar', CalendarDays],
    ['Meus agendamentos', '/meus-agendamentos', Clock3],
    ['Minha conta', '/conta', UserRound],
  ]
  return <div className={'work-shell '+(expanded?'expanded':'compact')} onKeyDown={event=>{if(event.key==='Escape') setExpanded(false)}}>
    <header className="work-top">{(mobile || !isBooking) && <button className="icon-button" aria-label={expanded?'Recolher menu':'Expandir menu'} aria-expanded={expanded} aria-controls="sidebar" onClick={toggleMenu}>{expanded?<X/>:<Menu/>}</button>}<Brand /><div className="work-top-actions"><span className="demo-chip">Modo demonstração</span>{topActions}</div></header>
    {mobile && expanded && <button className="nav-shade" aria-label="Fechar navegação" onClick={toggleMenu}/>}
    <aside className="work-side" id="sidebar" onClick={event=>{if(window.innerWidth<830 && event.target.closest('a')) setExpanded(false)}}>
      <nav aria-label={isBooking ? 'Área de agendamento' : 'Módulos da gestão'}>
        {(sideItems || defaultItems).map(([label, route, Icon]) => <NavLink title={label} aria-label={label} key={route} to={route} end={route === '/admin'}><Icon size={18} strokeWidth={1.65} /><span>{label}</span></NavLink>)}
      </nav>
      <div className="work-side-foot">
        {footer || <Link to="/#contato"><CircleHelp size={17} /> Contato do salão</Link>}
        <Link to="/"><ArrowLeft size={17} /> Voltar ao site</Link>
      </div>
    </aside>
    <main className="work-main" id="main">{children}</main>
  </div>
}
