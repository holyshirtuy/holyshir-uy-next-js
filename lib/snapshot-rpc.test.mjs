import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'

function load(path, deps = {}) {
 const module = { exports: {} }
 const { outputText } = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
 new Function('module', 'exports', 'require', outputText)(module, module.exports, (key) => {
  assert.ok(Object.hasOwn(deps, key), key)
  return deps[key]
 })
 return module.exports
}
const core = load('./snapshot-v2.ts')
const { stagingCatalogReader } = load('./snapshot-rpc.ts', { 'server-only': {}, './snapshot-v2': core })
const base = Date.UTC(2026, 11, 15)
const ref = 'pvjxpuasinftvhscxtrl'
const origin = `https://${ref}.supabase.co`
const config = { HS_CATALOG_RPC_ENABLED: '1', NEXT_PUBLIC_SUPABASE_URL: origin, NEXT_PUBLIC_SUPABASE_ANON_KEY: 'sb_publishable_fixture' }
const neutral = { version: 1, state: 'unknown', complete: false }
const dto = (name = 'A', time = base) => ({
 version: 1, state: 'known', complete: true, observed_at: new Date(time).toISOString(),
 valid_until: new Date(time + 5000).toISOString(), definitively_no_offers: false,
 collections: [{ slug: 'drop', name: 'Drop', description: null, releaseDate: null, state: 'open' }],
 products: [{ slug: 'sku', collectionSlug: 'drop', name, category: 'Remeras', description: null, images: [], price: 100, currency: 'UYU', editionSize: 30, state: 'available', sizes: [{ size: 'M', status: 'available' }] }], archive: [],
})
const json = (v) => JSON.stringify(v)
const http = (value) => new Response(json(value), { headers: { 'Content-Type': 'application/json; charset=utf-8' } })
function simulate() {
 let now = base
 return { now: () => now, clock: { wall: () => now, mono: () => now - base }, advance: (ms) => { now += ms } }
}

test('V1 acepta A → B → A; V2 rechaza por generación el mismo escenario', async () => {
 for (const version of [1, 2]) {
  const t = simulate(), history = ['A']
  let rev = 1, name = 'A', reads = 0
  const reader = async () => {
   reads++
   const row = dto(name, t.now())
   const wire = version === 1 ? row : { ...row, version, generation: String(rev) }
   if (reads === 1) {
    for (const next of ['B', 'A']) { name = next; rev++; history.push(next) }
   }
   t.advance(20)
   return json(wire)
  }
  const readLease = version === 1 ? core.readPublicCatalogLease : core.readSnapshotLease
  const lease = await readLease(reader, t.clock)
  assert.deepEqual(history, ['A', 'B', 'A'])
  assert.equal(reads, 2)
  if (version === 2) assert.equal(lease, null)
  else {
   assert.equal(lease.projection.products[0].name, 'A')
   assert.ok(!Object.hasOwn(lease.projection, 'generation'))
   assert.equal(lease.remaining(), 4710)
   t.advance(4710); assert.equal(lease.remaining(), 0)
  }
 }
})

test('V1 rechaza cambios, replay, datos privados, contradicciones, vencidos y V2', async () => {
 for (const transform of [
  (r) => { r.products[0].name = 'B' }, (r) => { r.generation = '1' },
  (r) => { r.products[0].sizes[0].remaining = 8 }, (r) => { r.products[0].collectionSlug = 'hidden' },
  (r) => { r.products[0].images = [{ buyer: 'private' }] }, (r) => { r.version = 2 },
  (r) => { r.complete = false }, (r) => { r.valid_until = new Date(base + 15_001).toISOString() },
  () => neutral,
 ]) {
  const t = simulate(); let reads = 0
  assert.equal(await core.readPublicCatalogLease(async () => {
   const row = dto('A', t.now()); t.advance(10)
   return json(++reads === 2 ? transform(row) ?? row : row)
  }, t.clock), null)
 }
 const t = simulate()
 assert.equal(await core.readPublicCatalogLease(async () => json(dto()), t.clock), null)
 t.advance(5000)
 assert.equal(await core.readPublicCatalogLease(async () => json(dto()), t.clock), null)
})

