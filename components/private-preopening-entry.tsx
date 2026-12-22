'use client'
import { useEffect, useState } from 'react'
export function PrivatePreopeningEntry() {
  const [state,setState] = useState<'waiting'|'checking'|'denied'>('waiting')
  useEffect(()=>{
    const h=window.location.hash
    if (!h) return
    window.history.replaceState(null,'',window.location.pathname)
    const token=h.slice(1)
    if (!/^[0-9a-f]{64}$/.test(token)) {setState('denied');return}
    setState('checking')
    fetch('/api/preapertura',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({token}),cache:'no-store',credentials:'same-origin'})
      .then(async r=>{if(r.ok)window.location.replace('/preapertura');else setState('denied')})
      .catch(()=>setState('denied'))
  },[])
  return <p aria-live="polite" className="font-mono text-sm">{state==='checking'?'Verificando tu invitación… / Checking your invitation…':state==='denied'?'Acceso no disponible. / Access unavailable.':'Ingresá desde tu invitación individual. / Open your individual invitation.'}</p>
}
