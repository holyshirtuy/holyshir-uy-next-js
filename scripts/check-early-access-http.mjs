import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
assert.equal(process.env.CI,'true')
assert.deepEqual(JSON.parse(execFileSync('ip',['-j','link','show'],{encoding:'utf8'})).map(x=>x.ifname),['lo'])
const origin='http://127.0.0.1:3093'
const env={PATH:process.env.PATH,HOME:process.env.HOME,NODE_ENV:'production',NEXT_TELEMETRY_DISABLED:'1',HS_PRELAUNCH_MODE:'1',HS_CATALOG_RPC_ENABLED:'0',HS_EARLY_ACCESS_MODE:'email',HS_EARLY_ACCESS_TARGET:'staging',HS_EARLY_ACCESS_SITE_ORIGIN:origin,HS_EARLY_ACCESS_PUBLISHABLE_KEY:'sb_publishable_fixture_fixture',HS_EARLY_ACCESS_WRITE_KEY:'a'.repeat(64),HS_EARLY_ACCESS_PRIVACY_CONTACT:'+59890000000'}
const child=spawn(process.execPath,['--require','./scripts/early-access-fixture.cjs','node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3093'],{env,stdio:'inherit'})
try {
 let ready=false
 for(let i=0;i<60;i++){try{if((await fetch(origin+'/')).ok){ready=true;break}}catch{}await delay(300)}
 assert.ok(ready)
 for(const path of ['/','/acceso-anticipado']){
  const html=await(await fetch(origin+path)).text()
  assert.match(html,/<form/)
  assert.match(html,/Acepto recibir notificaciones por correo sobre todos los drops, promociones e información de HOLY SHIRT/)
  assert.equal((html.match(/type="email"/g)??[]).length,1)
  assert.doesNotMatch(html,/type="tel"|sb_publishable_fixture_fixture|a{64}|x-hs-signup-key/)
 }
 const submit=(email,consent=true,headers={})=>fetch(origin+'/api/early-access',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify({email,consent,consentVersion:'holy-shirt-news-email-v2',locale:'es'})})
 for(const email of ['Signup@Example.Invalid','signup@example.invalid']){
  const r=await submit(email)
  assert.equal(r.status,200);assert.deepEqual(await r.json(),{status:'registered'});assert.match(r.headers.get('cache-control'),/no-store/)
 }
 assert.equal((await submit('signup@example.invalid',false)).status,400)
 assert.equal((await submit('signup@example.invalid',true,{Origin:'https://other.invalid'})).status,400)
 assert.equal((await submit('failure@example.invalid')).status,503)
 assert.equal((await fetch(origin+'/api/early-access')).status,405)
 console.log('EARLY_ACCESS_HTTP_SYNTHETIC_PASS')
} finally {
 const end=once(child,'exit').catch(()=>{})
 child.kill('SIGTERM')
 await Promise.race([end,delay(2000)])
 if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL')
}
