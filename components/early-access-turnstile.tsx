'use client'

import Script from 'next/script'
import { useEffect, useRef, useState } from 'react'

type Turnstile = {
 render(container: HTMLElement, options: {
  sitekey: string
  action: string
  callback: (token: string) => void
  'expired-callback': () => void
  'timeout-callback': () => void
  'error-callback': () => void
  'response-field': boolean
  language: 'es' | 'en'
 }): string
 reset(id: string): void
 remove(id: string): void
}

export function EarlyAccessTurnstile({ siteKey, onToken, generation, locale }: {
 siteKey: string
 onToken: (token: string) => void
 generation: number
 locale: 'es' | 'en'
}) {
 const container = useRef<HTMLDivElement>(null)
 const widget = useRef<{ api: Turnstile; id: string } | null>(null)
 const [scriptReady, setScriptReady] = useState(false)
 const [error, setError] = useState(false)

 useEffect(() => {
  if (!scriptReady || !container.current) return
  const api = (window as Window & { turnstile?: Turnstile }).turnstile
  if (!api) return
  try {
   const id = api.render(container.current, {
    sitekey: siteKey,
    action: 'early_access',
    language: locale,
    callback: token => { setError(false); onToken(token) },
    'expired-callback': () => onToken(''),
    'timeout-callback': () => onToken(''),
    'error-callback': () => { onToken(''); setError(true) },
    'response-field': false,
   })
   widget.current = { api, id }
   return () => {
    api.remove(id)
    widget.current = null
    onToken('')
   }
  } catch { onToken(''); setError(true) }
 }, [locale, onToken, scriptReady, siteKey])

 useEffect(() => {
  const current = widget.current
  if (generation && current) {
   try { current.api.reset(current.id) } catch { setError(true) }
  }
 }, [generation])

 return <>
  <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
   strategy="afterInteractive" onReady={() => setScriptReady(true)} onError={() => setError(true)} />
  <div ref={container} />
  {error && <p className="early-result early-result-error" role="alert">{locale === 'es' ? 'No pudimos cargar la verificación. Recargá la página.' : 'Verification could not load. Reload the page.'}</p>}
 </>
}
