import 'server-only'

import { Pool } from 'pg'
import { X509Certificate } from 'node:crypto'
import { MAX_SNAPSHOT_BYTES, readSnapshotLease, type SnapshotReader } from './snapshot-v2'

const stagingRef = 'pvjxpuasinftvhscxtrl'
const sessionRole = 'hs_snapshot_app'
const directHost = `db.${stagingRef}.supabase.co`
const poolerHost = 'aws-1-sa-east-1.pooler.supabase.com'

const snapshotQuery = (role: 'hs_snapshot_app' | 'hs_snapshot_prod') => `with s as materialized (
 select case when session_user = '${role}' and current_user = session_user
   and pg_catalog.current_database() = 'postgres'
   and not pg_catalog.pg_is_in_recovery()
   and pg_catalog.current_setting('transaction_isolation') = 'read committed'
   and pg_catalog.current_setting('transaction_read_only') = 'on'
   and pg_catalog.pg_has_role(current_user, 'hs_reader', 'USAGE')
   and not pg_catalog.pg_has_role(current_user, 'hs_reader', 'SET')
   then hs_api.snapshot()::text end as payload
 ) select case when pg_catalog.octet_length(payload) <= $1 then payload end as payload from s`

function validCaBundle(ca?: string): ca is string {
 if (!ca || ca.length > 65536) return false
 const pem = /-----BEGIN CERTIFICATE-----[\r\nA-Za-z0-9+/=]+-----END CERTIFICATE-----/g
 const certificates = ca.match(pem)
 if (!certificates || ca.replace(pem, '').trim()) return false
 try {
  return certificates.every((certificate) => new X509Certificate(certificate).ca)
 } catch { return false }
}

export function readerConfig(env: NodeJS.ProcessEnv) {
 if (env.HS_SNAPSHOT_ENABLED !== '1' || env.HS_PRELAUNCH_MODE === '1' || env.NODE_TLS_REJECT_UNAUTHORIZED === '0' ||
  (env.HS_MANUAL_LAUNCH_MODE && env.HS_MANUAL_LAUNCH_MODE !== 'off')) return null
 const production = env.HS_SNAPSHOT_TARGET === 'production'
 if (production && (env.VERCEL !== '1' || env.VERCEL_ENV !== 'production' || env.VERCEL_GIT_COMMIT_REF !== 'main')) return null
 if (!production && (env.HS_SNAPSHOT_TARGET && env.HS_SNAPSHOT_TARGET !== 'staging' || env.VERCEL_ENV === 'production')) return null
 const { HS_SNAPSHOT_PG_HOST: host, HS_SNAPSHOT_PG_PORT: port, HS_SNAPSHOT_PG_DATABASE: database,
  HS_SNAPSHOT_PG_USER: user, HS_SNAPSHOT_PG_PASSWORD: password, HS_SNAPSHOT_PG_CA: ca } = env
 const approvedRef = production ? 'xvwgodrpdbqoppgtruna' : stagingRef
 const approvedRole = production ? 'hs_snapshot_prod' : sessionRole
 const approvedHost = production ? `db.${approvedRef}.supabase.co` : directHost
 const approvedPooler = production ? 'aws-0-sa-east-1.pooler.supabase.com' : poolerHost
 const approvedUser = host === approvedHost ? approvedRole : host === approvedPooler ? `${approvedRole}.${approvedRef}` : null
 if (!host || !approvedUser || user !== approvedUser || port !== '5432' || database !== 'postgres' ||
  !password?.trim() || !validCaBundle(ca)) return null
 return { host, port: 5432, database, user, password, ssl: { ca, rejectUnauthorized: true, servername: host },
  options: '-c default_transaction_isolation=read\\ committed -c default_transaction_read_only=on -c statement_timeout=900 -c lock_timeout=250 -c TimeZone=UTC',
  connectionTimeoutMillis: 1000, query_timeout: 1100, idleTimeoutMillis: 5000, max: 3 }
}

export function postgresSnapshotReader(env: NodeJS.ProcessEnv): SnapshotReader | null {
 const config = readerConfig(env)
 if (!config) return null
 const query = snapshotQuery(env.HS_SNAPSHOT_TARGET === 'production' ? 'hs_snapshot_prod' : 'hs_snapshot_app')
 let pool: Pool | undefined
 return async () => {
  if (!pool) {
   pool = new Pool(config)
   pool.on('error', () => { /* An idle connection is discarded by pg; never log provider errors. */ })
  }
  const result = await pool.query<{ payload: string | null }>(query, [MAX_SNAPSHOT_BYTES])
  return result.rows.length === 1 ? result.rows[0].payload : null
 }
}

function publicImageOrigin(value?: string) {
 if (!value) return
 try {
  const url = new URL(value)
  if (url.protocol === 'https:' && url.origin === value) return value
 } catch { return }
}

const connectionKeys = ['HS_SNAPSHOT_TARGET', 'VERCEL', 'VERCEL_ENV', 'VERCEL_GIT_COMMIT_REF', 'HS_PRELAUNCH_MODE', 'HS_MANUAL_LAUNCH_MODE', 'NODE_TLS_REJECT_UNAUTHORIZED', 'HS_SNAPSHOT_PG_HOST', 'HS_SNAPSHOT_PG_PORT', 'HS_SNAPSHOT_PG_DATABASE', 'HS_SNAPSHOT_PG_USER', 'HS_SNAPSHOT_PG_PASSWORD', 'HS_SNAPSHOT_PG_CA'] as const
let commercialConnection: { reader: SnapshotReader; matches: (env: NodeJS.ProcessEnv) => boolean } | undefined

export function readCommercialSnapshot() {
 const env = process.env
 if (!readerConfig(env)) return readSnapshotLease(null)
 if (!commercialConnection) {
  const reader = postgresSnapshotReader(env)
  if (!reader) return readSnapshotLease(null)
  const initial = connectionKeys.map((key) => env[key])
  commercialConnection = { reader, matches: (currentEnv) => connectionKeys.every((key, i) => currentEnv[key] === initial[i]) }
 }
 return readSnapshotLease(commercialConnection.matches(env) ? commercialConnection.reader : null, undefined, publicImageOrigin(env.HS_SNAPSHOT_IMAGE_ORIGIN))
}

