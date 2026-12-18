import '@fontsource/great-vibes/latin-400.css'
import React, { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom'
import '@fontsource/dm-sans/latin-400.css'
import '@fontsource/dm-sans/latin-500.css'
import '@fontsource/dm-sans/latin-600.css'
import '@fontsource/dm-sans/latin-700.css'
import '@fontsource/cormorant-garamond/latin-400.css'
import '@fontsource/cormorant-garamond/latin-500.css'
import '@fontsource/cormorant-garamond/latin-500-italic.css'
import './styles.css'
import { Brand, InstallProvider, ScrollToPage } from './ui.jsx'
import Home from './pages/Home.jsx'
import Booking from './pages/Booking.jsx'
import Account, { MyBookings } from './pages/Account.jsx'

const Admin = lazy(() => import('./pages/Admin.jsx'))

function BookingRoute() {
  const location = useLocation()
  return <Booking key={location.search} />
}
function Missing() {
  return <main className="team-login"><Brand /><h1>Página indisponível</h1><Link className="button" to="/">Voltar ao início</Link></main>
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter><InstallProvider><ScrollToPage />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/agendar" element={<BookingRoute />} />
        <Route path="/meus-agendamentos" element={<MyBookings />} />
        <Route path="/conta" element={<Account key="login" />} />
        <Route path="/cadastro" element={<Account key="register" create />} />
        <Route path="/admin/:module?" element={<Suspense fallback={<main className="team-login"><p role="status">Carregando painel…</p></main>}><Admin /></Suspense>} />
        <Route path="*" element={<Missing />} />
      </Routes>
    </InstallProvider></BrowserRouter>
  </React.StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
}
