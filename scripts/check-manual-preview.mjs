import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'

const origin = 'http://127.0.0.1:3091'
const cases = [
 ['/', 'DROP 001'],
 ['/catalogo', 'DROP 001'],
 ['/producto/remera-oversize-drop-001', 'Consultar por WhatsApp'],
 ['/colecciones', 'DROP 001'],
 ['/colecciones/drop-001', 'Ver prenda'],
 ['/archivo', 'historial completo'],
 ['/condiciones-de-compra', 'Condiciones de compra'],
 ['/arrepentimiento', 'Botón de arrepentimiento'],
]

async function run(mode, check, contact = '0', prelaunch = '0', earlyAccess = 'off') {
 const child = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '3091'], {
  env: { ...process.env, HS_MANUAL_LAUNCH_MODE: mode, HS_CATALOG_RPC_ENABLED: '0', HS_MANUAL_WHATSAPP_NUMBER: '+59890000000', HS_CONSUMER_CONTACT_ENABLED: contact, HS_PRELAUNCH_MODE: prelaunch, HS_EARLY_ACCESS_MODE: earlyAccess },
  stdio: ['ignore','inherit','inherit'],
 })
 try {
  let ready = false
  for (let i = 0; i < 60; i++) {
   if (child.exitCode !== null) throw Error('Next terminó antes del ensayo')
   try { const response = await fetch(origin + '/api/products', { signal: AbortSignal.timeout(1000) }); if (response.status === 503) { ready = true; break } } catch {}
   await delay(500)
  }
  assert.ok(ready, 'Next no inició')
  await check()
 } finally {
  if (child.exitCode === null) {
   const stopped = once(child, 'exit')
   child.kill('SIGTERM')
   await Promise.race([stopped, delay(4000).then(() => { if (child.exitCode === null) child.kill('SIGKILL') })])
  }
 }
}

await run('preview', async () => {
 for (const [path, expected] of cases) {
  const response = await fetch(origin + path, { redirect: 'error', signal: AbortSignal.timeout(10000) })
  assert.equal(response.status, 200, path)
  assert.match(response.headers.get('cache-control') ?? '', /no-store/i, path)
  const html = await response.text()
  assert.ok(html.includes(expected), path + ' falta ' + expected)
  assert.match(html, /href=["']\/arrepentimiento["']/)
  assert.doesNotMatch(html, /href=["']https:\/\/wa\.me\//i)
  assert.doesNotMatch(html, /59890000000/)
  console.log('PREVIEW PASS', path)
 }
 const es = await (await fetch(origin + '/producto/remera-oversize-drop-001')).text()
 assert.match(es, /1[.\s]?390/)
 assert.match(es, /100% algodón/)
 assert.match(es, /Vista previa/)
 assert.match(es, /<button[^>]+disabled/)
 const en = await (await fetch(origin + '/producto/remera-oversize-drop-001', { headers: { Cookie: 'hs_locale=en' } })).text()
 assert.match(en, /Ask on WhatsApp/)
 assert.match(en, /100% cotton/)
 for (const path of ['/api/products', '/api/products/remera-oversize-drop-001', '/api/commerce?view=collections', '/api/certificates/verify']) {
  const result = await fetch(origin + path, { method: path.includes('certificates') ? 'POST' : 'GET' })
  assert.equal(result.status, 503, path)
  assert.match(result.headers.get('cache-control') ?? '', /no-store/)
  assert.equal(result.headers.get('x-hs-lease-ms'), null)
 }
})

await run('consultation', async () => {
 // Real photos have not been approved: a supplied phone cannot activate consultation.
 const html = await (await fetch(origin + '/producto/remera-oversize-drop-001')).text()
 assert.doesNotMatch(html, /href=["']https:\/\/wa\.me\//i)
 assert.doesNotMatch(html, /59890000000/)
 console.log('CONSULTATION BLOCKED WITHOUT APPROVED PHOTOS')
})

await run('off', async () => {
 for (const locale of ['es','en']) {
  const response = await fetch(origin + '/arrepentimiento', { headers: { Cookie: 'hs_locale=' + locale } })
  assert.equal(response.status,200)
  assert.match(response.headers.get('cache-control') ?? '', /no-store/i)
  const html = await response.text()
  assert.match(html, /href="https:\/\/wa\.me\/59890000000\?text=/)
  assert.match(html, locale === 'es' ? /Solicitar por WhatsApp/ : /Request via WhatsApp/)
  const terms = await (await fetch(origin + '/condiciones-de-compra', {headers:{Cookie:'hs_locale='+locale}})).text()
  assert.match(terms,locale === 'es' ? /Condiciones de compra/ : /Purchase terms/)
  assert.doesNotMatch(terms,/59890000000/)
  console.log('WITHDRAWAL CONTACT PASS',locale,'sales off; link not opened')
 }
}, '1')

await run('preview', async () => {
 for (const locale of ['es','en']) {
  const headers = {Cookie:'hs_locale='+locale}
  for (const path of ['/','/acceso-anticipado']) {
   const response = await fetch(origin+path,{headers})
   assert.equal(response.status,200,path)
   assert.match(response.headers.get('cache-control')??'',/no-store/)
   const html = await response.text()
   assert.match(html,/BE THERE FIRST|BE THERE<.*FIRST/)
   assert.doesNotMatch(html,/href="\/(?:catalogo|colecciones|archivo|certificado|producto)(?:["/])|class="current-release|59890000000|href="https:\/\/wa\.me\//)
   assert.doesNotMatch(html,/<form/)
   console.log('PRELAUNCH PASS',locale,path)
  }
 }
 for (const path of ['/catalogo','/colecciones','/colecciones/drop-001','/archivo','/certificado','/producto/remera-oversize-drop-001']) {
  const response=await fetch(origin+path,{redirect:'manual'})
  assert.equal(response.status,307,path)
  const location = new URL(response.headers.get('location'),origin)
  assert.equal(location.pathname,'/acceso-anticipado')
  assert.equal(location.search,'')
  assert.match(response.headers.get('cache-control')??'',/no-store/)
 }
 for (const path of ['/api/products','/api/commerce?view=home','/api/products/remera-oversize-drop-001','/api/certificates/verify']) {
  const response=await fetch(origin+path,{method:path.includes('certificates')?'POST':'GET'})
  assert.equal(response.status,503,path)
  assert.match(response.headers.get('cache-control')??'',/no-store/)
 }
}, '0', '1')

await run('off', async () => {
 for (const locale of ['es','en']) {
  for(const path of ['/','/acceso-anticipado']) {
   const response=await fetch(origin+path,{headers:{Cookie:'hs_locale='+locale}})
   assert.equal(response.status,200)
   const html=await response.text()
   assert.match(html,/href="https:\/\/wa\.me\/59890000000\?text=/)
   assert.match(html,locale==='es'?/Quiero acceso anticipado/:/I want early access/)
   assert.doesNotMatch(html,/<form|<input[^>]+type="email"/)
   console.log('EARLY ACCESS WHATSAPP PASS',locale,path,'synthetic link not opened')
  }
 }
}, '0', '1', 'whatsapp')
