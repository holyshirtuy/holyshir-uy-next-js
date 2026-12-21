const origin = 'https://www.holyshirt.uy'
const project = 'xvwgodrpdbqoppgtruna'
const role = 'hs_early_access_v3_prod'

export function earlyAccessV3Production(env: NodeJS.ProcessEnv = process.env) {
  if (env.VERCEL !== '1' || env.VERCEL_ENV !== 'production' ||
      env.VERCEL_GIT_COMMIT_REF !== 'main' || env.NODE_TLS_REJECT_UNAUTHORIZED === '0') return null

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
  const privacyUrl = env.HS_EARLY_ACCESS_V3_PROD_PRIVACY_URL
  if (!production || env.HS_PRELAUNCH_MODE !== '1' || env.HS_EARLY_ACCESS_MODE !== 'v3' ||
      !siteKey || !/^[a-zA-Z0-9_-]{10,128}$/.test(siteKey) || !secret ||
      !mailKey || /[\r\n]/.test(mailKey) || privacyUrl !== origin + '/privacidad') return null

  return { origin: production.origin, siteKey, secret, mailKey, privacyHref: '/privacidad' }
}
