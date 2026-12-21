import assert from 'node:assert/strict'
import { X509Certificate } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { rootCertificates } from 'node:tls'
import { test } from 'node:test'
import ts from 'typescript'

function load(path, deps = {}, runtime = process) {
 const module = { exports: {} }
 const js = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
 new Function('module', 'exports', 'require', 'process', js)(module, module.exports, (key) => {
  assert.ok(Object.hasOwn(deps, key), `Dependencia no permitida: ${key}`)
  return deps[key]
 }, runtime)
 return module.exports
}
const core = load('./snapshot-v2.ts')
const pub = load('./snapshot-public.ts', { './release': load('./release.ts') })
const stamp = (ms) => new Date(ms).toISOString()
const NOW = Date.UTC(2026, 11, 15)
const unknown = { version: 2, state: 'unknown', complete: false }
const empty = (ms = NOW) => ({ version: 2, state: 'known', complete: true, generation: '9223372036854775807', observed_at: stamp(ms), valid_until: stamp(ms + 15000), definitively_no_offers: true, collections: [], products: [], archive: [] })
function catalog(ms = NOW) {
 return { ...empty(ms), definitively_no_offers: false,
  collections: [{ slug: 'drop-qa', name: 'Drop QA', description: null, releaseDate: '2026-12-15', state: 'open' }],
  products: [{ slug: 'pieza-qa', collectionSlug: 'drop-qa', name: 'Pieza QA', category: 'remeras', description: 'Sintética', images: ['/fixture.png'], price: 123.45, currency: 'UYU', editionSize: 15, state: 'available', sizes: [{ size: 'M', status: 'available' }, { size: 'L', status: 'sold_out' }] }],
  archive: [{ slug: 'pieza-archivo', title: 'Pieza histórica', editionSize: 12, publishedAt: stamp(ms - 60000) }],
 }
}
const parse = (value) => core.parseSnapshot(JSON.stringify(value))
function timing() {
 let wall = NOW, mono = 0
 return { clock: { wall: () => wall, mono: () => mono }, move: (ms) => { wall += ms; mono += ms }, jump: (ms) => { wall += ms } }
}

test('contrato exacto: unknown, 0, 1, N, offset y microsegundos', () => {
 assert.equal(parse(unknown), null)
 assert.equal(parse(empty()).projection.noOffers, true)
 const row = catalog()
 row.observed_at = '2026-12-14T21:00:00.123456-03:00'
 row.valid_until = '2026-12-15T00:00:15.123456+00:00'
 row.products.push({ ...row.products[0], slug: 'otro', price: 99_999_999.99 })
 const { projection } = parse(row)
 assert.equal(projection.products.length, 2)
 assert.equal(projection.products[0].price, '99999999.99')
 assert.equal(parse({ ...empty(), definitively_no_offers: false }).projection.noOffers, false)
})

test('rechaza exceso, campos fuera de allowlist y contradicciones completas', () => {
 const invalid = [
  (r) => { r.products[0].id = 'interno' }, (r) => { r.products[0].sizes[0].quantity = 2 },
  (r) => { r.products[0].collectionSlug = 'oculta' }, (r) => { r.products[0].sizes[0].status = 'sold_out' },
  (r) => { r.products[0].sizes.push(r.products[0].sizes[0]) }, (r) => { r.collections[0].state = 'closed' },
  (r) => { r.definitively_no_offers = true }, (r) => { r.products[0].images = ['https://private.test/p.png?token=fake'] },
  (r) => { r.products[0].price = 1.001 }, (r) => { r.products[0].price = '1.00' },
  (r) => { r.products[0].name = '<script>' }, (r) => { r.collections[0].releaseDate = '2026-02-30' },
  (r) => { r.valid_until = stamp(NOW + 15001) }, (r) => { r.generation = '092' },
  (r) => { r.archive = Array.from({ length: 501 }, () => r.archive[0]) },
 ]
 for (const change of invalid) { const row = catalog(); change(row); assert.throws(() => parse(row), /Invalid commercial snapshot/, String(change)) }
 assert.throws(() => parse({ ...unknown, products: [] }))
 assert.throws(() => core.parseSnapshot(' '.repeat(core.MAX_SNAPSHOT_BYTES + 1)))
})

