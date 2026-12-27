'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ArrowUp, Menu, X } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { navigation } from '@/lib/site-language'
import { LanguageSwitcher, ThemeSwitcher, useSitePreferences } from './site-preferences'
import { Button } from './ui/button'

function NavigationLinks({ onNavigate, prelaunch = false }: { onNavigate?: () => void; prelaunch?: boolean }) {
  const { t, locale } = useSitePreferences()
  const path = usePathname()
  if (prelaunch) return <><Link href="/" aria-current={path === '/' ? 'page' : undefined} onClick={onNavigate}>{t('home')}</Link><Link href="/acceso-anticipado" aria-current={path === '/acceso-anticipado' ? 'page' : undefined} onClick={onNavigate}>{locale === 'es' ? 'Acceso anticipado' : 'Early access'}</Link></>
  const storefront = path === '/catalogo' || path.startsWith('/producto/')
  return navigation.map(({ id, href }) => <Link key={id}
    href={href}
    data-active={path === href || (storefront && id === 'catalog') || (id === 'collectionsNav' && (path.startsWith('/colecciones/') || path === '/archivo'))}
    aria-current={path === href ? 'page' : undefined}
    onClick={onNavigate}>{t(id)}</Link>)
}

function MobileNavigation({ prelaunch }: { prelaunch: boolean }) {
  const { t } = useSitePreferences()
  const [open, setOpen] = useState(false)
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const Icon = open ? X : Menu

  function closeMenu() {
    setOpen(false)
    trigger.current?.focus()
  }

  return <div className="mobile-navigation" onKeyDown={(event) => {
    if (event.key === 'Escape' && open) {
      event.stopPropagation()
      closeMenu()
    }
  }}>
    <Button ref={trigger} variant="ghost" size="site-icon" aria-label={t('menu')} aria-controls={id} aria-expanded={open} onClick={() => setOpen(!open)}>
      <Icon aria-hidden="true" />
    </Button>
    <nav className="mobile-menu editorial-container" id={id} hidden={!open} aria-label={t('nav')}>
      <NavigationLinks onNavigate={closeMenu} prelaunch={prelaunch} />
    </nav>
  </div>
}

export function SiteHeader({ prelaunch = false }: { prelaunch?: boolean }) {
  const { t } = useSitePreferences()
  const pathname = usePathname()
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return null
  return <header className="site-header" id="inicio">
    <div className="site-banner font-mono"><span lang="en">INDEPENDENT STREETWEAR / NO RESTOCKS</span><Link href="/arrepentimiento" className="consumer-header-link" lang="es" prefetch={false}>Botón de arrepentimiento</Link></div>
    <div className="header-inner editorial-container">
      <MobileNavigation prelaunch={prelaunch} />
      <Link className="brand-link" href="/" aria-label={`Holy Shirt — ${t('home')}`}>
        <span className="brand-wordmark" aria-hidden="true" />
      </Link>
      <nav className="site-nav" aria-label={t('nav')}><NavigationLinks prelaunch={prelaunch} /></nav>
      <div className="header-language"><LanguageSwitcher /></div>
    </div>
  </header>
}

export function SiteFooter({ prelaunch = false }: { prelaunch?: boolean }) {
  const { t, locale } = useSitePreferences()
  const pathname = usePathname()
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return null
  return <footer className="site-footer">
    <div className="editorial-container footer-inner">
      <div className="footer-main">
        <div className="flex flex-col items-start gap-4">
          <Link className="footer-brand font-display" href="/" aria-label={`Holy Shirt — ${t('home')}`}>HOLY SHIRT</Link>
          <p className="footer-slogan font-mono" lang="en">THE PIECE YOU DIDN’T KNOW YOU NEEDED.</p>
        </div>
        <nav aria-label={t('nav')}><NavigationLinks prelaunch={prelaunch} />{!prelaunch && <Link href="/archivo" aria-current={pathname === '/archivo' ? 'page' : undefined}>{locale === 'es' ? 'Archivo' : 'Archive'}</Link>}</nav>
      </div>
      <nav className="consumer-footer-links" aria-label={locale === "es" ? "Información de compra" : "Purchase information"}>
        {!prelaunch && <Link href="/condiciones-de-compra" prefetch={false}>{locale === "es" ? "Condiciones de compra" : "Purchase terms"}</Link>}
        <Link href="/arrepentimiento" lang="es" prefetch={false}>Botón de arrepentimiento</Link>
      </nav>
      <div className="footer-meta">
        <p className="font-mono">© HOLY SHIRT / 2026</p>
        <div className="footer-preferences"><LanguageSwitcher /><ThemeSwitcher /></div>
        <a className="back-to-top" href="#inicio">{t('top')} <ArrowUp aria-hidden="true" /></a>
      </div>
    </div>
  </footer>
}
