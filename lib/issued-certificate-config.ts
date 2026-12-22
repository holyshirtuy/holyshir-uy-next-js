export function issuedCertificateConfig(env: NodeJS.ProcessEnv = process.env) {
  if (env.HS_CERTIFICATE_LOOKUP_ENABLED !== '1' || env.HS_PRELAUNCH_MODE === '1' ||
      env.VERCEL !== '1' || env.NODE_TLS_REJECT_UNAUTHORIZED === '0') return null
  const production = env.VERCEL_ENV === 'production' && env.VERCEL_GIT_COMMIT_REF === 'main'
  const preview = env.VERCEL_ENV === 'preview' && /^[a-z0-9-]+\.vercel\.app$/.test(env.VERCEL_URL ?? '')
  if (!production && !preview) return null
  const project = production ? 'xvwgodrpdbqoppgtruna' : 'pvjxpuasinftvhscxtrl'
  const role = production ? 'hs_certificate_app' : 'hs_certificate_preview'
  const host = env.HS_CERTIFICATE_DB_HOST
  const user = env.HS_CERTIFICATE_DB_USER
  const password = env.HS_CERTIFICATE_DB_PASSWORD
  const ca = env.HS_CERTIFICATE_DB_CA
  const hmacKey = env.HS_CERTIFICATE_ORIGIN_HMAC
  const direct = host === `db.${project}.supabase.co` && user === role
  const pooled = !!host && /^aws-[0-9]+-sa-east-1\.pooler\.supabase\.com$/.test(host) && user === `${role}.${project}`
  if ((!direct && !pooled) || !host || !user || !password || !ca || !hmacKey || !/^[0-9a-f]{64}$/.test(hmacKey)) return null
  return { origin: production ? 'https://www.holyshirt.uy' : `https://${env.VERCEL_URL}`,
    hmacKey, host, user, password, ca, role }
}