test('upcoming, holds y archivo no afirman venta ni exponen campos internos', () => {
 const held = catalog(); held.products[0].state = 'temporarily_unavailable'; held.products[0].sizes[0].status = 'temporarily_unavailable'
 const projected = pub.projectInventory(parse(held).projection)
 assert.equal(projected.between, false)
 assert.equal(projected.products[0].product.price, null)
 assert.deepEqual(projected.products[0].product.sizes, [])
 assert.deepEqual(pub.filterProducts(projected.products, { size: 'M' }), [])
 assert.equal(projected.entries[0].status, 'unknown')
 assert.equal(projected.archive.entries[0].pieces[0].edition_size, 12)
 assert.doesNotMatch(JSON.stringify(projected.archive), /publishedAt|price|currency|generation|quantity|collectionSlug/)
 const upcoming = catalog(); upcoming.collections[0].state = 'upcoming'; upcoming.products[0].state = 'upcoming'
 for (const size of upcoming.products[0].sizes) size.status = 'upcoming'
 assert.deepEqual(pub.projectInventory(parse(upcoming).projection).products[0].product.sizes, ['M', 'L'])
})

test('dos lecturas, menor frontera, límite exacto y reloj monotónico', async () => {
 const t = timing(); let n = 0
 const fake = async () => {
  const row = empty(t.clock.wall()); row.valid_until = stamp(NOW + (++n === 1 ? 3000 : 5000)); t.move(50)
  return JSON.stringify(row)
 }
 const lease = await core.readSnapshotLease(fake, t.clock)
 assert.equal(n, 2)
 assert.equal(lease.remaining(), 2650)
 t.move(2649); assert.equal(lease.remaining(), 1)
 t.move(1); assert.equal(lease.remaining(), 0)
 t.jump(-1000); assert.equal(lease.remaining(), 0)
})

test('rollback, permisos denegados, latencia, cambios de generación y proyección', async () => {
 assert.equal(await core.readSnapshotLease(null), null)
 for (const mode of ['permission', 'latency', 'generation', 'projection', 'hold', 'clock', 'unknown']) {
  const t = timing(); let n = 0
  const fake = async () => {
   const row = catalog(); n++
   if (mode === 'permission') throw Object.assign(new Error('private error'), { code: '42501' })
   if (mode === 'latency') t.move(2500)
   if (mode === 'clock') t.jump(300)
   if (mode === 'unknown') return JSON.stringify(unknown)
   if (n === 2 && mode === 'generation') row.generation = '42'
   if (n === 2 && mode === 'projection') row.products[0].name = 'Otro título'
   if (n === 2 && mode === 'hold') { row.products[0].state = 'temporarily_unavailable'; row.products[0].sizes[0].status = 'temporarily_unavailable' }
   return JSON.stringify(row)
  }
  assert.equal(await core.readSnapshotLease(fake, t.clock), null, mode)
 }
})

function endpoints(raw, remaining = () => 1000) {
 const readCommercialSnapshot = async () => raw ? { projection: parse(raw).projection, remaining } : null
 const db = { readCommercialSnapshot }
 const response = load('./snapshot-response.ts', { 'server-only': {}, './snapshot-rpc': db, './snapshot-public': pub })
 const deps = { 'server-only': {}, './snapshot-rpc': db, './snapshot-response': response, './snapshot-public': pub }
 return { ...load('./public-products.ts', deps), ...load('./public-collections.ts', deps) }
}

