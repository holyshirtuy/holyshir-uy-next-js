import 'server-only'
import { createHash } from 'node:crypto'
import { Pool } from 'pg'

export const privateAccessCookie = '__Host-hs-preopening'
const project = 'xvwgodrpdbqoppgtruna'
const role = 'hs_preopening_app'
let pool: Pool | undefined
export function privatePreopeningConfig(env = process.env) {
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
export async function verifyPrivateAccess(token: string | undefined) {
  const c = privatePreopeningConfig()
  if (!c || !token || !/^[0-9a-f]{64}$/.test(token)) return null
  const digest = createHash('sha256').update(token).digest('hex')
  try {
    if (!pool) {
      pool = new Pool({host:c.host,user:c.user,password:c.password,database:'postgres',port:5432,
        ssl:{ca:c.ca,rejectUnauthorized:true,servername:c.host},max:2,connectionTimeoutMillis:1500,
        idleTimeoutMillis:5000,options:'-c statement_timeout=1500 -c lock_timeout=900'})
      pool.on('error',()=>{})
    }
    const r = await pool.query<{ subscriber: string | null }>(
      "select case when session_user = $2 and current_user = session_user then hs_rewards.check_preopening_invite($1) end as subscriber",
      [digest,role])
    if (!r.rows[0]?.subscriber) return null
    return {reference: digest.slice(0,20).toUpperCase(),whatsapp:c.whatsapp,photos:c.photos}
  } catch { return null }
}
