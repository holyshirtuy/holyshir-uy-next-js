export const privatePreopeningRole = 'hs_preopening_app'
const project = 'xvwgodrpdbqoppgtruna'
const role = privatePreopeningRole
export function privatePreopeningConfig(env: Readonly<Record<string, string | undefined>> = process.env) {
  if (env.HS_PRIVATE_PREOPEN_ENABLED !== '1' || env.HS_PRELAUNCH_MODE !== '1' ||
      env.VERCEL !== '1' || env.VERCEL_ENV !== 'production' || env.VERCEL_GIT_COMMIT_REF !== 'main' ||
      env.NODE_TLS_REJECT_UNAUTHORIZED === '0') return null
  const host = env.HS_PRIVATE_PREOPEN_DB_HOST, user = env.HS_PRIVATE_PREOPEN_DB_USER
  const password = env.HS_PRIVATE_PREOPEN_DB_PASSWORD, ca = env.HS_PRIVATE_PREOPEN_DB_CA
  const whatsapp = env.HS_PRIVATE_PREOPEN_WHATSAPP
  const photos = (env.HS_PRIVATE_PREOPEN_PHOTOS || '').split(',').filter(Boolean)
  const direct = host === `db.${project}.supabase.co` && user === role
  const pooled = !!host && /^aws-[0-9]+-sa-east-1\.pooler\.supabase\.com$/.test(host) && user === `${role}.${project}`
  if ((!direct && !pooled) || !host || !user || !password || !ca || !whatsapp ||
      !/^[1-9]\d{7,14}$/.test(whatsapp) || photos.length < 2 ||
      new Set(photos).size !== photos.length || photos.some(p => !/^\/drop-001\/[a-z0-9][a-z0-9-]*\.(?:png|webp|jpe?g)$/.test(p))) return null
  return { host,user,password,ca,whatsapp,photos }
}