test('respuestas 200/404/503, límites al emitir, filtros y rollback neutro', async () => {
 const v2 = endpoints(catalog())
 const filtered = await v2.listProductsResponse({ category: 'remeras', collection: 'drop-qa', size: 'M' })
 assert.equal(filtered.status, 200)
 assert.match(filtered.headers.get('Cache-Control'), /no-store/)
 assert.equal(filtered.headers.get('X-HS-Lease-Ms'), '1000')
 const { products } = await filtered.json()
 assert.equal(products.length, 1)
 assert.deepEqual(products[0].sizes, ['M'])
 assert.equal(products[0].price, '123.45')
 assert.doesNotMatch(JSON.stringify(products), /generation|quantity|observed|valid_until|collectionSlug/)
 assert.deepEqual(await (await v2.listProductsResponse({ size: 'L' })).json(), { products: [] })
 assert.equal((await v2.productResponse('oculta')).status, 404)
 assert.equal((await v2.editorialResponse('archive-entry', 'pieza-archivo')).status, 200)
 assert.equal((await v2.editorialResponse('collection', 'pieza-archivo')).status, 404)
 assert.deepEqual(await (await endpoints(empty()).editorialResponse('home', null)).json(), { between: true, archive: { complete: true, entries: [] } })
 for (const unavailable of [endpoints(null), endpoints(catalog(), () => 0)]) {
  for (const reply of [await unavailable.productResponse('ninguno'), await unavailable.editorialResponse('home', null), await unavailable.listProductsResponse({})]) {
   assert.equal(reply.status, 503)
   assert.equal(reply.headers.get('X-HS-Lease-Ms'), null)
   assert.match(reply.headers.get('X-Robots-Tag'), /noindex/)
   assert.doesNotMatch(await reply.text(), /between|products|Pieza QA/)
  }
 }
})

test('handlers Next conservan filtros URL, orden y ausencia acreditada', async () => {
 const raw = catalog()
 raw.products.push({ ...raw.products[0], slug: 'barata', price: 10 })
 raw.products.push({ ...raw.products[0], slug: 'cara', price: 200 })
 const bindings = endpoints(raw)
 const deps = { '@/lib/public-products': bindings, '@/lib/public-collections': bindings }
 const list = load('../app/api/products/route.ts', deps).GET
 const detail = load('../app/api/products/[slug]/route.ts', deps).GET
 const editorial = load('../app/api/commerce/route.ts', deps).GET
 const request = (path) => new Request(`http://localhost${path}`)
 const response = await list(request('/api/products?category=remeras&collection=drop-qa&size=M&sort=price_desc'))
 assert.deepEqual((await response.json()).products.map((p) => p.slug), ['cara', 'pieza-qa', 'barata'])
 const emptyFilter = await list(request('/api/products?size=L'))
 assert.deepEqual(await emptyFilter.json(), { products: [] })
 const missing = await detail(request('/api/products/oculta'), { params: Promise.resolve({ slug: 'oculta' }) })
 assert.equal(missing.status, 404)
 assert.equal((await editorial(request('/api/commerce?view=archive-entry&slug=pieza-archivo'))).status, 200)
 assert.equal((await editorial(request('/api/commerce?view=legacy'))).status, 400)
})

