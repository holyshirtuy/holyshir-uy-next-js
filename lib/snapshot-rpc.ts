import 'server-only'

import { MAX_PUBLIC_CATALOG_BYTES, readPublicCatalogLease, type SnapshotReader } from './snapshot-v2'

const STAGING_REF = 'pvjxpuasinftvhscxtrl'
const STAGING_ORIGIN = `https://${STAGING_REF}.supabase.co`
const RPC_URL = `${STAGING_ORIGIN}/rest/v1/rpc/hs_catalog_public_v1`
const REQUEST_TIMEOUT = 1100

type Environment = Readonly<Record<string, string | undefined>>

function anonHeaders(key: string | undefined): Record<string, string> | null {
 if (!key || key.length > 2048) return null
 if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return { apikey: key }
 if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(key)) return null
 try {
  const payload = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString('utf8'))
  if (payload?.role !== 'anon' || payload.ref !== STAGING_REF) return null
  return { apikey: key, Authorization: `Bearer ${key}` }
 } catch { return null }
}

export function stagingCatalogReader(env: Environment, request: typeof fetch = fetch): SnapshotReader | null {
 if (env.HS_PRELAUNCH_MODE === '1') return null
 if (env.HS_MANUAL_LAUNCH_MODE && env.HS_MANUAL_LAUNCH_MODE !== 'off') return null
 if (env.HS_CATALOG_RPC_ENABLED !== '1' || ![STAGING_ORIGIN, `${STAGING_ORIGIN}/`].includes(env.NEXT_PUBLIC_SUPABASE_URL ?? '') || env.NODE_TLS_REJECT_UNAUTHORIZED === '0') return null
 const credentials = anonHeaders(env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
 if (!credentials) return null
 return async () => {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT)
  try {
   const response = await request(RPC_URL, {
    method: 'POST', body: '{}', redirect: 'error', cache: 'no-store', credentials: 'omit', signal: controller.signal,
    headers: { ...credentials, Accept: 'application/json', 'Content-Type': 'application/json', 'Content-Profile': 'public', 'Cache-Control': 'no-cache, no-store' },
   })
   const length = response.headers.get('content-length')
   if (!response.ok || response.redirected || !response.body || response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json' || (length !== null && (!/^\d+$/.test(length) || Number(length) > MAX_PUBLIC_CATALOG_BYTES))) {
    return null
   }
   const stream = response.body.getReader()
   try {
    let bytes = 0
    const decoder = new TextDecoder('utf-8', { fatal: true })
    const parts: string[] = []
    for (;;) {
     const { value, done } = await stream.read()
     if (done) break
     bytes += value.byteLength
     if (bytes > MAX_PUBLIC_CATALOG_BYTES) return null
     if (value.byteLength) parts.push(decoder.decode(value, { stream: true }))
    }
    parts.push(decoder.decode())
    return parts.join('')
   } finally { stream.releaseLock() }
  } catch { return null } finally {
   controller.abort()
   clearTimeout(timeout)
  }
 }
}

export function readCommercialSnapshot() {
 const env = process.env
 if (env.HS_SNAPSHOT_TARGET === 'production' || env.HS_SNAPSHOT_TARGET === 'staging') {
  // Explicit target selects the existing private PostgreSQL snapshot adapter.
  // An unavailable or disabled target must never fall back to legacy REST.
  return import('./snapshot-postgres').then(({ readCommercialSnapshot }) => readCommercialSnapshot())
 }
 const origin = env.HS_SNAPSHOT_IMAGE_ORIGIN === STAGING_ORIGIN ? STAGING_ORIGIN : undefined
 return readPublicCatalogLease(stagingCatalogReader(env), undefined, origin)
}

