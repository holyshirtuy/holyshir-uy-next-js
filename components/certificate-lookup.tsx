'use client'

import { useId } from 'react'
import { ArrowUpRight } from 'lucide-react'
import type { Message } from '@/lib/site-language'
import type { PublicCertificate } from '@/lib/certificate-verification'
import { SectionHeading } from './campaign-sections'
import { useSitePreferences } from './site-preferences'
import { Button } from './ui/button'

const verificationMessages = {
  initial: 'certificateInitial', disabled: 'verifyPaused', checking: 'checking',
  invalid: 'verifyNotFound', limited: 'verifyLimited', connection: 'verifyConnection', unavailable: 'verifyUnavailable',
} as const satisfies Record<string, Message>

export type CertificateState = { kind: keyof typeof verificationMessages } | { kind: 'verified'; certificate: PublicCertificate }

export function CertificateForm({ variant = 'home', state, onCredentialsChange, onVerify, issuedCode, onCodeChange }: { variant?: 'home' | 'editorial'; state: CertificateState; onCredentialsChange?: () => void; onVerify?: (code: string, pin: string) => void; issuedCode?: string; onCodeChange?: (code: string) => void }) {
  const { t } = useSitePreferences()
  const id = useId()
  const issued = issuedCode !== undefined
  const editorial = variant === 'editorial'
  const busy = state.kind === 'checking'
  const disabled = state.kind === 'disabled' || busy
  const invalid = state.kind === 'invalid'
  return <form className="lookup-form" data-certificate-form onSubmit={(event) => {
      event.preventDefault()
      if (!onVerify || disabled) return
      const data = new FormData(event.currentTarget)
      onVerify(String(data.get('code') ?? ''), String(data.get('pin') ?? ''))
    }} onChange={onCredentialsChange} aria-describedby={editorial || state.kind === 'disabled' ? `${id}-note` : undefined} aria-busy={busy}>
    <label htmlFor={`${id}-code`}>{t(editorial ? 'editorialCode' : 'certificateCode')}</label>
    <div className="input-row"><input disabled={disabled} id={`${id}-code`} name="code" type="text" value={issuedCode} onChange={issued ? event => onCodeChange?.(event.target.value) : undefined} autoComplete="off" spellCheck={false} placeholder={t('codeExample')} required maxLength={128} aria-invalid={invalid || undefined} /></div>
    {!issued && <><label htmlFor={`${id}-pin`}>{t(editorial ? 'editorialPin' : 'pin')}</label>
    <div className="input-row"><input disabled={disabled} id={`${id}-pin`} name="pin" type="password" inputMode="numeric" autoComplete="off" placeholder={editorial ? '••••' : t('pinHint')} maxLength={128} aria-invalid={invalid || undefined} /></div></>}
    <Button size="site-control" type={onVerify ? "submit" : "button"} disabled={disabled} className="campaign-cta">{t(busy ? 'checking' : editorial ? 'editorialVerify' : 'verify')}<ArrowUpRight aria-hidden="true" data-icon="inline-end" /></Button>
    {(editorial || state.kind === 'disabled') && <p id={`${id}-note`} className="provisional-note">
      {editorial && <span>{t(issued ? 'certificateCodeHelp' : 'certificatePinHelp')}</span>}
      {state.kind === 'disabled' && (editorial ? <strong>{t('verifyPaused')}</strong> : t('verifyPaused'))}
    </p>}
  </form>
}

export function CertificateResult({ state }: { state: CertificateState }) {
  const { t } = useSitePreferences()
  const certificate = state.kind === 'verified' && state.certificate.status === 'active' ? state.certificate : null
  const kind = state.kind === 'verified' ? 'unavailable' : state.kind
  const error = kind !== 'initial' && kind !== 'disabled' && kind !== 'checking'
  return <div className="digital-certificate" data-certificate-result>
    <div className="digital-certificate-header">
      <p className="certificate-meta font-mono" lang="en">HOLY SHIRT / AUTHENTICITY</p>
      <span className="certificate-mark" aria-hidden="true" />
    </div>
    <h2>{certificate ? <>{t('certificateVerifiedFirst')}<br />{t('certificateVerifiedSecond')}</> : <>{t('certificateDigitalFirst')}<br />{t('certificateDigitalSecond')}</>}</h2>
    {certificate ? <div role="status" className="certificate-piece">
      {certificate.product_name && <h3>{certificate.product_name}</h3>}
      {certificate.collection_name && <p className="certificate-meta font-mono">{certificate.collection_name}</p>}
    </div> : <p role={error ? 'alert' : 'status'} className="certificate-message">{t(verificationMessages[kind === 'disabled' ? 'initial' : kind])}</p>}
    <dl>
      <div><dt>{t('piece')}</dt><dd>{certificate?.piece_number ?? '—'}{certificate?.edition_size != null && ` / ${certificate.edition_size}`}</dd></div>
      <div><dt>{t('sizeLabel')}</dt><dd>{certificate?.size ?? '—'}</dd></div>
      <div><dt>{t('certificateStatus')}</dt><dd>{certificate ? t(certificate.status) : '—'}</dd></div>
    </dl>
    <p className="certificate-meta font-mono digital-certificate-caption">{t('certificate')}{!certificate && ` / ${t('certificateNoResult')}`}</p>
  </div>
}

export function CertificateLookup() {
  const { t } = useSitePreferences()
  return <section className="authenticity-section editorial-container" id="verificar" aria-labelledby="lookup-title">
    <div className="lookup-intro">
      <SectionHeading id="lookup-title" kicker="03 / AUTHENTICITY" title={<>{t('verifyFirst')}<br />{t('verifySecond')}</>} />
      <p className="lookup-description"><span className="authenticity-extra">{t('verifyStory')}<br /></span>{t('verifyIntro')}</p>
    </div>
    <div className="lookup-controls"><CertificateForm state={{ kind: 'disabled' }} /></div>
  </section>
}

