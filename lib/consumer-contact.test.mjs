import assert from 'node:assert/strict'
import { test } from 'node:test'
import { consumerContact } from './consumer-contact.ts'
const env = { HS_CONSUMER_CONTACT_ENABLED: '1', HS_MANUAL_WHATSAPP_NUMBER: '+59890000000' }
test('consumer contact is disabled unless explicitly enabled', () => {
 for (const flag of [undefined, '', '0', 'true']) assert.equal(consumerContact({...env, HS_CONSUMER_CONTACT_ENABLED: flag}, 'es'), null)
})
test('consumer contact rejects missing or malformed numbers', () => {
 for (const number of [undefined, '', '598 90000000', '000000000', 'https://wa.me/59890000000', '59890000000?text=x', '59890000000\n']) assert.equal(consumerContact({...env, HS_MANUAL_WHATSAPP_NUMBER: number}, 'es'), null)
})
test('withdrawal support is independent of commercial mode and photos', () => {
 for (const mode of [undefined, 'preview', 'consultation', 'off']) {
  for (const locale of ['es','en']) {
   const url = new URL(consumerContact({...env, HS_MANUAL_LAUNCH_MODE: mode, HS_CATALOG_RPC_ENABLED: '1'}, locale))
   assert.equal(url.origin,'https://wa.me')
   assert.equal(url.pathname,'/59890000000')
   assert.deepEqual([...url.searchParams.keys()],['text'])
   assert.match(url.searchParams.get('text'),locale === 'es' ? /derecho de retracto/ : /right to withdraw/)
  }
 }
})
