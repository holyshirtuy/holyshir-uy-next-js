'use client'

import type { StaticImageData } from 'next/image'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { useId, useRef, useState, type FormEvent } from 'react'
import { CampaignPhoto, SectionHeading } from './campaign-sections'
import { useSitePreferences } from './site-preferences'
import { buttonVariants } from './ui/button'
import { cn } from '@/lib/utils'
import { EARLY_ACCESS_CLIENT_TIMEOUT_MS, EARLY_ACCESS_CONSENT_VERSION } from '@/lib/early-access'
import { earlyAccessConsentDraft, EARLY_ACCESS_CONSENT_DRAFT_VERSION } from '@/lib/early-access-consent-draft'
import { EarlyAccessTurnstile } from './early-access-turnstile'

export const earlyAccessHref = '/acceso-anticipado'

const copy = {
  es: {
    intro: 'Recibí noticias sobre los próximos drops y avisos de acceso anticipado.',
    email: 'Correo electrónico', emailExample: 'tu@email.com',
    emailConsent: 'Acepto recibir notificaciones por correo sobre todos los drops, promociones e información de HOLY SHIRT.',
    details: 'Ver acceso anticipado',
    notice: 'El registro no reserva una prenda ni garantiza disponibilidad, acceso o compra. Podés cancelar las comunicaciones cuando quieras.',
    privacy: 'La política de privacidad estará disponible antes de abrir el registro.',
    photoAlt: 'Persona sentada en un sillón de madera con una remera cruda Holy Shirt',
  },
  en: {
    intro: 'Get news about upcoming drops and early-access announcements.',
    email: 'Email address', emailExample: 'you@email.com',
    emailConsent: 'I agree to receive email notifications about all drops, promotions and news from HOLY SHIRT.',
    details: 'View early access',
    notice: 'Signing up does not reserve a garment or guarantee availability, access, or purchase. You can unsubscribe at any time.',
    privacy: 'The privacy policy will be available before sign-ups open.',
    photoAlt: 'Person sitting in a wooden chair wearing an off-white Holy Shirt tee',
  },
} as const

