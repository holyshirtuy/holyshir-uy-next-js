import { useState, type FormEvent } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { localeTags, type Message } from '@/lib/site-language'
import type { Product, Collection } from '@/lib/release'
import { SectionHeading } from './campaign-sections'
import { useSitePreferences } from './site-preferences'
import { Button } from './ui/button'

type Certificate = {
  code?: string; piece_number?: string | number; edition_size?: string | number; size?: string
  buyer_display_name?: string; purchased_at?: string; status?: string
  product?: Product | null; collection?: Collection | null
}

export function CertificateLookup({ enabled = false }: { enabled?: boolean }) {
  const { t, locale } = useSitePreferences()
  const [certificate, setCertificate] = useState<Certificate | null>(null)
  const [verifyError, setVerifyError] = useState<Message | null>(null)
  const [isVerifying, setIsVerifying] = useState(false)

  async function verifyCertificate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!enabled || isVerifying) return
    const fields = new FormData(event.currentTarget)
    setIsVerifying(true)
    setVerifyError(null)
    setCertificate(null)
    try {
      const response = await fetch('/api/certificates/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: String(fields.get('code') ?? '').trim(), pin: String(fields.get('pin') ?? '').trim() }),
      })
      if (!response.ok) {
        setVerifyError(response.status === 404 ? 'verifyNotFound' : 'verifyError')
        return
      }
      setCertificate(await response.json() as Certificate)
    } catch {
      setVerifyError('verifyError')
    } finally {
      setIsVerifying(false)
    }
  }

  const status = certificate?.status
  const statusLabel = status === 'active' || status === 'revoked' ? t(status) : status ?? t('verified')

  return <section className="authenticity-section editorial-container" id="verificar" aria-labelledby="lookup-title">
    <div className="lookup-intro">
      <SectionHeading id="lookup-title" kicker="03 / AUTHENTICITY" title={<>{t('verifyFirst')}<br />{t('verifySecond')}</>} />
      <p className="lookup-description"><span className="authenticity-extra">{t('verifyStory')}<br /></span>{t('verifyIntro')}</p>
    </div>
    <div className="lookup-controls">
      <form className="lookup-form" onSubmit={verifyCertificate} aria-describedby={!enabled ? 'verify-note' : undefined}>
        <label htmlFor="certificate-code">{t('certificateCode')}</label>
        <div className="input-row"><input disabled={!enabled} id="certificate-code" name="code" type="text" autoComplete="off" placeholder={t('codeExample')} required maxLength={128} /></div>
        <label htmlFor="certificate-pin">{t('pin')}</label>
        <div className="input-row"><input disabled={!enabled} id="certificate-pin" name="pin" type="password" inputMode="numeric" autoComplete="off" placeholder={t('pinHint')} maxLength={128} /></div>
        <Button size="site-control" type={enabled ? 'submit' : 'button'} disabled={!enabled || isVerifying} className="campaign-cta">{t('verify')}<ArrowUpRight aria-hidden="true" data-icon="inline-end" /></Button>
        {!enabled && <p id="verify-note" className="provisional-note">{t('verifyPaused')}</p>}
        {enabled && <p className="form-notice" role={verifyError ? 'alert' : 'status'}>{isVerifying ? t('checking') : verifyError ? t(verifyError) : ''}</p>}
      </form>
      {enabled && certificate && <div className="certificate-result" aria-live="polite">
        <p className="certificate-status">{t('certificateResult')} · {statusLabel}</p>
        <h3>{certificate.product?.name ?? certificate.product?.title ?? t('pieceName')}</h3>
        {certificate.collection?.name && <p>{certificate.collection.name}</p>}
        <dl>
          <div><dt>{t('code')}</dt><dd>{certificate.code}</dd></div>
          <div><dt>{t('piece')}</dt><dd>{certificate.piece_number ?? '—'} / {certificate.edition_size ?? '—'}</dd></div>
          <div><dt>{t('size')}</dt><dd>{certificate.size ?? '—'}</dd></div>
          <div><dt>{t('owner')}</dt><dd>{certificate.buyer_display_name ?? '—'}</dd></div>
          <div><dt>{t('acquired')}</dt><dd>{certificate.purchased_at ? new Date(certificate.purchased_at).toLocaleDateString(localeTags[locale]) : '—'}</dd></div>
        </dl>
      </div>}
    </div>
  </section>
}
