import assert from 'node:assert/strict'
import { test } from 'node:test'
import { connectionConfigs, runConnectionCheck } from '../scripts/check-commerce-connection.mjs'

test('connection check is disabled by default and never creates a database client', async () => {
  assert.equal(connectionConfigs({}), null)
  assert.equal(await runConnectionCheck({}, () => assert.fail('DB client')), false)
})
test('connection check fails closed outside protected prelaunch production build', () => {
  for (const env of [
    { VERCEL_ENV: 'preview' },
    { VERCEL_ENV: 'production', HS_PRELAUNCH_MODE: '0' },
    { VERCEL_ENV: 'production', HS_PRELAUNCH_MODE: '1', HS_SNAPSHOT_ENABLED: '1' },
    { VERCEL_ENV: 'production', HS_PRELAUNCH_MODE: '1', HS_CERTIFICATE_LOOKUP_ENABLED: '1' },
  ]) assert.throws(() => connectionConfigs({ VERCEL: '1', VERCEL_GIT_COMMIT_REF: 'main', HS_COMMERCE_CONNECTION_CHECK: '1', HS_PRELAUNCH_MODE: '1', HS_SNAPSHOT_ENABLED: '0', HS_CERTIFICATE_LOOKUP_ENABLED: '0', ...env }), /unsafe_environment/)
})

test('checks both roles using TLS and read-only connections without verifying real codes', async () => {
  const { rootCertificates } = await import('node:tls')
  const ca = rootCertificates[0]
  const ref = 'a'.repeat(20)
  const host = 'aws-0-sa-east-1.pooler.supabase.com'
  const env = { VERCEL: '1', VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: 'main',
    HS_COMMERCE_CONNECTION_CHECK: '1', HS_PRELAUNCH_MODE: '1', HS_SNAPSHOT_ENABLED: '0',
    HS_CERTIFICATE_LOOKUP_ENABLED: '0', HS_SNAPSHOT_TARGET: 'production',
    HS_SNAPSHOT_PG_HOST: host, HS_SNAPSHOT_PG_PORT: '5432', HS_SNAPSHOT_PG_DATABASE: 'postgres',
    HS_SNAPSHOT_PG_USER: 'hs_snapshot_prod.' + ref, HS_SNAPSHOT_PG_PASSWORD: 'fixture-snapshot', HS_SNAPSHOT_PG_CA: ca,
    HS_CERTIFICATE_DB_HOST: host, HS_CERTIFICATE_DB_USER: 'hs_certificate_app.' + ref,
    HS_CERTIFICATE_DB_PASSWORD: 'fixture-certificate', HS_CERTIFICATE_DB_CA: ca }
  const events = []
  const fakeClient = config => {
    assert.equal(config.ssl.rejectUnauthorized, true)
    assert.equal(config.ssl.servername, host)
    const snapshot = config.user.startsWith('hs_snapshot_prod.')
    return {
      async connect() { events.push('connect') },
      async query(sql) {
        if (sql === 'begin read only' || sql === 'rollback') { events.push(sql); return {} }
        if (sql === 'select hs_api.snapshot() as snapshot') {
          assert.equal(snapshot, true)
          return { rows: [{ snapshot: { state: 'unknown', complete: false } }] }
        }
        assert.match(sql, /has_function_privilege/)
        return { rows: [{ identity_ok: true, snapshot_ok: snapshot, certificate_ok: !snapshot, can_write: false, early_access: false }] }
      },
      async end() { events.push('end') }
    }
  }
  assert.equal(await runConnectionCheck(env, fakeClient), true)
  assert.deepEqual(events, ['connect', 'begin read only', 'rollback', 'end', 'connect', 'begin read only', 'rollback', 'end'])
  await assert.rejects(runConnectionCheck(env, config => {
    const client = fakeClient(config)
    const query = client.query
    client.query = async sql => sql.includes('has_function_privilege') ? { rows: [{ identity_ok: true, can_write: true }] } : query(sql)
    return client
  }), /acl_check_failed/)
})
