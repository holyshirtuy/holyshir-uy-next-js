'use client'

import { useState, type FormEvent } from 'react'
import { ArrowDown, ArrowRight, ArrowUpRight } from 'lucide-react'

const coverImage =
  'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Gemini_Generated_Image_atraqoatraqoatra-7L9gHGp2XkUXigQEoNmv9wifxKzb6c.jpg'

export default function ComingSoonPage() {
  const [code, setCode] = useState('')
  const [notice, setNotice] = useState('')

  function handleLookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!code.trim()) return
    setNotice('La consulta estará disponible muy pronto. Guarda tu código para volver a intentarlo.')
  }

  return (
    <div className="holy-shirt-site">
      <header className="site-header">
        <a className="wordmark" href="#inicio" aria-label="Holy Shirt, inicio">
          <span className="wordmark-name">HOLY SHIRT</span>
          <span className="wordmark-caption">BUENAS PRENDAS. BUENAS HISTORIAS.</span>
        </a>
        <nav className="site-nav" aria-label="Navegación principal">
          <a href="#catalogo">Catálogo</a>
          <a className="nav-lookup" href="#consulta">
            Consulta tu prenda <ArrowUpRight aria-hidden="true" />
          </a>
        </nav>
      </header>

      <main>
        <section className="hero" id="inicio" aria-labelledby="hero-title">
          <div className="hero-art" aria-hidden="true">
            <img src={coverImage} alt="" fetchPriority="high" />
          </div>
          <div className="hero-copy">
            <p className="eyebrow"><span className="status-dot" /> ALGO BUENO ESTÁ POR LLEGAR</p>
            <h1 id="hero-title">Nos vemos<br /><span>pronto.</span></h1>
            <p className="hero-tagline">THE PIECE YOU DIDN&apos;T KNOW YOU NEEDED</p>
            <a className="hero-link" href="#catalogo">
              Descubre lo que viene <ArrowDown aria-hidden="true" />
            </a>
          </div>
          <span className="hero-index" aria-hidden="true">01 — 03</span>
        </section>

        <section className="catalog-section" id="catalogo" aria-labelledby="catalog-title">
          <div className="section-kicker"><span>01</span><span>EL CATÁLOGO</span></div>
          <div className="catalog-content">
            <div>
              <p className="eyebrow muted-eyebrow">VISTE A TU MANERA</p>
              <h2 id="catalog-title">Menos ruido.<br /><span>Más identidad.</span></h2>
            </div>
            <div className="catalog-note">
              <span className="gold-rule" aria-hidden="true" />
              <p>Estamos preparando una selección de prendas hechas para convertirse en tus favoritas.</p>
              <span className="coming-label">NUEVAS PIEZAS · MUY PRONTO</span>
            </div>
          </div>
          <div className="catalog-bottomline"><span>HOLY SHIRT — EST. 2026</span><span>HECHO PARA SER TUYO</span></div>
        </section>

        <section className="lookup-section" id="consulta" aria-labelledby="lookup-title">
          <div className="lookup-intro">
            <div className="section-kicker"><span>02</span><span>DESPUÉS DE LA COMPRA</span></div>
            <p className="eyebrow muted-eyebrow">TU PRENDA, A UN CÓDIGO DE DISTANCIA</p>
            <h2 id="lookup-title">¿Ya tienes<br />la tuya?</h2>
            <p className="lookup-description">Muy pronto podrás consultar aquí los detalles de tu prenda con el código que recibiste al comprar.</p>
          </div>

          <div className="lookup-card">
            <span className="card-overline">CONSULTA TU PRENDA</span>
            <h3>Tu código te espera.</h3>
            <p>Estamos preparando este espacio para que encuentres toda la información de tu compra.</p>
            <form className="lookup-form" onSubmit={handleLookup}>
              <label htmlFor="garment-code">Código de tu prenda</label>
              <div className="input-row">
                <input
                  id="garment-code"
                  name="code"
                  type="text"
                  autoComplete="off"
                  placeholder="Ej. HS-2048"
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value)
                    setNotice('')
                  }}
                  required
                  aria-describedby="code-help lookup-notice"
                />
                <button type="submit" aria-label="Consultar código de prenda">
                  <ArrowRight aria-hidden="true" />
                </button>
              </div>
              <span className="form-help" id="code-help">El buscador estará activo cuando abramos la tienda.</span>
              <p className="form-notice" id="lookup-notice" aria-live="polite">{notice}</p>
            </form>
            <span className="card-stamp" aria-hidden="true">HS<br />01</span>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <a className="footer-wordmark" href="#inicio">HOLY SHIRT<span>®</span></a>
        <p>THE PIECE YOU DIDN&apos;T KNOW YOU NEEDED</p>
        <a className="back-to-top" href="#inicio">VOLVER ARRIBA ↑</a>
      </footer>
    </div>
  )
}
