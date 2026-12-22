import assert from 'node:assert/strict'
import { test } from 'node:test'
import { verifyIssuedCertificate } from './issued-certificate-http.ts'
import { POST } from '../app/api/certificates/verify/route.ts'
import { issuedCertificateConfig } from './issued-certificate-config.ts'

const config = { origin: 'https://www.holyshirt.uy', hmacKey: 'a'.repeat(64) }
const code = 'HS-001-7KMF-9X2Q-W8TR'
const certificate = { status: 'active', product_name: 'Remera de prueba', collection_name: 'DROP TEST',
  piece_number: 1, edition_size: 15, size: 'M' }
function request(body = { code }, overrides = {}) {
  return new Request(config.origin + '/api/certificates/verify', { method: 'POST',
    body: JSON.stringify(body), headers: { origin: config.origin, 'content-type': 'application/json',
      'x-vercel-forwarded-for': '192.0.2.1', ...overrides } })
}

test('verification normalizes the code and exposes only the six public fields', async () => {
  const result = await verifyIssuedCertificate(request({ code: code.toLowerCase() }), config, async (value, origin) => {
    assert.equal(value, code)
    assert.match(origin, /^[0-9a-f]{64}$/)
    assert.notEqual(origin, '192.0.2.1')
    return { kind: 'verified', certificate: { ...certificate, code, buyer_email: 'fixture@example.invalid' } }
  })
  assert.equal(result.status, 200)
  assert.equal(result.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await result.json(), certificate)
})

test('invalid, limited, and unavailable cases return uniform errors without private details', async () => {
  for (const [kind, status] of [['invalid', 404], ['limited', 429], ['garbage', 503]]) {
    assert.equal((await verifyIssuedCertificate(request(), config, async () => ({ kind }))).status, status)
  }
  assert.equal((await verifyIssuedCertificate(request(), config, async () => { throw new Error(code) })).status, 503)
})

test('untrusted origin, malformed payload, legacy PIN, and absent edge IP do not query the database', async () => {
  const never = async () => { assert.fail('unexpected DB call') }
  for (const [req, status] of [
    [request({ code }, { origin: 'https://fixture.invalid' }), 403],
    [request({ code: 'HS-0007', pin: '0042' }), 400],
    [request({ code, pin: '0042' }), 400],
    [request({ code, pin: '' }), 400],
    [request({ code: 'HS-' + 'A'.repeat(32) }), 400],
    [request({ code, extra: 'x'.repeat(1024) }), 400],
    [request({ code }, { 'x-vercel-forwarded-for': 'not-ip' }), 503],
  ]) assert.equal((await verifyIssuedCertificate(req, config, never)).status, status)
})

test('configuration fails closed and separates preview from production', () => {
  const env = { HS_CERTIFICATE_LOOKUP_ENABLED: '1', VERCEL: '1', VERCEL_ENV: 'production',
    VERCEL_GIT_COMMIT_REF: 'main', HS_CERTIFICATE_DB_HOST: 'aws-0-sa-east-1.pooler.supabase.com',
    HS_CERTIFICATE_DB_USER: 'hs_certificate_app.xvwgodrpdbqoppgtruna', HS_CERTIFICATE_DB_PASSWORD: 'fixture',
    HS_CERTIFICATE_DB_CA: 'fixture', HS_CERTIFICATE_ORIGIN_HMAC: config.hmacKey }
  assert.equal(issuedCertificateConfig({}), null)
  assert.equal(issuedCertificateConfig({ ...env, HS_PRELAUNCH_MODE: '1' }), null)
  assert.equal(issuedCertificateConfig({ ...env, NODE_TLS_REJECT_UNAUTHORIZED: '0' }), null)
  assert.equal(issuedCertificateConfig({ ...env, VERCEL_ENV: 'preview', VERCEL_URL: 'fixture.vercel.app' }), null)
  assert.equal(issuedCertificateConfig(env)?.role, 'hs_certificate_app')
})

test('the real route keeps verification closed without an explicit enable flag', () => {
  const req = request()
  assert.equal(POST(req).status, 503)
  assert.equal(req.bodyUsed, false)
})
