import 'server-only'
import { Pool } from 'pg'
import { issuedCertificateConfig } from './issued-certificate-config'

type Config = NonNullable<ReturnType<typeof issuedCertificateConfig>>
let connection: { config: Config; pool: Pool } | undefined

export async function readIssuedCertificate(config: Config, code: string, originHash: string) {
  if (!connection) {
    const pool = new Pool({
      host: config.host, port: 5432, database: 'postgres', user: config.user, password: config.password,
      ssl: { ca: config.ca, rejectUnauthorized: true, servername: config.host },
      max: 2, connectionTimeoutMillis: 1500, idleTimeoutMillis: 5000,
      options: '-c statement_timeout=1500 -c lock_timeout=900',
    })
    pool.on('error', () => {})
    connection = { config, pool }
  }
  if (Object.keys(config).some(key => config[key as keyof Config] !== connection!.config[key as keyof Config]))
    throw new Error('configuration_changed')
  const result = await connection.pool.query<{ result: unknown }>(
    `select case when session_user = $3 and current_user = session_user
       and pg_catalog.pg_has_role(session_user, 'hs_certificate_reader', 'USAGE')
       then hs_ops.verify_certificate($1, $2) end as result`, [code, originHash, config.role])
  return result.rows[0]?.result
}
