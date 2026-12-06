'use client'

import type { StaticImageData } from 'next/image'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { useId } from 'react'
import { CampaignPhoto, SectionHeading } from './campaign-sections'
import { useSitePreferences } from './site-preferences'
import { buttonVariants } from './ui/button'
import { cn } from '@/lib/utils'

export const earlyAccessHref = '/acceso-anticipado'

const copy = {
  es: {
    intro: 'Recibí noticias sobre los próximos drops y avisos de acceso anticipado.',
    email: 'Correo electrónico', emailExample: 'tu@email.com', phone: 'WhatsApp (opcional)',
    emailConsent: 'Acepto recibir novedades y avisos de lanzamiento por correo.',
    phoneConsent: 'Quiero recibir también avisos por WhatsApp.',
    details: 'Ver acceso anticipado',
    notice: 'El registro no reserva una prenda ni garantiza disponibilidad, acceso o compra. Podés cancelar las comunicaciones cuando quieras.',
    privacy: 'La política de privacidad estará disponible antes de abrir el registro.',
    photoAlt: 'Persona sentada en un sillón de madera con una remera cruda Holy Shirt',
  },
  en: {
    intro: 'Get news about upcoming drops and early-access announcements.',
    email: 'Email address', emailExample: 'you@email.com', phone: 'WhatsApp (optional)',
    emailConsent: 'I agree to receive news and launch announcements by email.',
    phoneConsent: 'I also want to receive announcements by WhatsApp.',
    details: 'View early access',
    notice: 'Signing up does not reserve a garment or guarantee availability, access, or purchase. You can unsubscribe at any time.',
    privacy: 'The privacy policy will be available before sign-ups open.',
    photoAlt: 'Person sitting in a wooden chair wearing an off-white Holy Shirt tee',
  },
} as const

export function EarlyAccessForm({ variant }: { variant: 'full' | 'compact' }) {
  const { locale, t } = useSitePreferences()
  const text = copy[locale]
  const id = useId()
  const full = variant === 'full'
  const cta = cn(buttonVariants({ size: 'site-control' }), 'campaign-cta')

  const emailField = <div className="early-field">
    <label htmlFor={`${id}-email`} className={full ? undefined : 'sr-only'}>{text.email}</label>
    <input id={`${id}-email`} type="email" placeholder={full ? text.emailExample : t('email')} required disabled aria-describedby={full ? undefined : `${id}-pending`} />
  </div>

  return <div className={cn('early-form', full && 'early-form-full')}>
    {full ? <fieldset disabled aria-describedby={`${id}-pending`}>
      <legend className="sr-only">{t('signUp')}</legend>
      <div className="early-controls">
        {emailField}
        <div className="early-field">
          <label htmlFor={`${id}-phone`}>{text.phone}</label>
          <input id={`${id}-phone`} type="tel" placeholder="+598 9X XXX XXX" disabled />
        </div>
        <div className="early-consents">
          <label><input type="checkbox" required disabled />{text.emailConsent}</label>
          <label><input type="checkbox" disabled />{text.phoneConsent}</label>
        </div>
        <button type="button" className={cta} disabled>{t('signUp')}<ArrowUpRight aria-hidden="true" data-icon="inline-end" /></button>
      </div>
    </fieldset> : <div className="early-controls">
      {emailField}
      <Link className={cta} href={earlyAccessHref}>{text.details}<ArrowUpRight aria-hidden="true" data-icon="inline-end" /></Link>
    </div>}
    <p id={`${id}-pending`} className="early-pending">{t('earlyPending')}</p>
    {full && <>
      <p className="early-notice">{text.notice}</p>
      <p className="early-privacy">{text.privacy}</p>
    </>}
  </div>
}

export function EarlyAccessTeaser() {
  const { locale } = useSitePreferences()
  const headingId = useId()
  return <section id="acceso-anticipado" className="early-access editorial-container" aria-labelledby={headingId}>
    <div>
      <SectionHeading id={headingId} kicker="04 / NEXT RELEASE" title={<span lang="en">BE THERE FIRST.</span>} />
      <p>{copy[locale].intro}</p>
    </div>
    <EarlyAccessForm variant="compact" />
  </section>
}

export function EarlyAccessPage({ photo }: { photo?: StaticImageData }) {
  const { locale } = useSitePreferences()
  return <main className="early-page">
    <div className="early-photo">
      {photo && <CampaignPhoto photo={{ src: photo, alt: copy[locale].photoAlt }} sizes="(min-width: 64rem) 48vw, 100vw" priority />}
    </div>
    <section className="early-page-content" aria-labelledby="early-page-title">
      <div className="early-page-intro">
        <p className="section-kicker" lang="en">HOLY SHIRT / EARLY ACCESS</p>
        <h1 id="early-page-title" lang="en">BE THERE<br />FIRST.</h1>
        <p>{copy[locale].intro}</p>
      </div>
      <EarlyAccessForm variant="full" />
    </section>
  </main>
}
