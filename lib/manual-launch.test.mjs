import assert from 'node:assert/strict'
import { test } from 'node:test'
import { manualLaunchConfig, manualProduct, manualCollection, manualMatches, manualWhatsApp, manualSlug } from './manual-launch.ts'

const photos = ['/drop-001/front.jpg', '/drop-001/back.webp']
const env = { HS_MANUAL_LAUNCH_MODE: 'consultation', HS_MANUAL_WHATSAPP_NUMBER: '+59890000000' }
const preview = manualLaunchConfig({ HS_MANUAL_LAUNCH_MODE: 'preview', HS_MANUAL_WHATSAPP_NUMBER: env.HS_MANUAL_WHATSAPP_NUMBER })
const launch = manualLaunchConfig(env, photos)

test('modalidad manual apagada por defecto; valores inesperados cerrados', () => {
 for (const value of [undefined, '', 'off', 'true', '1', 'live']) assert.equal(manualLaunchConfig({ HS_MANUAL_LAUNCH_MODE: value }, photos), null)
})
test('preview no revela número ni fotos conceptuales; Vercel bloqueado', () => {
 assert.deepEqual(preview, { mode: 'preview', photos: [], whatsapp: null })
 assert.equal(manualLaunchConfig({ HS_MANUAL_LAUNCH_MODE: 'preview', VERCEL: '1' }), null)
 assert.equal(manualWhatsApp(preview, 'M', 'es'), null)
})
test('conflicto de RPC y modo manual bloquea ambos modos manuales', () => {
 for (const mode of ['preview', 'consultation']) assert.equal(manualLaunchConfig({ ...env, HS_MANUAL_LAUNCH_MODE: mode, HS_CATALOG_RPC_ENABLED: '1' }, photos), null)
})
test('consulta requiere fotos reales aprobadas y contacto válido', () => {
 assert.equal(manualLaunchConfig(env), null)
 for (const bad of [[], [photos[0]], [photos[0], photos[0]], [photos[0], '/placeholder.jpg'], [photos[0], '//example.com/photo.jpg'], [photos[0], '/drop-001/../bad.jpg']]) assert.equal(manualLaunchConfig(env, bad), null)
 for (const number of ['', '598 90000000', '+000000000', 'https://wa.me/59890000000', '59890000000?text=x']) assert.equal(manualLaunchConfig({ ...env, HS_MANUAL_WHATSAPP_NUMBER: number }, photos), null)
 assert.equal(launch.whatsapp, '59890000000')
})
test('ficha editorial aprobada: edición histórica, nunca stock ni estado disponible', () => {
 for (const locale of ['es', 'en']) {
  const p = manualProduct(launch, locale)
  assert.equal(p.slug, manualSlug)
  assert.equal(p.price, 1390)
  assert.equal(p.currency, 'UYU')
  assert.equal(p.edition_size, 15)
  assert.deepEqual(p.sizes, ['S','M','L','XL'])
  assert.equal(p.availability, undefined)
  assert.equal(p.id, undefined)
  assert.equal(p.stock, undefined)
  assert.equal(p.remaining, undefined)
  assert.deepEqual(p.images, photos)
  assert.equal(manualCollection(launch, locale).status, 'unknown')
  assert.equal(manualCollection(launch, locale).pieces[0].status, 'unknown')
 }
})
test('filtros locales son por talle ofrecido, no stock; filtros desconocidos no coinciden', () => {
 const p = manualProduct(preview)
 assert.equal(manualMatches(p, {}), true)
 assert.equal(manualMatches(p, { category: 'remeras', collection: 'drop-001', size: 'S' }), true)
 for (const filter of [{ size: 'XS' }, { collection: 'otra' }, { category: 'buzos' }]) assert.equal(manualMatches(p, filter), false)
})
test('consulta exige talle elegido, número válido y solo enlaza a WhatsApp con texto neutro', () => {
 for (const size of ['','XS','M&foo=x','m']) assert.equal(manualWhatsApp(launch, size, 'es'), null)
 for (const locale of ['es','en']) {
  const url = new URL(manualWhatsApp(launch, 'M', locale))
  assert.equal(url.origin, 'https://wa.me')
  assert.equal(url.pathname, '/59890000000')
  assert.match(url.searchParams.get('text'), /DROP 001/)
  assert.match(url.searchParams.get('text'), /(?:disponibilidad|availability)/)
  assert.match(url.searchParams.get('text'), /https:\/\/holyshirt\.uy\/producto\/remera-oversize-drop-001$/)
  assert.doesNotMatch(url.searchParams.get('text'), /(?:1290|1[.,]290|1390|1[.,]390|pagado|paid|confirmada|confirmed)/)
 }
 assert.equal(manualWhatsApp({ ...launch, whatsapp: 'bad' }, 'M', 'es'), null)
})
