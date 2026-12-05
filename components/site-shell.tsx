'use client'

import Link from 'next/link'
import { ArrowUp, Menu, X } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { navigation } from '@/lib/site-language'
import { LanguageSwitcher, ThemeSwitcher, useSitePreferences } from './site-preferences'
import { Button } from './ui/button'

function NavigationLinks({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useSitePreferences()
  return navigation.map(({ id, href }) => <Link key={id} href={href} onClick={onNavigate}>{t(id)}</Link>)
}

function MobileNavigation() {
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
      <NavigationLinks onNavigate={closeMenu} />
    </nav>
  </div>
}

export function SiteHeader() {
  const { t } = useSitePreferences()
  return <header className="site-header" id="inicio">
    <div className="site-banner font-mono" lang="en">INDEPENDENT STREETWEAR / NO RESTOCKS</div>
    <div className="header-inner editorial-container">
      <MobileNavigation />
      <Link className="brand-link" href="/" aria-label={`Holy Shirt — ${t('home')}`}>
        <img className="brand-light" src="/hs-brand-light.svg" alt="" width="72" height="56" />
        <img className="brand-dark" src="/hs-brand-dark.svg" alt="" width="72" height="56" />
      </Link>
      <nav className="site-nav" aria-label={t('nav')}><NavigationLinks /></nav>
      <div className="header-language"><LanguageSwitcher /></div>
    </div>
  </header>
}

export function SiteFooter() {
  const { t } = useSitePreferences()
  return <footer className="site-footer">
    <div className="editorial-container footer-inner">
      <div className="footer-main">
        <div className="flex flex-col items-start gap-4">
          <Link href="/" aria-label={`Holy Shirt — ${t('home')}`}><img src="/hs-mark-dark.svg" alt="" width="40" height="46" /></Link>
          <img src="/hs-slogan-white.svg" alt="The piece you didn’t know you needed." lang="en" width="260" height="11" />
        </div>
        <nav aria-label={t('nav')}><NavigationLinks /></nav>
      </div>
      <div className="footer-meta">
        <p className="font-mono">© HOLY SHIRT / 2026</p>
        <div className="footer-preferences"><LanguageSwitcher /><ThemeSwitcher /></div>
        <a className="back-to-top" href="#inicio">{t('top')} <ArrowUp aria-hidden="true" /></a>
      </div>
    </div>
  </footer>
}
