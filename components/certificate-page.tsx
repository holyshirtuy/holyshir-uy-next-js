'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { certificateCodeFromHash, normalizeCertificateCode } from '@/lib/certificate-link'
import type { PublicCertificate } from '@/lib/certificate-verification'
import { CertificateForm, CertificateResult, type CertificateState } from './certificate-lookup'
import { useSitePreferences } from './site-preferences'

export function CertificateLayout({ initialState, enabled = false }: { initialState: CertificateState; enabled?: boolean }) {
  const { t } = useSitePreferences()
  const [state, setState] = useState(initialState)
  const pending = useRef<AbortController | null>(null)
  const [code, setCode] = useState('')

  const verify = useCallback(async (code: string) => {
    pending.current?.abort()
    if (!enabled) return
    const normalized = normalizeCertificateCode(code)
    if (!normalized) { setState({ kind: 'invalid' }); return }
    setCode(normalized)
    const controller = new AbortController()
    pending.current = controller
    setState({ kind: 'checking' })
    try {
      const response = await fetch('/api/certificates/verify', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: normalized }), cache: 'no-store', signal: controller.signal,
      })
      const data = response.ok ? await response.json() as PublicCertificate : null
      if (controller.signal.aborted) return
      if (response.ok && data?.status === 'active') setState({ kind: 'verified', certificate: data })
      else if (response.status === 404 || response.status === 400) setState({ kind: 'invalid' })
      else if (response.status === 429) setState({ kind: 'limited' })
      else setState({ kind: 'unavailable' })
    } catch {
      if (!controller.signal.aborted) setState({ kind: 'connection' })
    } finally {
      if (pending.current === controller) pending.current = null
    }
  }, [enabled])
  useEffect(() => {
    if (!enabled) return
    let timer: ReturnType<typeof setTimeout> | undefined
    function receiveLink() {
      clearTimeout(timer)
      const linkedCode = certificateCodeFromHash(window.location.hash)
      if (!linkedCode) return
      timer = setTimeout(() => {
        window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
        void verify(linkedCode)
      }, 0)
    }
    receiveLink()
    window.addEventListener('hashchange', receiveLink)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('hashchange', receiveLink)
      pending.current?.abort()
    }
  }, [enabled, verify])

  return <main className="certificate-page editorial-container">
    <div className="certificate-intro">
      <p className="certificate-meta font-mono" lang="en">03 / AUTHENTICITY</p>
      <h1 className="font-sans">{t('authenticity')}.</h1>
      <p>{t('certificateIntro')}</p>
    </div>
    <div className="certificate-layout">
      <section className="certificate-query" aria-label={t('verifySection')}>
        <p className="certificate-query-index certificate-meta font-mono" aria-hidden="true">01 / {t('verifySection')}</p>
        <CertificateForm variant="editorial" state={state} issuedCode={enabled ? code : undefined} onCodeChange={setCode} onVerify={enabled ? verify : undefined} onCredentialsChange={() => {
          pending.current?.abort()
          if (state.kind !== 'disabled') setState({ kind: 'initial' })
        }} />
      </section>
      <section className="certificate-output" aria-label={t('result')}>
        <p className="certificate-meta font-mono"><span className="certificate-output-index" aria-hidden="true">02 / </span>{t('result')}</p>
        <CertificateResult state={state} code={code} />
      </section>
      <aside className="certificate-help" aria-labelledby="certificate-help-title">
        <h2 id="certificate-help-title">{t('certificateHelp')}</h2>
        <p>{t('certificateHelpCopy')}</p>
      </aside>
    </div>
  </main>
}

export function CertificatePage({ enabled = false }: { enabled?: boolean } = {}) {
  return <CertificateLayout initialState={{ kind: enabled ? 'initial' : 'disabled' }} enabled={enabled} />
}

