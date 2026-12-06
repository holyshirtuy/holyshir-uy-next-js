'use client'

import { useState } from 'react'
import { CertificateForm, CertificateResult, type CertificateState } from './certificate-lookup'
import { useSitePreferences } from './site-preferences'

export function CertificateLayout({ initialState }: { initialState: CertificateState }) {
  const { t } = useSitePreferences()
  const [state, setState] = useState(initialState)
  return <main className="certificate-page editorial-container">
    <div className="certificate-intro">
      <p className="certificate-meta font-mono" lang="en">03 / AUTHENTICITY</p>
      <h1 className="font-sans">{t('authenticity')}.</h1>
      <p>{t('certificateIntro')}</p>
    </div>
    <div className="certificate-layout">
      <section className="certificate-query" aria-label={t('verifySection')}>
        <p className="certificate-query-index certificate-meta font-mono" aria-hidden="true">01 / {t('verifySection')}</p>
        <CertificateForm variant="editorial" state={state} onCredentialsChange={() => {
          if (state.kind !== 'disabled') setState({ kind: 'initial' })
        }} />
      </section>
      <section className="certificate-output" aria-label={t('result')}>
        <p className="certificate-meta font-mono"><span className="certificate-output-index" aria-hidden="true">02 / </span>{t('result')}</p>
        <CertificateResult state={state} />
      </section>
      <aside className="certificate-help" aria-labelledby="certificate-help-title">
        <h2 id="certificate-help-title">{t('certificateHelp')}</h2>
        <p>{t('certificateHelpCopy')}</p>
      </aside>
    </div>
  </main>
}

export function CertificatePage() {
  return <CertificateLayout initialState={{ kind: 'disabled' }} />
}
