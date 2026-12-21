const origin = 'https://www.holyshirt.uy'
const project = 'xvwgodrpdbqoppgtruna'
const role = 'hs_early_access_v3_prod'
const privacyHref = '/privacidad'

type PrivacySection = { heading: string; body: string }
export type EarlyAccessV3PrivacyNotice = Record<'es' | 'en', PrivacySection[]>

function productionDeployment(env: NodeJS.ProcessEnv) {
  return env.VERCEL === '1' && env.VERCEL_ENV === 'production' && env.VERCEL_GIT_COMMIT_REF === 'main'
}

export function earlyAccessV3ProductionPrivacy(env: NodeJS.ProcessEnv = process.env): EarlyAccessV3PrivacyNotice | null {
  const notice = env.HS_EARLY_ACCESS_V3_PROD_PRIVACY_NOTICE
  if (!productionDeployment(env) || env.HS_EARLY_ACCESS_V3_PROD_PRIVACY_URL !== origin + privacyHref ||
      !notice || notice.length > 16000) return null

  let parsed: unknown
  try { parsed = JSON.parse(notice) } catch { return null }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null

  const isSections = (value: unknown): value is PrivacySection[] => Array.isArray(value) && value.length > 0 &&
    value.every(section => section && typeof section.heading === 'string' && section.heading.trim() &&
      typeof section.body === 'string' && section.body.trim())
  const { es, en } = parsed as Record<string, unknown>
  return isSections(es) && isSections(en) ? { es, en } : null
}

export function earlyAccessV3Production(env: NodeJS.ProcessEnv = process.env) {
  if (!productionDeployment(env) || env.NODE_TLS_REJECT_UNAUTHORIZED === '0') return null

  const host = env.HS_EARLY_ACCESS_V3_PROD_DB_HOST
  const user = env.HS_EARLY_ACCESS_V3_PROD_DB_USER
  const password = env.HS_EARLY_ACCESS_V3_PROD_DB_PASSWORD
  const ca = env.HS_EARLY_ACCESS_V3_PROD_DB_CA
  const direct = host === `db.${project}.supabase.co` && user === role
  const pooled = !!host && /^aws-[0-9]+-sa-east-1\.pooler\.supabase\.com$/.test(host) && user === `${role}.${project}`
  if ((!direct && !pooled) || !host || !user || !password || !ca) return null

  return { origin, database: { host, user, password, ca } }
}

export function earlyAccessV3SignupProduction(env: NodeJS.ProcessEnv = process.env) {
  const production = earlyAccessV3Production(env)
  const siteKey = env.HS_EARLY_ACCESS_V3_PROD_TURNSTILE_SITE_KEY
  const secret = env.HS_EARLY_ACCESS_V3_PROD_TURNSTILE_SECRET
  const mailKey = env.HS_EARLY_ACCESS_V3_PROD_BREVO_KEY
  if (!production || env.HS_PRELAUNCH_MODE !== '1' || env.HS_EARLY_ACCESS_MODE !== 'v3' ||
      !siteKey || !/^[a-zA-Z0-9_-]{10,128}$/.test(siteKey) || !secret ||
      !mailKey || /[\r\n]/.test(mailKey) || !earlyAccessV3ProductionPrivacy(env)) return null

  return { origin: production.origin, siteKey, secret, mailKey, privacyHref }
}
