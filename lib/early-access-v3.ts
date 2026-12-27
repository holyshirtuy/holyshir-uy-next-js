import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { draftConfirmationEmail } from './early-access-confirmation-email-draft'
import type { ConfirmationLocale } from './early-access-confirmation-email-draft'
import type { Pool } from 'pg'
type Purpose = 'confirm' | 'unsubscribe'
type Signup = { email: string; locale: ConfirmationLocale; consent: true; consentVersion: 'holy-shirt-news-email-v3' }
type Claim = Signup & { id: string; confirmDigest: string; unsubscribeDigest: string }
type Delivery = 'accepted' | 'uncertain'
export interface SubscriberRepository {
 claim(input: Claim): Promise<boolean>
 delivery(id: string, state: Delivery): Promise<void>
 consume(purpose: Purpose, digest: string): Promise<void>
}
type V3RequestActions = Pick<SubscriberRepository, 'consume'> & {
 register(input: unknown): Promise<boolean>
}
export const tokenDigest = (purpose: Purpose, token: unknown) => {
 if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token) ||
 Buffer.from(token,'base64url').toString('base64url') !== token) return null
 return createHash('sha256').update('holy-shirt/subscriber/v1/' + purpose + '\0' + token).digest('hex')
}
export function parseV3(input: unknown): Signup | null {
 if (!input || typeof input !== 'object' || Array.isArray(input)) return null
 const v = input as Record<string,unknown>
 if (Object.keys(v).sort().join(',') !== 'consent,consentVersion,email,locale' || v.consent !== true || v.consentVersion !== 'holy-shirt-news-email-v3' ||
 (v.locale !== 'es' && v.locale !== 'en') || typeof v.email !== 'string') return null
 const email = v.email.trim().toLowerCase()
 if (email.length > 254 || !/^[a-z0-9._%+!-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(email)) return null
 const local = email.split('@')[0]
 if (local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..')) return null
 return {email, locale:v.locale, consent:true, consentVersion:'holy-shirt-news-email-v3'}
}
export function postgresSubscriberRepository(pool: Pick<Pool,'connect'|'query'>): SubscriberRepository {
 return {
  async claim(input) {
   const c = await pool.connect()
   let discard = false
   try {
    await c.query('begin')
    const b = await c.query('update hs_early_access_v3.budget set attempted=attempted+1 where singleton and enabled and attempted<10 returning attempted')
    if (b.rowCount !== 1) { await c.query('rollback'); return false }
    const row = await c.query(`insert into hs_early_access_v3.subscribers
     (id,email,locale,consent_version,confirm_digest,unsubscribe_digest,confirm_expires_at)
     values($1,$2,$3,'holy-shirt-news-email-v3',$4,$5,statement_timestamp()+interval '24 hours')
     on conflict(email) do nothing returning id`,[input.id,input.email,input.locale,input.confirmDigest,input.unsubscribeDigest])
    if (row.rowCount !== 1) { await c.query('rollback'); return false }
    await c.query('commit')
    return true
   } catch { discard=true; try { await c.query('rollback') } catch {} throw Error('subscriber claim failed') }
   finally { c.release(discard) }
  },
  async delivery(id, state) {
   await pool.query("update hs_early_access_v3.subscribers set delivery=$2 where id=$1 and delivery='claimed'",[id,state])
  },
  async consume(purpose,digest) {
   // Atomic conditional UPDATE; no row or identifier returned to the caller.
   const q = purpose === 'confirm'
    ? 'update hs_early_access_v3.subscribers set confirmed_at=statement_timestamp() where confirm_digest=$1 and confirmed_at is null and withdrawn_at is null and statement_timestamp()<confirm_expires_at'
    : 'update hs_early_access_v3.subscribers set withdrawn_at=greatest(statement_timestamp(),confirmed_at) where unsubscribe_digest=$1 and withdrawn_at is null'
   await pool.query(q,[digest])
  },
 }
}
export function postgresPreviewSubscriberRepository(
 pool: Pick<Pool, 'connect' | 'query'>,
 testEmail: string,
): SubscriberRepository {
 return {
  async claim(input) {
   if (input.email !== testEmail) return false
   const result = await pool.query<{ claimed: boolean }>(
    'select hs_early_access_v3.claim_preview($1,$2,$3,$4,$5) as claimed',
    [input.id, input.email, input.locale, input.confirmDigest, input.unsubscribeDigest],
   )
   return result.rows[0]?.claimed === true
  },
  async delivery(id, outcome) {
   await pool.query('select hs_early_access_v3.mark_preview_delivery($1,$2)', [id, outcome])
  },
  consume: postgresSubscriberRepository(pool).consume,
 }
}

export function postgresProductionSubscriberRepository(pool: Pick<Pool, 'query'>): SubscriberRepository {
 return {
  async claim(input) {
   const result = await pool.query<{ claimed: boolean }>(
    'select hs_early_access_v3.claim_production($1,$2,$3,$4,$5) as claimed',
    [input.id, input.email, input.locale, input.confirmDigest, input.unsubscribeDigest],
   )
   return result.rows[0]?.claimed === true
  },
  async delivery(id, outcome) {
   await pool.query('select hs_early_access_v3.mark_production_delivery($1,$2)', [id, outcome])
  },
  async consume(purpose, digest) {
   await pool.query('select hs_early_access_v3.consume_production_link($1,$2)', [purpose, digest])
   if (purpose === 'unsubscribe') await pool.query('select hs_early_access_v3.consume_delivery_unsubscribe($1)', [digest])
  },
 }
}

export function brevoConfirmationMailer(key: string, transport: typeof fetch = fetch, origin = 'https://www.holyshirt.uy') {
 if (!key || /[\r\n]/.test(key)) throw Error('Invalid mail configuration')
 return async (signup: Signup, confirm: string, unsubscribe: string): Promise<Delivery> => {
  if (!tokenDigest('unsubscribe',unsubscribe)) return 'uncertain'
  const mail = draftConfirmationEmail(signup.locale,confirm,origin)
  const url = origin + '/acceso-anticipado/baja#t=' + unsubscribe
  const label = signup.locale === 'es' ? 'Dar de baja mi suscripción' : 'Unsubscribe'
  try {
   const res = await transport('https://api.brevo.com/v3/smtp/email',{
    method:'POST',redirect:'error',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(7000),
    headers:{'api-key':key,'Content-Type':'application/json',Accept:'application/json'},
    // Brevo rewrites HTML links for click tracking. The received text part kept both URLs direct.
    body: JSON.stringify({sender:{name:'HOLY SHIRT',email:'hola@holyshirt.uy'},to:[{email:signup.email,contactPixelTrackingConsent:false}],
      subject:mail.subject,textContent:mail.text+'\n\n'+label+': '+url,
      tags:['early-access-confirmation']})
   })
   // A failed/ambiguous request is never retried automatically.
   if (res.status !== 201 || res.redirected || !res.body) return 'uncertain'
   const reader = res.body.getReader()
   let bytes=0, data=''
   const decoder = new TextDecoder()
   try {
    for (;;) { const r=await reader.read(); if(r.done)break; bytes+=r.value.length; if(bytes>2048){void reader.cancel();return 'uncertain'} data+=decoder.decode(r.value,{stream:true}) }
    data+=decoder.decode()
    const v=JSON.parse(data)
    return typeof v.messageId==='string' && /^<[^<>\s]{1,240}>$/.test(v.messageId) ? 'accepted':'uncertain'
   } finally {reader.releaseLock()}
  } catch {return 'uncertain'}
 }
}
export function createV3Service(repo: SubscriberRepository, send: ReturnType<typeof brevoConfirmationMailer>): V3RequestActions {
 return {
  async register(input: unknown) {
   const signup=parseV3(input)
   if (!signup) return false
   const id=randomUUID(), confirm=randomBytes(32).toString('base64url'), unsubscribe=randomBytes(32).toString('base64url')
   if(await repo.claim({...signup,id,confirmDigest:tokenDigest('confirm',confirm)!,unsubscribeDigest:tokenDigest('unsubscribe',unsubscribe)!})){
    const result=await send(signup,confirm,unsubscribe)
    await repo.delivery(id,result)
   }
   return true // same result for duplicate / exhausted / disabled / accepted
  },
  consume(purpose, digest) {
   return repo.consume(purpose, digest)
  }
 }
}

// Link scanners can open the landing pages without changing the subscription.
export function createV3Handler(
 service: V3RequestActions,
 origin: string,
 verifySignup?: (token: unknown) => Promise<'valid' | 'invalid' | 'unavailable'>,
 { requireAdult = false } = {},
) {
 const response = (status: number) => new Response(null,{status,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}})
 return async (request: Request, action:'register'|Purpose) => {
  if(request.method !== 'POST') return response(405)
  if (request.headers.get('origin') !== origin) {
   console.warn('Early Access V3 rejected the request origin', {action})
   return response(400)
  }
  if(request.headers.get('content-type')!=='application/json' || !request.body) return response(400)
  const reader=request.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true})
  let data='', bytes=0, expired=false
  const timer=setTimeout(()=>{expired=true;void reader.cancel().catch(()=>{})},2000)
  try {
   for(;;){const r=await reader.read();if(expired)return response(400);if(r.done)break;bytes+=r.value.length;if(bytes>(action==='register' ? 3072 : 1024)){void reader.cancel().catch(()=>{});return response(400)}data+=decoder.decode(r.value,{stream:true})}
   data+=decoder.decode()
   let body: unknown
   try {body=JSON.parse(data)} catch {return response(400)}
   if (action === 'register') {
    if (!verifySignup) return response(503)
    if (!body || typeof body !== 'object' || Array.isArray(body)) return response(400)
    const { turnstileToken, ...signup } = body as Record<string, unknown>
    if (requireAdult) {
     if (signup.adult !== true) return response(400)
     delete signup.adult
    }
    if (!parseV3(signup)) return response(400)
    const result = await verifySignup(turnstileToken)
    if (result !== 'valid') return response(result === 'unavailable' ? 503 : 400)
    return response(await service.register(signup) ? 202 : 400)
   }
   if(!body||typeof body!=='object'||Object.keys(body).join(',')!=='token')return response(400)
   const digest = tokenDigest(action, (body as {token:unknown}).token)
   if (digest) await service.consume(action, digest)
   return response(202)
  } catch (error) {
   const code = error instanceof Error && 'code' in error ? error.code : null
   const knownCode = typeof code === 'string' && /^(?:[0-9A-Z]{5}|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|ENETUNREACH|ECONNREFUSED|ECONNRESET|CERT_HAS_EXPIRED|ERR_TLS_CERT_ALTNAME_INVALID|UNABLE_TO_VERIFY_LEAF_SIGNATURE|SELF_SIGNED_CERT_IN_CHAIN)$/.test(code)
   console.warn('Early Access V3 request failed', {action, code: knownCode ? code : 'unclassified'})
   return response(503)
  } finally {clearTimeout(timer);reader.releaseLock()}
 }
}
