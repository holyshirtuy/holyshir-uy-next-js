import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

function load(path, dependencies = {}) {
  const mod = { exports: {} }
  const js = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  new Function('module', 'exports', 'require', js)(mod, mod.exports, (name) => dependencies[name])
  return mod.exports
}

const release = load('./release.ts')
const { homeMode, commerceStatus, imageSources, offeredSizes, whatsappLink } = release
const { archivePresentation, collectionEntry } = load('./collections.ts', { './release': release })

const now = 2000
const product = { slug: 'piece', name: 'Pieza QA & Ñ', price: 50, currency: 'UYU', edition_size: 15, images: ['/fixture.png'] }
const collection = { id: 1, slug: 'drop', name: 'DROP QA', description: null }
const scope = { productCollections: new Map([['piece', 'drop']]), collections: new Set(['drop']) }
const snapshot = (productState, collectionState, overrides = {}) => ({
  source: 'qa-fixture', capturedAt: 1000, expiresAt: 3000, completeArchive: false,
  phase: productState === 'available' ? 'live' : 'waiting', noAvailableProducts: productState !== 'available',
  products: new Map(productState ? [['piece', productState]] : []), collections: new Map([['drop', collectionState]]),
  archive: new Map(), ...overrides,
})
const mode = (source, at = now) => homeMode(source, scope, at)

test('unknown and incomplete do not announce closure', () => {
  assert.equal(mode(), 'unknown')
  assert.equal(mode(snapshot(null, 'closed')), 'unknown')
  assert.equal(mode(snapshot('sold-out', 'closed', { noAvailableProducts: false })), 'unknown')
  assert.equal(collectionEntry(collection, [product]).pieces[0].price, undefined)
})

test('live and waiting require coherent individual and aggregate states', () => {
  assert.equal(mode(snapshot('available', 'available')), 'live')
  assert.equal(mode(snapshot('available', 'available', { noAvailableProducts: true })), 'unknown')
  assert.equal(mode(snapshot('sold-out', 'closed')), 'between')
  assert.equal(mode(snapshot('sold-out', 'closed', { phase: undefined })), 'unknown')
  assert.equal(mode(snapshot('available', 'closed')), 'unknown')
  assert.equal(mode(snapshot('upcoming', 'upcoming')), 'between')
})

test('archive needs explicit publication and removes commercial fields', () => {
  const closed = snapshot('sold-out', 'closed', { completeArchive: true, archive: new Map([['drop', new Set(['piece'])]]) })
  const entries = [collectionEntry(collection, [product], closed, scope, now)]
  const archive = archivePresentation(entries, closed, scope, now)
  assert.equal(archive.complete, true)
  assert.equal(archive.entries[0].pieces[0].price, undefined)
  assert.equal(archive.entries[0].pieces[0].currency, undefined)
  assert.deepEqual(archivePresentation(entries), { entries: [], complete: false })
  assert.deepEqual(archivePresentation(entries, snapshot('sold-out', 'closed'), scope, now), { entries: [], complete: false })
  assert.deepEqual(archivePresentation([], closed, scope, now), { entries: [], complete: false })
  assert.equal(mode(snapshot('available', 'available', { archive: closed.archive })), 'unknown')
})

test('WhatsApp URI encoding only: no network; messages ask whether available', () => {
  const url = new URL(whatsappLink('000000000', { ...product, collection: 'DROP QA', size: 'M', url: 'https://example.invalid/producto/qa' }, 'es'))
  assert.equal(url.hostname, 'wa.me')
  assert.equal(url.searchParams.get('text'), 'Hola, me interesa Pieza QA & Ñ del DROP QA, en talle M. ¿Está disponible?\nhttps://example.invalid/producto/qa')
  assert.match(new URL(whatsappLink('000000000', { name: 'QA', url: 'https://example.invalid/' }, 'en')).searchParams.get('text'), /Is it available\?/)
})

test('media candidates filter invalid URL syntax and sizes use only names', () => {
  assert.deepEqual(imageSources({ images: [null, '//example.invalid/1.png', 'bad', '/fixture.png', '/fixture.png'] }), ['/fixture.png'])
  assert.deepEqual(offeredSizes({ XL: 0, M: 3 }), ['M', 'XL'])
  assert.deepEqual(offeredSizes(['XL', ' M ', 3, 'M']), ['M', 'XL'])
})

test('original regression: unknown product cannot be overridden by a zero flag', () => {
  assert.equal(mode(snapshot('unknown', 'unknown')), 'unknown')
  assert.equal(mode(snapshot('unknown', 'closed')), 'unknown')
  assert.equal(homeMode({ ...snapshot('unknown', 'unknown'), source: undefined }), 'unknown')
})

test('recognized source, independent coverage and fresh timestamps are mandatory', () => {
  const live = snapshot('available', 'available')
  assert.equal(homeMode(live), 'unknown')
  assert.equal(mode({ ...live, source: 'catalog' }), 'unknown')
  assert.equal(mode({ ...live, capturedAt: undefined }), 'unknown')
  assert.equal(mode({ ...live, expiresAt: undefined }), 'unknown')
  assert.equal(mode(live, 999), 'unknown')
  assert.equal(mode(live, 3000), 'unknown')
  assert.equal(homeMode(live, { ...scope, collections: new Set(['other']) }, now), 'unknown')
  assert.equal(homeMode(live, { ...scope, productCollections: new Map([['piece', 'drop'], ['other', 'drop']]) }, now), 'unknown')
})

test('transitions and failures fail closed without stale price or availability', () => {
  const live = snapshot('available', 'available')
  assert.equal(commerceStatus(product, live, scope, now), 'available')
  assert.equal(collectionEntry(collection, [product], live, scope, now).pieces[0].price, 50)
  assert.equal(collectionEntry(collection, [product], live, scope, 3000).pieces[0].price, undefined)
  assert.deepEqual([live, snapshot('sold-out', 'closed'), undefined, live].map((source, index) => mode(source, index === 3 ? 3000 : now)), ['live', 'between', 'unknown', 'unknown'])
})