export function EarlyAccessForm({ variant, whatsapp = null, emailAccess = null, v3SiteKey, privacyHref }: { variant: 'full' | 'compact'; whatsapp?: Record<'es' | 'en', string> | null; emailAccess?: { contactHref: string } | null; v3SiteKey?: string; privacyHref?: string }) {
  const { locale, t } = useSitePreferences()
  const text = copy[locale]
  const id = useId()
  const full = variant === 'full'
  const cta = cn(buttonVariants({ size: 'site-control' }), 'campaign-cta')
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [adult, setAdult] = useState(false)
  const [state, setState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const pending = useRef(false)
  const [turnstileToken, setTurnstileToken] = useState('')
  const [generation, setGeneration] = useState(0)
  const endpoint = v3SiteKey ? '/api/early-access/v3/registro' : '/api/early-access'
  const requiresAdult = Boolean(v3SiteKey && privacyHref)
  const v3Success = privacyHref
    ? (locale === 'es' ? 'Recibimos tu solicitud. Si corresponde, revisá tu correo para confirmar la suscripción.' : 'We received your request. Check your email to confirm your subscription, if applicable.')
    : (locale === 'es' ? 'Recibimos tu solicitud. Si corresponde, revisá el buzón de ensayo.' : 'Request received. Check the test mailbox if applicable.')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if ((!emailAccess && !v3SiteKey) || !consent || (requiresAdult && !adult) || pending.current || (v3SiteKey && !turnstileToken)) return
    pending.current = true
    setState('loading')
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
        body: JSON.stringify(v3SiteKey
          ? { email, consent, consentVersion: EARLY_ACCESS_CONSENT_DRAFT_VERSION, locale, turnstileToken, ...(requiresAdult ? { adult } : {}) }
          : { email, consent, consentVersion: EARLY_ACCESS_CONSENT_VERSION, locale }),
        signal: AbortSignal.timeout(v3SiteKey ? 18000 : EARLY_ACCESS_CLIENT_TIMEOUT_MS),
      })
      if (v3SiteKey ? response.status !== 202 : !response.ok || (await response.json())?.status !== 'registered') {
        throw new Error('registration')
      }
      setState('success')
      setEmail('')
      setConsent(false)
      setAdult(false)
    } catch { setState('error') } finally {
      pending.current = false
      if (v3SiteKey) {
        setTurnstileToken('')
        setGeneration(value => value + 1)
      }
    }
  }

  if (emailAccess || v3SiteKey) return <div className={cn('early-form', full && 'early-form-full')}>
    <form className="early-email-form" method="post" action={endpoint} onSubmit={submit}>
      <div className="early-field">
        <label htmlFor={`${id}-email`}>{text.email}</label>
        <input id={`${id}-email`} type="email" autoComplete="email" maxLength={254} placeholder={text.emailExample} value={email} onChange={event => { setEmail(event.target.value); if (state !== 'loading') setState('idle') }} required disabled={state === 'loading'} />
      </div>
      <div className="early-consents"><label><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} required disabled={state === 'loading'} />{v3SiteKey ? earlyAccessConsentDraft[locale].checkbox : text.emailConsent}</label></div>
      {requiresAdult && <div className="early-consents"><label><input type="checkbox" checked={adult} onChange={event => setAdult(event.target.checked)} required disabled={state === 'loading'} />{locale === 'es' ? 'Tengo 18 años o más.' : 'I am 18 or older.'}</label></div>}
      {v3SiteKey && privacyHref && <p className="early-privacy-copy">{locale === 'es' ? 'La suscripción es voluntaria. Podés darte de baja en cualquier momento. ' : 'Signing up is voluntary. You can unsubscribe at any time. '}<Link href={privacyHref}>{locale === 'es' ? 'Política de privacidad' : 'Privacy Policy'}</Link>.</p>}
      {v3SiteKey && !privacyHref && <p className="early-privacy-copy">{locale === 'es' ? 'Vista de prueba. Usá únicamente el buzón de ensayo acordado.' : 'Test preview. Use the agreed test mailbox only.'}</p>}
      {!v3SiteKey && emailAccess && <p className="early-privacy-copy">{locale === 'es' ? 'HOLY SHIRT guardará tu correo y el consentimiento para enviarte notificaciones de drops, promociones e información de la marca. Podés solicitar acceso, corrección, baja o eliminación por ' : 'HOLY SHIRT will store your email and consent to send drop notifications, promotions and brand news. You can request access, correction, withdrawal or deletion via '}<a href={emailAccess.contactHref} rel="noreferrer">WhatsApp</a>.</p>}
      {v3SiteKey && <EarlyAccessTurnstile siteKey={v3SiteKey} onToken={setTurnstileToken} generation={generation} locale={locale} />}
      <button type="submit" className={cta} disabled={!consent || (requiresAdult && !adult) || state === 'loading' || (!!v3SiteKey && !turnstileToken)}>{state === 'loading' ? (locale === 'es' ? 'Registrando…' : 'Registering…') : t('signUp')}<ArrowUpRight aria-hidden="true" data-icon="inline-end" /></button>
      {state === 'success' && <p className="early-result" role="status">{v3SiteKey ? v3Success : locale === 'es' ? '¡Listo! Tu solicitud quedó registrada. No implica reserva ni compra.' : 'Done! Your request has been registered. It does not reserve or purchase a piece.'}</p>}
      {state === 'error' && <p className="early-result early-result-error" role="alert">{locale === 'es' ? 'No pudimos confirmar el registro. Probá nuevamente en unos minutos.' : 'We could not confirm registration. Please try again in a few minutes.'}</p>}
    </form>
    <p className="early-notice">{text.notice}</p>
  </div>


  if (whatsapp) return <div className={cn('early-form', full && 'early-form-full')}>
    <p className="early-notice">{locale === 'es' ? 'Al enviar el mensaje, solicitás recibir avisos sobre DROP 001 por WhatsApp. Usaremos tu número y mensaje solo para estos avisos. Podés pedir la baja por el mismo chat.' : 'By sending the message, you request DROP 001 announcements via WhatsApp. We will use your number and message only for these updates. You can unsubscribe in the same chat.'}</p>
    <a className={cta + ' early-whatsapp-cta'} href={whatsapp[locale]} rel="noreferrer">{locale === 'es' ? 'Quiero acceso anticipado' : 'I want early access'}<ArrowUpRight aria-hidden="true" data-icon="inline-end" /></a>
    <p className="early-notice">{text.notice} {locale === 'es' ? 'El botón abre WhatsApp; tenés que enviar el mensaje para solicitar el registro. La web no guarda tus datos.' : 'The button opens WhatsApp; send the message to request registration. The website does not store your data.'}</p>
  </div>

  const emailField = <div className="early-field">
    <label htmlFor={`${id}-email`} className={full ? undefined : 'sr-only'}>{text.email}</label>
    <input id={`${id}-email`} type="email" placeholder={full ? text.emailExample : t('email')} required disabled aria-describedby={full ? undefined : `${id}-pending`} />
  </div>

  return <div className={cn('early-form', full && 'early-form-full')}>
    {full ? <fieldset disabled aria-describedby={`${id}-pending`}>
      <legend className="sr-only">{t('signUp')}</legend>
      <div className="early-controls">
        {emailField}
        <div className="early-consents">
          <label><input type="checkbox" required disabled />{earlyAccessConsentDraft[locale].checkbox}</label>
        </div>
        <button type="button" className={cta} disabled>{t('signUp')}<ArrowUpRight aria-hidden="true" data-icon="inline-end" /></button>
      </div>
    </fieldset> : <div className="early-controls">
      {emailField}
      <Link className={cta} href={earlyAccessHref}>{text.details}<ArrowUpRight aria-hidden="true" data-icon="inline-end" /></Link>
    </div>}
    <p id={`${id}-pending`} className="early-pending">{t('earlyPending')}</p>
    {full && <>
      <p className="early-notice">{earlyAccessConsentDraft[locale].notice}</p>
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

export function EarlyAccessPage({ photo, prelaunch = false, whatsapp = null, emailAccess = null, v3SiteKey, privacyHref }: { photo?: StaticImageData; prelaunch?: boolean; whatsapp?: Record<'es' | 'en', string> | null; emailAccess?: { contactHref: string } | null; v3SiteKey?: string; privacyHref?: string }) {
  const { locale } = useSitePreferences()
  return <main className={cn("early-page", prelaunch && "early-page-prelaunch")}>
    <div className="early-photo">
      {prelaunch && <div className="early-prelaunch-brand"><span className="early-brand-mark" role="img" aria-label="Holy Shirt" /><p lang="en">THE PIECE YOU DIDN’T KNOW YOU NEEDED.</p></div>}
      {photo && <CampaignPhoto photo={{ src: photo, alt: copy[locale].photoAlt }} sizes="(min-width: 64rem) 48vw, 100vw" priority />}
    </div>
    <section className="early-page-content" aria-labelledby="early-page-title">
      <div className="early-page-intro">
        <p className="section-kicker" lang="en">HOLY SHIRT / EARLY ACCESS</p>
        <h1 id="early-page-title" lang="en">BE THERE<br />FIRST.</h1>
        <p>{copy[locale].intro}</p>
      </div>
      <EarlyAccessForm variant="full" whatsapp={whatsapp} emailAccess={emailAccess} v3SiteKey={v3SiteKey} privacyHref={privacyHref} />
    </section>
  </main>
}
