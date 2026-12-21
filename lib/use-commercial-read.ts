'use client'

import { useEffect, useId, useState } from 'react'
import useSWR, { unstable_serialize, useSWRConfig } from 'swr'

export type CommercialReply<T> = { value: T | null; monoDeadline: number; wallDeadline: number }

async function read<T>(url: string): Promise<CommercialReply<T>> {
 const start = performance.now(), wall = Date.now()
 const response = await fetch(url, { cache: 'no-store', redirect: 'error' })
 const lease = Number(response.headers.get('X-HS-Lease-Ms'))
 if ((!response.ok && response.status !== 404) || !Number.isInteger(lease) || lease <= 0 || lease > 15_000) throw new Error('Inventory unavailable')
 const value = response.status === 404 ? null : await response.json() as T
 const reply = { value, monoDeadline: start + lease, wallDeadline: wall + lease }
 if (remaining(reply) <= 0) throw new Error('Inventory expired')
 return reply
}

function remaining(reply: CommercialReply<unknown>) {
 return Math.min(reply.monoDeadline - performance.now(), reply.wallDeadline - Date.now())
}

export function useCommercialRead<T>(url: string, enabled = true, facetsOnly = false) {
 const id = useId()
 const [session, setSession] = useState({ url, enabled, facetsOnly, revision: 0, hidden: typeof document !== 'undefined' && document.visibilityState === 'hidden' })
 // A returned URL is a new visit. Keep the full list only when demoting it to facets.
 const changed = session.url !== url || session.enabled !== enabled || session.facetsOnly !== facetsOnly
 const renew = session.url !== url || session.enabled !== enabled || (session.facetsOnly && !facetsOnly)
 const revision = session.revision + (renew ? 1 : 0)
 if (changed) setSession({ ...session, url, enabled, facetsOnly, revision })
 const active = enabled && !session.hidden
 const key = [url, id, revision] as const
 const serialized = unstable_serialize(key)
 const { cache } = useSWRConfig()
 useEffect(() => {
  if (!active) return
  return () => { cache.delete(serialized) }
 }, [cache, serialized, active])
 const { data, error, isLoading, isValidating, mutate } = useSWR<CommercialReply<T>>(active ? key : null, () => read<T>(url), {
  dedupingInterval: 0, keepPreviousData: false, shouldRetryOnError: false, revalidateOnFocus: false,
  revalidateOnReconnect: false,
 })
 useEffect(() => {
  if (!enabled) return
  function visibility() {
   const hidden = document.visibilityState === 'hidden'
   setSession(current => {
    if (current.url !== url || !current.enabled) return current
    if (hidden) return current.hidden ? current : { ...current, hidden: true, revision: current.revision + 1 }
    if (current.hidden) return { ...current, hidden: false }
    if (current.revision !== revision || isValidating) return current
    return { ...current, revision: revision + 1 }
   })
  }
  function onPageShow(event: PageTransitionEvent) { if (event.persisted) visibility() }
  if (session.hidden !== (document.visibilityState === 'hidden')) visibility()
  document.addEventListener('visibilitychange', visibility)
  window.addEventListener('pageshow', onPageShow)
  return () => {
   document.removeEventListener('visibilitychange', visibility)
   window.removeEventListener('pageshow', onPageShow)
  }
 }, [enabled, url, revision, isValidating, session.hidden])
 useEffect(() => {
  if (!active || !data || error || isValidating) return
  const timeout = setTimeout(() => {
   setSession(current => current.revision === revision && !current.hidden
    ? { ...current, revision: revision + 1 } : current)
  }, Math.max(0, Math.ceil(remaining(data))))
  return () => clearTimeout(timeout)
 }, [data, active, error, isValidating, revision])
 const valid = active && !!data && remaining(data) > 0 && !error
 return { data: valid ? data.value : undefined, error: error ?? (!!data && !valid), isLoading: !active || isLoading || (!data && !error), mutate }
}
