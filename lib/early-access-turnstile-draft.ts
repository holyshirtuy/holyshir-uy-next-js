// Unwired prototype for future privacy-approved Early Access integration.
// This module is server-only in the intended composition; never import it
// into a client component. No calls are made unless explicitly invoked.
import { createHash } from 'node:crypto'

export const TURNSTILE_ACTION = 'early_access'
export const TURNSTILE_TIMEOUT_MS = 3000
const TOKEN_MAX = 2048
const RESPONSE_MAX = 4096
const MAX_AGE_MS = 300_000
const CLOCK_SKEW_MS = 30_000
const LOCAL_REPLAY_MAX = 128
const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

type VerificationConfig = Readonly<{ secret: string; hostname: string }>
type Outcome = 'valid' | 'invalid' | 'unavailable'

// Instantiate once per process. This cache does not guarantee global replay
// prevention: Cloudflare's redemption state is eventually consistent.
export function createTurnstileVerifier(
 monotonic: () => number = () => performance.now(),
 wall: () => number = () => Date.now(),
) {
 const used = new Map<string, number>()
 let last = -Infinity
 return async function verify(
  config: VerificationConfig, token: unknown, transport: typeof fetch = fetch,
 ): Promise<Outcome> {
  if (typeof token !== 'string' || token.length === 0 ||
   token.length > TOKEN_MAX || !/^[!-~]+$/.test(token)) return 'invalid'
  if (typeof config.secret !== 'string' || config.secret.length < 12 || config.secret.length > 256 ||
   !/^[!-~]+$/.test(config.secret) || typeof config.hostname !== 'string' ||
   !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(config.hostname)) return 'unavailable'
  const t = monotonic()
  if (!Number.isFinite(t) || t < last) return 'unavailable'
  last = t
  for (const [hash, expiry] of used) if (expiry <= t) used.delete(hash)
  const hash = createHash('sha256').update(token, 'utf8').digest('hex')
  if (used.has(hash)) return 'invalid'
  if (used.size >= LOCAL_REPLAY_MAX) return 'unavailable'
  // Reserve before any await; reject repeats after success OR ambiguous failure.
  used.set(hash, t + MAX_AGE_MS + CLOCK_SKEW_MS)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TURNSTILE_TIMEOUT_MS)
  try {
   const response = await transport(VERIFY_URL, {
    method: 'POST', cache: 'no-store', credentials: 'omit', redirect: 'error', signal: controller.signal,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    // Do not add email, consent, remoteip, credentials for any other service,
    // or an idempotency key: this is exactly one verification attempt.
    body: JSON.stringify({ secret: config.secret, response: token }),
   })
   if (!response.ok || response.redirected || !response.body ||
    response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return 'unavailable'
   const reader = response.body.getReader()
   const decoder = new TextDecoder('utf-8', { fatal: true })
   let bytes = 0, text = ''
   try {
    while (true) {
     const { done, value } = await reader.read()
     if (done) break
     bytes += value.byteLength
     if (bytes > RESPONSE_MAX) { void reader.cancel().catch(() => {}); return 'unavailable' }
     text += decoder.decode(value, { stream: true })
    }
    text += decoder.decode()
   } finally { reader.releaseLock() }
   const value: unknown = JSON.parse(text)
   if (!value || typeof value !== 'object' || Array.isArray(value)) return 'unavailable'
   const result = value as Record<string, unknown>
   if (result.success !== true || result.hostname !== config.hostname ||
    result.action !== TURNSTILE_ACTION ||
    (result['error-codes'] !== undefined &&
     (!Array.isArray(result['error-codes']) || result['error-codes'].length !== 0)) ||
    typeof result.challenge_ts !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(result.challenge_ts)) return 'invalid'
   const age = wall() - Date.parse(result.challenge_ts)
   if (!Number.isFinite(age) || age < -CLOCK_SKEW_MS || age > MAX_AGE_MS) return 'invalid'
   return 'valid'
  } catch { return 'unavailable' } finally { clearTimeout(timer); controller.abort() }
 }
}
