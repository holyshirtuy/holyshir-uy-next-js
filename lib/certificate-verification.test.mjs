import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createClient } from '@supabase/supabase-js'
import { POST } from '../app/api/certificates/verify/route.ts'
import { verifyCertificate } from './certificate-verification.ts'

const credentials = { code: 'HS-0007', pin: '0042' }
const sensitive = {
  id: 'synthetic-internal-id', code: credentials.code, buyer_display_name: 'Synthetic Buyer',
  buyer_email: 'buyer@example.invalid', buyer_phone: 'synthetic-phone', purchased_at: '2000-01-01',
}
const active = { ...sensitive, status: 'active', verify_pin: credentials.pin, product_id: 'mock-product', piece_number: 7, size: 'M' }
const product = { ...sensitive, name: 'Camiseta de prueba', edition_size: 50, collection_id: 'mock-collection' }
const collection = { ...sensitive, name: 'Colección de prueba' }
const expected = {
  status: 'active', product_name: product.name, collection_name: collection.name,
  piece_number: 7, edition_size: 50, size: 'M',
}
const notFound = { error: 'No encontramos un certificado con esos datos.' }

function request(body) {
  return new Request('http://localhost/api/certificates/verify', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
}

function fixture({ certificate = active, errorTable } = {}) {
  const calls = []
  const rows = { certificates: certificate, products: product, collections: collection }
  const client = createClient('https://supabase.example.invalid', 'synthetic-key', {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch: async (input) => {
      const url = new URL(input)
      const table = url.pathname.split('/').at(-1)
      assert.ok(Object.hasOwn(rows, table))
      calls.push({ table, query: Object.fromEntries(url.searchParams) })
      if (table === errorTable) {
        return Response.json({ message: 'synthetic-key HS-0007 0042 buyer@example.invalid' }, { status: 503 })
      }
      return Response.json(rows[table] === null ? [] : [rows[table]])
    } },
  })
  return { calls, verify: (body) => verifyCertificate(request(body), () => client) }
}

async function check(response, status, body) {
  assert.equal(response.status, status)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await response.json(), body)
}

test('active certificate preserves leading zeros, uses explicit projections, and returns six public fields only', async () => {
  const { calls, verify } = fixture()
  await check(await verify({ code: ' hs-0007 ', pin: ' 0042 ' }), 200, expected)
  assert.deepEqual(calls, [
    { table: 'certificates', query: { select: 'status,verify_pin,product_id,piece_number,size', code: 'eq.HS-0007', status: 'eq.active' } },
    { table: 'products', query: { select: 'name,edition_size,collection_id', id: 'eq.mock-product' } },
    { table: 'collections', query: { select: 'name', id: 'eq.mock-collection' } },
  ])
})

for (const [label, certificate, input] of [
  ['missing code', null, credentials],
  ['wrong PIN', active, { code: credentials.code, pin: '0043' }],
  ['required PIN omitted', active, { code: credentials.code }],
  ['required PIN blank', active, { code: credentials.code, pin: '' }],
  ['revoked status', { ...active, status: 'revoked' }, credentials],
  ['unknown status', { ...active, status: 'pending' }, credentials],
]) {
  test(`${label} has the same 404 and performs no related lookups`, async () => {
    const { calls, verify } = fixture({ certificate })
    await check(await verify(input), 404, notFound)
    assert.equal(calls.length, 1)
  })
}

for (const pin of [null, '']) {
  test(`active certificate with ${pin === null ? 'null' : 'empty'} stored PIN allows omission`, async () => {
    const { verify } = fixture({ certificate: { ...active, verify_pin: pin } })
    await check(await verify({ code: credentials.code }), 200, expected)
  })
}

test('malformed JSON and invalid credentials never instantiate the database client', async () => {
  const noClient = test.mock.fn(() => { throw new Error('unexpected access') })
  const invalid = [null, [], {}, { code: 7 }, { code: '' }, { code: 'HS//7' }, { code: '0'.repeat(129) },
    { code: credentials.code, pin: 42 }, { code: credentials.code, pin: null },
    { code: credentials.code, pin: 'AB' }, { code: credentials.code, pin: '0'.repeat(129) }]
  const malformed = new Request('http://localhost/api/certificates/verify', { method: 'POST', body: '{' })
  for (const input of [malformed, ...invalid.map(request)]) {
    await check(await verifyCertificate(input, noClient), 400, { error: 'Ingresa un código y PIN válidos.' })
  }
  assert.equal(noClient.mock.callCount(), 0)
})

test('Supabase and connection setup failures return a generic 500 and do not log credentials or errors', async (t) => {
  const logs = ['error', 'warn', 'log', 'info', 'debug'].map((method) => t.mock.method(console, method, () => {}))
  const generic = { error: 'No se pudo verificar el certificado.' }
  for (const errorTable of ['certificates', 'products', 'collections']) {
    await check(await fixture({ errorTable }).verify(credentials), 500, generic)
  }
  await check(await verifyCertificate(request(credentials), () => { throw new Error('synthetic-key') }), 500, generic)
  for (const log of logs) assert.equal(log.mock.callCount(), 0)
})

test('public POST is disabled regardless of credentials or a malformed body and does not read the body', async () => {
  const malformed = new Request('http://localhost/api/certificates/verify', { method: 'POST', body: '{' })
  for (const input of [request(credentials), malformed]) {
    await check(POST(input), 503, { error: 'La verificación de autenticidad no está disponible.' })
    assert.equal(input.bodyUsed, false)
  }
})
