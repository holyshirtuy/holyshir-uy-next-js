'use client'

import { useEffect, useRef, useState } from 'react'

export function EarlyAccessLinkAction({ action }: { action: 'confirmar' | 'baja' }) {
 const token = useRef('')
 const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'sending' | 'received' | 'error'>('loading')
 const label = action === 'confirmar' ? 'Confirmar mi correo' : 'Dar de baja mi suscripción'

 useEffect(() => {
  const fragment = window.location.hash
  if (fragment) {
   const proof = new URLSearchParams(fragment.slice(1)).get('t')
   window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
   if (proof && /^[A-Za-z0-9_-]{43}$/.test(proof)) token.current = proof
  }
  setStatus(token.current ? 'ready' : 'missing')
 }, [])

 async function submit() {
  if (!token.current || status === 'sending') return
  setStatus('sending')
  try {
   const response = await fetch('/api/early-access/v3/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: token.current }),
    cache: 'no-store',
    mode: 'same-origin',
    referrerPolicy: 'strict-origin',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
   })
   if (response.status !== 202) throw new Error()
   token.current = ''
   setStatus('received')
  } catch {
   setStatus('error')
  }
 }

 return (
  <main className="mx-auto w-full max-w-xl px-6 py-24">
   <h1 className="mb-6 text-3xl font-semibold tracking-tight">{label}</h1>
   {['ready', 'sending', 'error'].includes(status) && (
    <button type="button" disabled={status === 'sending'} onClick={submit}
     className="border border-current px-6 py-3 font-mono text-sm uppercase disabled:opacity-50">
     {status === 'sending' ? 'Procesando…' : label}
    </button>
   )}
   <p className="mt-4" role="status">
    {status === 'received' && 'Recibimos tu solicitud. Si el enlace estaba vigente, el cambio quedó aplicado.'}
    {status === 'missing' && 'Abrí el enlace completo desde tu correo.'}
    {status === 'error' && 'No pudimos procesar la solicitud. Intentá de nuevo.'}
   </p>
  </main>
 )
}
