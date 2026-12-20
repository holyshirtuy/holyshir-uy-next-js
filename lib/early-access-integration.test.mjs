import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const load = (file, deps={}) => {
 const { outputText } = ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}})
 const mod={exports:{}}
 new Function('exports','module','require',outputText)(mod.exports,mod,key=>key in deps?deps[key]:require(key))
 return mod.exports
}
const core=load('./early-access.ts')
const { earlyAccessConfig, earlyAccessPublic, parseSignup }=core
const { handleEarlyAccess, persistEarlyAccess }=load('./early-access-server.ts',{'./early-access':core})
const env={HS_PRELAUNCH_MODE:'1',HS_EARLY_ACCESS_MODE:'email',HS_EARLY_ACCESS_TARGET:'staging',HS_EARLY_ACCESS_SITE_ORIGIN:'http://127.0.0.1:3091',HS_EARLY_ACCESS_PUBLISHABLE_KEY:'sb_publishable_fixture_fixture',HS_EARLY_ACCESS_WRITE_KEY:'a'.repeat(64),HS_EARLY_ACCESS_PRIVACY_CONTACT:'+59890000000'}
const config=earlyAccessConfig(env)
const valid={email:'Example@Example.invalid',consent:true,consentVersion:core.EARLY_ACCESS_CONSENT_VERSION,locale:'es'}
const req=(body,headers={})=>new Request(config.origin+'/api/early-access',{method:'POST',headers:{origin:config.origin,'content-type':'application/json',...headers},body:typeof body==='string'?body:JSON.stringify(body)})
test('only explicitly enabled prelaunch email configuration, pinned project and public-only config',()=>{
 assert.equal(config.rpc,'https://pvjxpuasinftvhscxtrl.supabase.co/rest/v1/rpc/hs_early_access_register_v2')
 assert.deepEqual(earlyAccessPublic(env),{contactHref:'https://wa.me/59890000000'})
 for(const patch of [{HS_PRELAUNCH_MODE:'0'},{HS_EARLY_ACCESS_MODE:'whatsapp'},{HS_EARLY_ACCESS_TARGET:'wrong'},{HS_EARLY_ACCESS_PUBLISHABLE_KEY:'sb_secret_no'},{HS_EARLY_ACCESS_WRITE_KEY:'a'},{HS_EARLY_ACCESS_PRIVACY_CONTACT:'bad'},{NODE_TLS_REJECT_UNAUTHORIZED:'0'},{HS_EARLY_ACCESS_TARGET:'production'}]) assert.equal(earlyAccessConfig({...env,...patch}),null)
 assert.match(earlyAccessConfig({...env,HS_EARLY_ACCESS_TARGET:'production',HS_EARLY_ACCESS_SITE_ORIGIN:'https://holyshirt.uy'}).rpc,/^https:\/\/xvwgodrpdbqoppgtruna\.supabase\.co\//)
})
test('email only and explicit consent, normalization, reject invalid or unknown fields',()=>{
 assert.deepEqual(parseSignup(valid),{email:'example@example.invalid',consent:true,consentVersion:core.EARLY_ACCESS_CONSENT_VERSION,locale:'es'})
 for(const change of [{email:'foo'}, {email:'a..b@c.com'}, {email:'a\n@c.com'}, {email:'a@-c.com'}, {consent:false},{consentVersion:undefined},{consentVersion:'drop-001-email-v1'},{locale:'xx'},{phone:'123'},{email:'a'.repeat(300)}]) assert.equal(parseSignup({...valid,...change}),null)
})
test('closed, cross-origin, unconsented, oversized and wrong content type never persist',async()=>{
 const never=()=>assert.fail('no transport')
 assert.equal((await handleEarlyAccess(req(valid),null,never)).status,503)
 for(const r of [req(valid,{origin:'https://example.invalid'}),req({...valid,consent:false}),req('x'.repeat(2048)),req(valid,{'content-type':'text/plain'})]) assert.equal((await handleEarlyAccess(r,config,never)).status,400)
})
test('success requires persistence, errors neutral and no-store',async()=>{
 const ok=await handleEarlyAccess(req(valid),config,async(_config,signup)=>{assert.equal(signup.email,'example@example.invalid');return 'registered'})
 assert.equal(ok.status,200)
 assert.deepEqual(await ok.json(),{status:'registered'})
 assert.match(ok.headers.get('cache-control'),/no-store/)
 const failed=await handleEarlyAccess(req(valid),config,async()=>{throw new Error('fixture')})
 assert.equal(failed.status,503)
 assert.deepEqual(await failed.json(),{status:'unavailable'})
})
test('pinned minimal POST, secret only server transport, exact response, reject failures',async()=>{
 const signup=parseSignup(valid)
 const good=await persistEarlyAccess(config,signup,async(url,init)=>{
  assert.equal(url,config.rpc)
  assert.equal(init.method,'POST')
  assert.equal(init.redirect,'error')
  assert.equal(init.headers.apikey,env.HS_EARLY_ACCESS_PUBLISHABLE_KEY)
  assert.equal(init.headers['x-hs-signup-key'],env.HS_EARLY_ACCESS_WRITE_KEY)
  assert.deepEqual(JSON.parse(init.body),{p_email:'example@example.invalid',p_consent:true,p_locale:'es',p_consent_version:core.EARLY_ACCESS_CONSENT_VERSION})
  return Response.json(true)
 })
 assert.equal(good,'registered')
 for(const reply of [Response.json(false),Response.json({value:true}),Response.json(true,{status:403}),new Response('x'.repeat(100),{headers:{'content-type':'application/json'}})]) assert.equal(await persistEarlyAccess(config,signup,async()=>reply),'unavailable')
})

test('registration transport cancels after a single bounded attempt, with client headroom', async t => {
 assert.equal(core.EARLY_ACCESS_TRANSPORT_TIMEOUT_MS,7000)
 assert.equal(core.EARLY_ACCESS_CLIENT_TIMEOUT_MS,10000)
 t.mock.timers.enable({apis:['setTimeout']})
 let signal, calls=0
 const pending=persistEarlyAccess(config,parseSignup(valid),(_url,init)=>{
  calls++; signal=init.signal
  return new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>reject(new Error('timeout')),{once:true}))
 })
 t.mock.timers.tick(6999)
 assert.equal(signal.aborted,false)
 t.mock.timers.tick(1)
 assert.equal(signal.aborted,true)
 assert.equal(await pending,'unavailable')
 assert.equal(calls,1)
})