test('configuración cerrada por defecto, sin fallback ni identidad privilegiada; consulta única parametrizada', async () => {
 const constructed = []; const calls = []
 class Pool {
  constructor(config) { constructed.push(config) }
  on() {}
  async query(sql, args) { calls.push([sql, args]); return { rows: [{ payload: JSON.stringify(unknown) }] } }
 }
 const { postgresSnapshotReader, readerConfig } = load('./snapshot-postgres.ts', { 'server-only': {}, pg: { Pool }, 'node:crypto': { X509Certificate }, './snapshot-v2': core })
 assert.equal(postgresSnapshotReader({ NEXT_PUBLIC_SUPABASE_URL: 'synthetic', SUPABASE_SERVICE_ROLE_KEY: 'fixture-only' }), null)
 assert.equal(postgresSnapshotReader({ HS_SNAPSHOT_ENABLED: '1' }), null)
 const ref = 'pvjxpuasinftvhscxtrl'
 const ca = rootCertificates.slice(0, 2).join('\n')
 const env = { HS_SNAPSHOT_ENABLED: '1', HS_SNAPSHOT_PG_HOST: `db.${ref}.supabase.co`, HS_SNAPSHOT_PG_PORT: '5432', HS_SNAPSHOT_PG_DATABASE: 'postgres', HS_SNAPSHOT_PG_USER: 'hs_snapshot_app', HS_SNAPSHOT_PG_PASSWORD: 'fixture-only', HS_SNAPSHOT_PG_CA: ca }
 const pooled = { ...env, HS_SNAPSHOT_PG_HOST: 'aws-1-sa-east-1.pooler.supabase.com', HS_SNAPSHOT_PG_USER: `hs_snapshot_app.${ref}` }
 for (const [profile, overrides] of [
  [env, { HS_SNAPSHOT_PG_HOST: ['db.xvwgodrpdbqoppgtruna.supabase.co', '127.0.0.1', '::1', 'fixture.invalid'], HS_SNAPSHOT_PG_USER: ['postgres', 'service_role', 'hs_reader', pooled.HS_SNAPSHOT_PG_USER] }],
  [pooled, { HS_SNAPSHOT_PG_HOST: ['aws-0-sa-east-1.pooler.supabase.com'], HS_SNAPSHOT_PG_USER: ['hs_snapshot_app', 'hs_snapshot_app.xvwgodrpdbqoppgtruna', `postgres.${ref}`, `service_role.${ref}`] }],
 ]) {
  for (const [key, values] of Object.entries({ ...overrides, HS_SNAPSHOT_ENABLED: ['0'], HS_SNAPSHOT_PG_PORT: ['6543', '05432'], HS_SNAPSHOT_PG_DATABASE: ['template1'], HS_SNAPSHOT_PG_PASSWORD: [' '], HS_SNAPSHOT_PG_CA: ['-----BEGIN CERTIFICATE-----\nbad\n-----END CERTIFICATE-----', `${ca}\ninvalid`] })) {
   for (const value of values) assert.equal(readerConfig({ ...profile, [key]: value }), null, key)
  }
  for (const key of Object.keys(profile)) assert.equal(readerConfig({ ...profile, [key]: undefined }), null, key)
 }
 const directReader = postgresSnapshotReader(env)
 const pooledReader = postgresSnapshotReader(pooled)
 assert.equal(constructed.length, 0)
 for (const read of [directReader, directReader, pooledReader]) assert.equal(await read(), JSON.stringify(unknown))
 assert.deepEqual(constructed.map(({ user }) => user), [env.HS_SNAPSHOT_PG_USER, pooled.HS_SNAPSHOT_PG_USER])
 for (const config of constructed) {
  assert.equal(config.port, 5432)
  assert.deepEqual(config.ssl, { ca, rejectUnauthorized: true, servername: config.host })
 }
 for (const [sql, args] of calls) {
  assert.match(sql, /hs_api\.snapshot\(\)/)
  assert.match(sql, /session_user = 'hs_snapshot_app' and current_user = session_user/)
  assert.match(sql, /pg_is_in_recovery/)
  assert.match(sql, /not pg_catalog\.pg_has_role\(current_user, 'hs_reader', 'SET'\)/)
  assert.doesNotMatch(sql, /public\.|hs_data\.|hs_ops\./)
  assert.deepEqual(args, [core.MAX_SNAPSHOT_BYTES])
 }
})

test('lector de proceso vuelve a neutro ante desactivación o cambio de perfil sin reinicio', async () => {
 const ref = 'pvjxpuasinftvhscxtrl'
 const env = { HS_SNAPSHOT_ENABLED: '1', HS_SNAPSHOT_PG_HOST: `db.${ref}.supabase.co`, HS_SNAPSHOT_PG_PORT: '5432', HS_SNAPSHOT_PG_DATABASE: 'postgres', HS_SNAPSHOT_PG_USER: 'hs_snapshot_app', HS_SNAPSHOT_PG_PASSWORD: 'fixture-only', HS_SNAPSHOT_PG_CA: rootCertificates[0] }
 let reads = 0
 class Pool {
  on() {}
  async query() { reads++; return { rows: [{ payload: 'fixture' }] } }
 }
 const readSnapshotLease = (read) => read ? read() : null
 const { readCommercialSnapshot } = load('./snapshot-postgres.ts', { 'server-only': {}, pg: { Pool }, 'node:crypto': { X509Certificate }, './snapshot-v2': { ...core, readSnapshotLease } }, { env })
 assert.equal(await readCommercialSnapshot(), 'fixture')
 env.HS_SNAPSHOT_ENABLED = '0'
 assert.equal(await readCommercialSnapshot(), null)
 env.HS_SNAPSHOT_ENABLED = '1'
 env.HS_SNAPSHOT_PG_HOST = 'aws-1-sa-east-1.pooler.supabase.com'
 env.HS_SNAPSHOT_PG_USER = `hs_snapshot_app.${ref}`
 assert.equal(await readCommercialSnapshot(), null)
 assert.equal(reads, 1)
})
