import assert from 'node:assert/strict'
import { test } from 'node:test'
import { prelaunchMode, prelaunchWhatsApp } from './prelaunch.ts'
import { manualLaunchConfig } from './manual-launch.ts'
test('prelaunch is opt-in and exact', () => {
 for (const flag of [undefined,'','0','true','off']) assert.equal(prelaunchMode({HS_PRELAUNCH_MODE:flag}),false)
 assert.equal(prelaunchMode({HS_PRELAUNCH_MODE:'1'}),true)
})
test('prelaunch blocks manual mode even with valid photos and number', () => {
 for (const mode of ['preview','consultation']) assert.equal(manualLaunchConfig({HS_PRELAUNCH_MODE:'1',HS_MANUAL_LAUNCH_MODE:mode,HS_MANUAL_WHATSAPP_NUMBER:'+59890000000'},['/drop-001/a.jpg','/drop-001/b.jpg']),null)
})

test('manual early access is opt-in, prelaunch-only and has a fixed consent message', () => {
 const env={HS_PRELAUNCH_MODE:'1',HS_EARLY_ACCESS_MODE:'whatsapp',HS_MANUAL_WHATSAPP_NUMBER:'+59890000000'}
 for (const mode of [undefined,'0','1','email']) assert.equal(prelaunchWhatsApp({...env,HS_EARLY_ACCESS_MODE:mode}),null)
 assert.equal(prelaunchWhatsApp({...env,HS_PRELAUNCH_MODE:'0'}),null)
 for (const number of [undefined,'','0','+598 90000000','59890000000?text=x','59890000000\n']) assert.equal(prelaunchWhatsApp({...env,HS_MANUAL_WHATSAPP_NUMBER:number}),null)
 const links=prelaunchWhatsApp(env)
 for(const locale of ['es','en']) {
  const url=new URL(links[locale])
  assert.equal(url.origin,'https://wa.me')
  assert.equal(url.pathname,'/59890000000')
  assert.deepEqual([...url.searchParams.keys()],['text'])
  assert.match(url.searchParams.get('text'),/DROP 001/)
  assert.match(url.searchParams.get('text'),locale==='es'?/quiero recibir/:/I would like to receive/)
 }
})
