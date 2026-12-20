import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'
const require=createRequire(import.meta.url)
const {outputText}=ts.transpileModule(readFileSync(new URL('./early-access-turnstile-draft.ts', import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}})
const mod={exports:{}}
new Function('exports','module','require',outputText)(mod.exports,mod,require)
const {createTurnstileVerifier,TURNSTILE_ACTION,TURNSTILE_TIMEOUT_MS}=mod.exports
const now=Date.parse('2026-12-20T21:00:00.000Z')
const config={secret:'fixture-only-not-a-real-secret',hostname:'www.holyshirt.uy'}
const good={success:true,hostname:config.hostname,action:TURNSTILE_ACTION,challenge_ts:new Date(now).toISOString(),'error-codes':[]}
const fresh=()=>createTurnstileVerifier(()=>0,()=>now)
const never=()=>assert.fail('unexpected transport')
test('valid response; pinned HTTPS and exactly token + secret, no email or IP, no retry',async()=>{
 let calls=0
 const result=await fresh()(config,'fixture-token',async(url,init)=>{
  calls++
  assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify')
  assert.equal(init.method,'POST');assert.equal(init.redirect,'error')
  assert.equal(init.cache,'no-store');assert.equal(init.credentials,'omit')
  assert.deepEqual(JSON.parse(init.body),{secret:config.secret,response:'fixture-token'})
  return Response.json(good)
 })
 assert.equal(result,'valid');assert.equal(calls,1)
})
test('missing, oversized, unicode and whitespace tokens never leave server',async()=>{
 for(const token of [undefined,null,'',' ','a\n','😎','a'.repeat(2049)]) assert.equal(await fresh()(config,token,never),'invalid')
 assert.equal(await fresh()({...config,secret:''},'token',never),'unavailable')
})
test('provider success alone insufficient: hostname, action, time and errors fail closed',async()=>{
 for(const patch of [{success:false},{success:'true'},{hostname:'other.invalid'},{action:'other'},{challenge_ts:'x'},{challenge_ts:new Date(now-300001).toISOString()},{challenge_ts:new Date(now+30001).toISOString()},{'error-codes':['timeout-or-duplicate']}]) {
  assert.equal(await fresh()(config,'token',async()=>Response.json({...good,...patch})),'invalid')
 }
})
test('HTTP, content type, JSON, oversized body and transport failures fail closed',async()=>{
 const responses=[()=>Response.json(good,{status:429}),()=>Response.json(good,{status:500}),()=>new Response(JSON.stringify(good)),()=>new Response('{',{headers:{'content-type':'application/json'}}),()=>new Response('x'.repeat(4097),{headers:{'content-type':'application/json'}}),()=>{throw Error('fixture')}]
 for(const response of responses) assert.equal(await fresh()(config,'token',async()=>response()),'unavailable')
})
test('same local token rejected concurrently, after success, and after failure',async()=>{
 const verify=fresh();let finish,calls=0
 const pending=new Promise(r=>{finish=r})
 const attempt=verify(config,'token',async()=>{calls++;return pending})
 assert.equal(await verify(config,'token',never),'invalid')
 finish(Response.json(good));assert.equal(await attempt,'valid')
 assert.equal(await verify(config,'token',never),'invalid');assert.equal(calls,1)
 assert.equal(await verify(config,'failed',async()=>Response.json(good,{status:503})),'unavailable')
 assert.equal(await verify(config,'failed',never),'invalid')
})
test('bounded replay state fails closed without evicting live hashes',async()=>{
 let t=0;const verify=createTurnstileVerifier(()=>t,()=>now)
 for(let i=0;i<128;i++) assert.equal(await verify(config,'token'+i,async()=>Response.json(good)),'valid')
 assert.equal(await verify(config,'new',never),'unavailable')
 assert.equal(await verify(config,'token0',never),'invalid')
 t=330001
 assert.equal(await verify(config,'new',async()=>Response.json(good)),'valid')
 t=330000;assert.equal(await verify(config,'other',never),'unavailable')
})
test('single bounded verification attempt; no retry after timeout',async t=>{
 t.mock.timers.enable({apis:['setTimeout']})
 let calls=0,signal
 const pending=fresh()(config,'token',(_url,init)=>{
  calls++;signal=init.signal
  return new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>reject(Error('timeout')),{once:true}))
 })
 t.mock.timers.tick(TURNSTILE_TIMEOUT_MS-1);assert.equal(signal.aborted,false)
 t.mock.timers.tick(1);assert.equal(signal.aborted,true)
 assert.equal(await pending,'unavailable');assert.equal(calls,1)
})
