import { pathToFileURL } from 'node:url'
import { X509Certificate } from 'node:crypto'

const snapshotRole = 'hs_snapshot_prod'
const certificateRole = 'hs_certificate_app'

// Explicit prelaunch, production-only rehearsal. No customer or certificate rows are read.
export function connectionConfigs(env) {
  if (env.HS_COMMERCE_CONNECTION_CHECK !== '1') return null
  if (env.VERCEL !== '1' || env.VERCEL_ENV !== 'production' ||
      env.VERCEL_GIT_COMMIT_REF !== 'main' || env.HS_PRELAUNCH_MODE !== '1' ||
      env.HS_SNAPSHOT_ENABLED !== '0' || env.HS_CERTIFICATE_LOOKUP_ENABLED !== '0' ||
      env.NODE_TLS_REJECT_UNAUTHORIZED === '0') throw new Error('unsafe_environment')
  const make = (host, user, password, ca, role) => {
    if (!/^aws-[0-9]+-sa-east-1\.pooler\.supabase\.com$/.test(host ?? '') ||
        !user?.startsWith(role + '.') || !/^[a-z0-9]{20}$/.test(user.split('.')[1] ?? '') ||
        !password || !ca || !new X509Certificate(ca).ca) throw new Error('invalid_configuration')
    return { host, port: 5432, database: 'postgres', user, password,
      ssl: { ca, rejectUnauthorized: true, servername: host },
      connectionTimeoutMillis: 5000, query_timeout: 5000, statement_timeout: 5000 }
  }
  const a = make(env.HS_SNAPSHOT_PG_HOST, env.HS_SNAPSHOT_PG_USER, env.HS_SNAPSHOT_PG_PASSWORD, env.HS_SNAPSHOT_PG_CA, snapshotRole)
  const b = make(env.HS_CERTIFICATE_DB_HOST, env.HS_CERTIFICATE_DB_USER, env.HS_CERTIFICATE_DB_PASSWORD, env.HS_CERTIFICATE_DB_CA, certificateRole)
  if (a.host !== b.host || a.user.split('.')[1] !== b.user.split('.')[1] || a.password === b.password ||
      env.HS_SNAPSHOT_TARGET !== 'production' || env.HS_SNAPSHOT_PG_PORT !== '5432' ||
      env.HS_SNAPSHOT_PG_DATABASE !== 'postgres') throw new Error('mismatched_configuration')
  return [{ role: snapshotRole, config: a }, { role: certificateRole, config: b }]
}

const roleCheck = `select current_user = $1 and session_user = $1 and
  current_setting('transaction_read_only') = 'on'
  and not pg_is_in_recovery() as identity_ok,
  has_function_privilege(current_user,'hs_api.snapshot()','EXECUTE') as snapshot_ok,
  has_function_privilege(current_user,'hs_ops.verify_certificate(text,text)','EXECUTE') as certificate_ok,
  has_function_privilege(current_user,'hs_ops.apply(uuid,text,uuid,uuid,text,integer,uuid,text,jsonb)','EXECUTE') as can_write,
  has_table_privilege(current_user,'hs_early_access_v3.subscribers','SELECT,INSERT,UPDATE,DELETE') as early_access
`

export async function runConnectionCheck(env, createClient) {
  const configs = connectionConfigs(env)
  if (!configs) return false
  for (const { role, config } of configs) {
    const client = createClient(config)
    try {
      await client.connect()
      await client.query('begin read only')
      const { rows: [row] } = await client.query(roleCheck, [role])
      if (row?.identity_ok !== true || row.can_write !== false || row.early_access !== false ||
          row.snapshot_ok !== (role === snapshotRole) || row.certificate_ok !== (role === certificateRole))
        throw new Error('acl_check_failed')
      if (role === snapshotRole) {
        const { rows: [data] } = await client.query('select hs_api.snapshot() as snapshot')
        if (data?.snapshot?.state !== 'unknown' || data.snapshot.complete !== false)
          throw new Error('expected_closed_snapshot')
      }
      await client.query('rollback')
    } finally { await client.end() }
  }
  return true
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.env.HS_COMMERCE_CONNECTION_CHECK === '1') {
    try {
      const { Client } = await import('pg')
      await runConnectionCheck(process.env, config => new Client(config))
      console.log('HOLY SHIRT COMMERCE: TLS AND ROLE CHECK PASS (build; prelaunch closed)')
    } catch {
      // Never write database provider errors, environment values or credentials to build logs.
      console.error('HOLY SHIRT COMMERCE: CONNECTION CHECK FAILED')
      process.exitCode = 1
    }
  }
}