test('transporte pinneado, POST fresco, sin secretos privilegiados ni redirecciones', async () => {
 let calls = 0
 const t = simulate()
 const reader = stagingCatalogReader(config, async (url, init) => {
  calls++
  assert.equal(url, `${origin}/rest/v1/rpc/hs_catalog_public_v1`)
  assert.deepEqual([init.method, init.body, init.redirect, init.cache, init.credentials], ['POST', '{}', 'error', 'no-store', 'omit'])
  assert.equal(init.headers.apikey, config.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  assert.equal(init.headers.Authorization, undefined)
  const response = http(dto('A', t.now())); t.advance(20)
  return response
 })
 assert.ok(await core.readPublicCatalogLease(reader, t.clock))
 assert.equal(calls, 2)
 const token = (role, project = ref) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(json({ role, ref: project })).toString('base64url')}.fixture`
 for (const override of [
  { HS_CATALOG_RPC_ENABLED: '0', HS_SNAPSHOT_ENABLED: '1' }, { NEXT_PUBLIC_SUPABASE_URL: 'https://xvwgodrpdbqoppgtruna.supabase.co' },
  { NEXT_PUBLIC_SUPABASE_URL: `${origin}@third-party.invalid` }, { NEXT_PUBLIC_SUPABASE_URL: `${origin}:443` },
  { NEXT_PUBLIC_SUPABASE_ANON_KEY: 'sb_secret_fixture' }, { NEXT_PUBLIC_SUPABASE_ANON_KEY: token('service_role') },
  { NEXT_PUBLIC_SUPABASE_ANON_KEY: token('anon', 'xvwgodrpdbqoppgtruna') }, { NODE_TLS_REJECT_UNAUTHORIZED: '0' },
 ]) assert.equal(stagingCatalogReader({ ...config, ...override }, reader), null)
 const jwt = token('anon')
 const legacy = stagingCatalogReader({ ...config, NEXT_PUBLIC_SUPABASE_ANON_KEY: jwt }, async (_, init) => {
  assert.equal(init.headers.Authorization, `Bearer ${jwt}`)
  return http(neutral)
 })
 assert.equal(await legacy(), json(neutral))
})

test('API no disponible, respuestas truncadas o sobredimensionadas neutralizan', async () => {
 const t = simulate()
 for (const response of [
  () => new Response(null, { status: 403 }), () => new Response(null, { status: 429 }), () => new Response(null, { status: 500 }),
  () => Response.redirect('https://third-party.invalid'), () => new Response(json(dto())),
  () => new Response('{', { headers: { 'Content-Type': 'application/json' } }),
  () => new Response(Uint8Array.from([0xff]), { headers: { 'Content-Type': 'application/json' } }),
  () => new Response(' '.repeat(core.MAX_PUBLIC_CATALOG_BYTES + 1), { headers: { 'Content-Type': 'application/json' } }),
  () => new Response('{}', { headers: { 'Content-Type': 'application/json', 'Content-Length': String(core.MAX_PUBLIC_CATALOG_BYTES + 1) } }),
  () => { throw new TypeError('network') },
 ]) assert.equal(await core.readPublicCatalogLease(stagingCatalogReader(config, async () => response()), t.clock), null)
 const timed = stagingCatalogReader(config, async (_, { signal }) => new Promise((_, reject) => {
  signal.addEventListener('abort', () => reject(signal.reason), { once: true })
 }))
 assert.equal(await timed(), null)
})

test('modo manual, válido o no, no abre el transporte RPC; off preserva la configuración original', () => {
 for (const mode of ['preview', 'consultation', 'unexpected']) {
  assert.equal(stagingCatalogReader({ ...config, HS_MANUAL_LAUNCH_MODE: mode }, () => assert.fail('No RPC')), null)
 }
 assert.equal(typeof stagingCatalogReader({ ...config, HS_MANUAL_LAUNCH_MODE: 'off' }), 'function')
})

test('prelaunch blocks staging RPC even with valid staging config', () => { assert.equal(stagingCatalogReader({...config,HS_PRELAUNCH_MODE:'1'},()=>assert.fail('No RPC')),null) })
