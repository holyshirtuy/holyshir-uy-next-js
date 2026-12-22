import 'server-only'
import { createHash } from 'node:crypto'
import { statSync } from 'node:fs'
import { join } from 'node:path'
import { Pool } from 'pg'
import { privatePreopeningConfig, privatePreopeningRole } from './private-preopening-config'

export const privateAccessCookie = '__Host-hs-preopening'
let connection: {config: NonNullable<ReturnType<typeof privatePreopeningConfig>>; pool: Pool} | undefined
export async function verifyPrivateAccess(token: string | undefined) {
  const c = privatePreopeningConfig()
  if (!c || !token || !/^[0-9a-f]{64}$/.test(token)) return null
  const digest = createHash('sha256').update(token).digest('hex')
  try {
    if (c.photos.some(p=>{const s=statSync(join(process.cwd(),'public',p.slice(1)));return !s.isFile()||s.size<=0})) return null
    if (!connection) {
      const pool = new Pool({host:c.host,user:c.user,password:c.password,database:'postgres',port:5432,
        ssl:{ca:c.ca,rejectUnauthorized:true,servername:c.host},max:2,connectionTimeoutMillis:1500,
        idleTimeoutMillis:5000,options:'-c statement_timeout=1500 -c lock_timeout=900'})
      pool.on('error',()=>{})
      connection={config:c,pool}
    }
    if (['host','user','password','ca'].some(k=>connection!.config[k as 'host'|'user'|'password'|'ca']!==c[k as 'host'|'user'|'password'|'ca'])) return null
    const r = await connection.pool.query<{ subscriber: string | null }>(
      "select case when session_user = $2 and current_user = session_user then hs_rewards.check_preopening_invite($1) end as subscriber",
      [digest,privatePreopeningRole])
    if (!r.rows[0]?.subscriber) return null
    return {reference: digest.slice(0,20).toUpperCase(),whatsapp:c.whatsapp,photos:c.photos}
  } catch { return null }
}
