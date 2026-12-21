import type { EarlyAccessConfig, Signup } from './early-access'
import { EARLY_ACCESS_TRANSPORT_TIMEOUT_MS, parseSignup } from './early-access'

type Result = 'registered' | 'unavailable'
const BODY_LIMIT = 1024
const MAX_IN_FLIGHT = 2
const WINDOW_LIMIT = 20
let windowStart = 0
let attempted = 0
let inFlight = 0

async function boundedBody(request: Request): Promise<unknown> {
 if (!request.body) return null
 const reader = request.body.getReader()
 const decoder = new TextDecoder('utf-8', { fatal: true })
 let text = '', bytes = 0
 try {
  while (true) {
   const { done, value } = await reader.read()
   if (done) break
   bytes += value.byteLength
   if (bytes > BODY_LIMIT) { void reader.cancel().catch(() => {}); return null }
   text += decoder.decode(value, { stream: true })
  }
  text += decoder.decode()
  return JSON.parse(text)
 } catch { return null } finally { reader.releaseLock() }
}

export async function persistEarlyAccess(config: EarlyAccessConfig, signup: Signup, transport: typeof fetch = fetch): Promise<Result> {
 const controller = new AbortController()
 const timer = setTimeout(() => controller.abort(), EARLY_ACCESS_TRANSPORT_TIMEOUT_MS)
 try {
  const response = await transport(config.rpc, {
   method: 'POST', cache: 'no-store', credentials: 'omit', redirect: 'error', signal: controller.signal,
   headers: { apikey: config.key, 'x-hs-signup-key': config.writeKey, 'Content-Type': 'application/json', Accept: 'application/json' },
   body: JSON.stringify({p_email: signup.email,p_consent: true,p_locale: signup.locale,p_consent_version: signup.consentVersion}),
  })
  if (!response.ok || response.redirected || !response.body || response.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return 'unavailable'
  const reader = response.body.getReader()
  let body = '', bytes = 0
  const decoder = new TextDecoder('utf-8', {fatal:true})
  try {
   while(true) {
    const {done,value} = await reader.read()
    if(done) break
    bytes += value.byteLength
    if(bytes > 32) { void reader.cancel().catch(()=>{}); return 'unavailable' }
    body += decoder.decode(value,{stream:true})
   }
   body += decoder.decode()
   return body.trim() === 'true' ? 'registered' : 'unavailable'
  } finally { reader.releaseLock() }
 } catch { return 'unavailable' } finally { controller.abort(); clearTimeout(timer) }
}

const headers = {'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff'}
export async function handleEarlyAccess(request: Request, config: EarlyAccessConfig | null, persist = persistEarlyAccess): Promise<Response> {
 const respond = (status: number, state: string) => Response.json({status:state},{status,headers})
 if (!config) return respond(503,'unavailable')
 if (request.method !== 'POST' || request.headers.get('origin') !== config.origin || request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return respond(400,'invalid')
 const length = request.headers.get('content-length')
 if (length !== null && (!/^\d+$/.test(length) || Number(length) > BODY_LIMIT)) return respond(400,'invalid')
 const signup = parseSignup(await boundedBody(request))
 if (!signup) return respond(400,'invalid')
 const now = Date.now()
 if (now < windowStart || now - windowStart >= 60_000) { windowStart = now; attempted = 0 }
 if (attempted >= WINDOW_LIMIT || inFlight >= MAX_IN_FLIGHT) return respond(429,'unavailable')
 attempted++; inFlight++
 try {
  const result = await persist(config,signup)
  return result === 'registered' ? respond(200,'registered') : respond(503,'unavailable')
 } catch { return respond(503,'unavailable') } finally { inFlight-- }
}
