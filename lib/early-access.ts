type Env = Readonly<Record<string, string | undefined>>
export const EARLY_ACCESS_CONSENT_VERSION = 'holy-shirt-news-email-v2'
// Leave client-side headroom over one bounded server-side HTTPS attempt.
export const EARLY_ACCESS_TRANSPORT_TIMEOUT_MS = 7000
export const EARLY_ACCESS_CLIENT_TIMEOUT_MS = 10000
export type Signup = { email: string; consent: true; consentVersion: typeof EARLY_ACCESS_CONSENT_VERSION; locale: 'es' | 'en' }
export type EarlyAccessConfig = { origin: string; rpc: string; key: string; writeKey: string; contactHref: string }

export function parseSignup(value: unknown): Signup | null {
 if (!value || typeof value !== 'object' || Array.isArray(value)) return null
 const body = value as Record<string, unknown>
 if (Object.keys(body).sort().join(',') !== 'consent,consentVersion,email,locale' || body.consentVersion !== EARLY_ACCESS_CONSENT_VERSION || body.consent !== true || (body.locale !== 'es' && body.locale !== 'en') || typeof body.email !== 'string') return null
 const email = body.email.trim().toLowerCase()
 if (email.length < 5 || email.length > 254 || !/^[a-z0-9._%+!-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(email)) return null
 const local = email.split('@')[0]
 if (local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..')) return null
 return { email, consent: true, consentVersion: EARLY_ACCESS_CONSENT_VERSION, locale: body.locale }
}

export function earlyAccessConfig(env: Env): EarlyAccessConfig | null {
 if (env.HS_PRELAUNCH_MODE !== '1' || env.HS_EARLY_ACCESS_MODE !== 'email' || env.NODE_TLS_REJECT_UNAUTHORIZED === '0') return null
 const target = env.HS_EARLY_ACCESS_TARGET
 const ref = target === 'production' ? 'xvwgodrpdbqoppgtruna' : target === 'staging' ? 'pvjxpuasinftvhscxtrl' : null
 if (!ref) return null
 const origin = env.HS_EARLY_ACCESS_SITE_ORIGIN ?? ''
 if (target === 'production' ? !['https://holyshirt.uy','https://www.holyshirt.uy'].includes(origin) : !/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin)) return null
 const key = env.HS_EARLY_ACCESS_PUBLISHABLE_KEY ?? ''
 const writeKey = env.HS_EARLY_ACCESS_WRITE_KEY ?? ''
 const contact = env.HS_EARLY_ACCESS_PRIVACY_CONTACT ?? ''
 // Use the owner's existing approved customer-contact number, independently
 // configured for privacy requests. Never infer a number or use a secret key.
 if (key !== key.trim() || !/^sb_publishable_[A-Za-z0-9_-]{12,200}$/.test(key) || !/^[0-9a-f]{64}$/.test(writeKey) || !/^\+?[1-9]\d{7,14}$/.test(contact) || contact !== contact.trim() || writeKey !== writeKey.trim()) return null
 return { origin, rpc: 'https://' + ref + '.supabase.co/rest/v1/rpc/hs_early_access_register_v2', key, writeKey, contactHref:'https://wa.me/' + contact.replace(/^\+/, '') }
}
export function earlyAccessPublic(env: Env): { contactHref: string } | null {
 const config = earlyAccessConfig(env)
 return config ? { contactHref: config.contactHref } : null
}
