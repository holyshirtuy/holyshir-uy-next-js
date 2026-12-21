import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import ts from 'typescript'
const nodeRequire=createRequire(import.meta.url)
const cache={}
function load(path){
 if(cache[path])return cache[path]
 const {outputText}=ts.transpileModule(readFileSync(new URL(path+'.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}})
 const mod={exports:{}}
 new Function('exports','module','require',outputText)(mod.exports,mod,p=>p.startsWith('./')?load(p):nodeRequire(p))
 return cache[path]=mod.exports
}
const {createV3Service,brevoConfirmationMailer,tokenDigest,createV3Handler,parseV3,postgresSubscriberRepository}=load('./early-access-v3')
const {earlyAccessV3Preview, earlyAccessV3SignupPreview}=load('./early-access-v3-preview')
const {earlyAccessV3Production, earlyAccessV3SignupProduction, earlyAccessV3ProductionPrivacy}=load('./early-access-v3-production')
const previewHost='holyshir-uy-next-js-git-codex-holyshirt-integracion-holy-shirt.vercel.app'
const previewEnv={
 VERCEL: '1',
 VERCEL_ENV: 'preview',
 VERCEL_GIT_COMMIT_REF: 'codex/holyshirt-integracion',
 VERCEL_BRANCH_URL: previewHost,
 HS_EARLY_ACCESS_V3_PREVIEW: '1',
 HS_PRELAUNCH_MODE: '1',
}
const input={email:'test@example.invalid',locale:'es',consent:true,consentVersion:'holy-shirt-news-email-v3'}
const origin='http://localhost:3000'
function fake(){
 const rows=[],calls=[]
 const repo={async claim(r){if(rows.some(x=>x.email===r.email))return false;rows.push(r);return true},
 async delivery(id,status){calls.push(status)},
 async consume(p,d){calls.push([p,d])}}
 let sent=[]
 const send=brevoConfirmationMailer('synthetic-key',async (url,options)=>{sent.push([url,JSON.parse(options.body)]);return Response.json({messageId:'<test@invalid>'},{status:201})})
 const service=createV3Service(repo,send)
 return {rows,calls,sent,service,handler:createV3Handler(service,origin,async token=>token==='synthetic-challenge'?'valid':'invalid')}
}
const req=(method,body,o=origin)=>new Request(origin+'/api/test',{method,headers:{origin:o,'content-type':'application/json'},...(method==='POST'?{body:JSON.stringify(body)}:{})})

test('production registration requires its own scope, database role, prerequisites and published notice URL', () => {
 const production = {
  VERCEL: '1', VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: 'main', HS_PRELAUNCH_MODE: '1', HS_EARLY_ACCESS_MODE: 'v3',
  HS_EARLY_ACCESS_V3_PROD_DB_HOST: 'aws-0-sa-east-1.pooler.supabase.com',
  HS_EARLY_ACCESS_V3_PROD_DB_USER: 'hs_early_access_v3_prod.xvwgodrpdbqoppgtruna',
  HS_EARLY_ACCESS_V3_PROD_DB_PASSWORD: 'synthetic-db-password', HS_EARLY_ACCESS_V3_PROD_DB_CA: 'synthetic-ca',
  HS_EARLY_ACCESS_V3_PROD_TURNSTILE_SITE_KEY: 'synthetic-site-key', HS_EARLY_ACCESS_V3_PROD_TURNSTILE_SECRET: 'synthetic-secret',
  HS_EARLY_ACCESS_V3_PROD_BREVO_KEY: 'synthetic-brevo-key', HS_EARLY_ACCESS_V3_PROD_PRIVACY_URL: 'https://www.holyshirt.uy/privacidad',
  HS_EARLY_ACCESS_V3_PROD_PRIVACY_NOTICE: JSON.stringify({
   es: [{ heading: 'Finalidad', body: 'Aviso sintético para verificar la ruta.' }],
   en: [{ heading: 'Purpose', body: 'Synthetic notice to test the route.' }],
  }),
 }
 assert.equal(earlyAccessV3SignupProduction(production)?.origin, 'https://www.holyshirt.uy')
 assert.equal(earlyAccessV3SignupProduction(production)?.privacyHref, '/privacidad')
 const operatorAccess = 'a'.repeat(64)
 const productionTest = {
  ...production, HS_EARLY_ACCESS_MODE: 'v3-test', HS_EARLY_ACCESS_V3_PROD_TEST_ACCESS: operatorAccess,
  HS_EARLY_ACCESS_V3_PROD_TEST_EMAIL: 'TEST@example.invalid', HS_EARLY_ACCESS_V3_PROD_TEST_UNTIL: String(Date.now() + 60000),
 }
 assert.equal(earlyAccessV3SignupProduction(productionTest), null)
 assert.equal(earlyAccessV3SignupProduction(productionTest, 'b'.repeat(64)), null)
 assert.equal(earlyAccessV3SignupProduction(productionTest, operatorAccess)?.testEmail, 'test@example.invalid')
 assert.equal(earlyAccessV3SignupProduction({...productionTest, HS_EARLY_ACCESS_V3_PROD_TEST_UNTIL:'0'}, operatorAccess), null)
 assert.equal(earlyAccessV3SignupProduction({...productionTest, VERCEL_ENV:'preview'}, operatorAccess), null)
 assert.equal(earlyAccessV3SignupProduction({...productionTest, HS_EARLY_ACCESS_MODE:'closed'}, operatorAccess), null)
 assert.equal(earlyAccessV3SignupProduction({...productionTest, HS_EARLY_ACCESS_MODE:'v3'}, operatorAccess)?.testEmail, undefined)
 for (const overrides of [
  { VERCEL_ENV: 'preview' }, { VERCEL_GIT_COMMIT_REF: 'codex/holyshirt-integracion' }, { VERCEL: undefined },
  { NODE_TLS_REJECT_UNAUTHORIZED: '0' }, { HS_EARLY_ACCESS_V3_PROD_DB_USER: 'postgres.xvwgodrpdbqoppgtruna' },
  { HS_EARLY_ACCESS_V3_PROD_DB_HOST: 'db.pvjxpuasinftvhscxtrl.supabase.co' },
  { HS_EARLY_ACCESS_V3_PROD_DB_CA: '' }, { HS_EARLY_ACCESS_V3_PROD_BREVO_KEY: '' },
  { HS_EARLY_ACCESS_MODE: 'email' }, { HS_EARLY_ACCESS_MODE: 'closed' },
  { HS_EARLY_ACCESS_V3_PROD_PRIVACY_URL: '' }, { HS_EARLY_ACCESS_V3_PROD_PRIVACY_URL: 'https://example.invalid/privacidad' },
  { HS_EARLY_ACCESS_V3_PROD_PRIVACY_NOTICE: '' }, { HS_EARLY_ACCESS_V3_PROD_PRIVACY_NOTICE: '{"es":[],"en":[]}' },
 ]) assert.equal(earlyAccessV3SignupProduction({ ...production, ...overrides }), null)
 assert.ok(earlyAccessV3Production({ ...production, HS_EARLY_ACCESS_MODE: 'closed', HS_EARLY_ACCESS_V3_PROD_BREVO_KEY: undefined }))
 assert.ok(earlyAccessV3ProductionPrivacy({ ...production, HS_EARLY_ACCESS_MODE: 'closed', HS_EARLY_ACCESS_V3_PROD_DB_PASSWORD: undefined }))
 assert.equal(earlyAccessV3Preview(production), null)
})

test('production rejects missing age attestations and never persists the input field', async () => {
 const f = fake()
 const handler = createV3Handler(f.service, origin, async () => 'valid', { requireAdult: true })
 for (const adult of [undefined, false, 'true']) {
  assert.equal((await handler(req('POST', { ...input, adult, turnstileToken: 'fixture' }), 'register')).status, 400)
 }
 assert.equal(f.rows.length, 0)
 assert.equal(f.sent.length, 0)
 assert.equal((await handler(req('POST', { ...input, adult: true, turnstileToken: 'fixture' }), 'register')).status, 202)
 assert.equal(f.rows.length, 1)
 assert.equal(Object.hasOwn(f.rows[0], 'adult'), false)
 assert.equal(f.sent.length, 1)
})
test('explicit consent, canonical email, locale',()=>{assert.deepEqual(parseV3({...input,email:' TEST@example.invalid '}),input);assert.equal(parseV3({...input,consent:false}),null);assert.equal(parseV3({...input,extra:true}),null);assert.equal(parseV3({...input,consentVersion:'wrong'}),null)})
test('single send, hash-only DB and distinct links; duplicate neutral',async()=>{
 const f=fake();assert.equal((await f.handler(req('POST',{...input,turnstileToken:'synthetic-challenge'}),'register')).status,202)
 assert.equal((await f.handler(req('POST',{...input,turnstileToken:'synthetic-challenge'}),'register')).status,202)
 assert.equal(f.sent.length,1)
 const [url,mail]=f.sent[0];assert.equal(url,'https://api.brevo.com/v3/smtp/email');assert.deepEqual(mail.to,[{email:input.email,contactPixelTrackingConsent:false}]);assert.equal(f.calls[0],'accepted')
 const [a,b]=[...mail.textContent.matchAll(/#t=([\w-]{43})/g)].map(m=>m[1])
 assert.notEqual(a,b);assert.equal(f.rows[0].confirmDigest,tokenDigest('confirm',a));assert.equal(f.rows[0].unsubscribeDigest,tokenDigest('unsubscribe',b));assert.ok(!JSON.stringify(f.rows).includes(a));assert.ok(!JSON.stringify(f.rows).includes(b))
 assert.equal((await f.handler(req('GET',null),'confirm')).status,405)
 assert.equal((await f.handler(req('POST',{token:a},'https://other.invalid'),'confirm')).status,400)
 assert.equal((await f.handler(req('POST',{token:a}),'confirm')).status,202)
 assert.equal((await f.handler(req('POST',{token:b}),'unsubscribe')).status,202)
 assert.deepEqual(f.calls.slice(1),[['confirm',tokenDigest('confirm',a)],['unsubscribe',tokenDigest('unsubscribe',b)]])
 assert.notEqual(tokenDigest('confirm',a),tokenDigest('unsubscribe',a))
})
test('malformed tokens neutral, oversized request rejected',async()=>{
 const f=fake();assert.equal((await f.handler(req('POST',{token:'invalid'}),'unsubscribe')).status,202);assert.equal(f.calls.length,0)
 assert.equal((await f.handler(req('POST',{...input,email:'x'.repeat(4000)}),'register')).status,400);assert.equal(f.sent.length,0)
})
test('Brevo failure and uncertain JSON never retry',async()=>{
 const tok=Buffer.alloc(32,2).toString('base64url')
 for(const res of [()=>new Response(null,{status:429}),()=>Response.json({unexpected:1},{status:201}),()=>{throw Error('timeout')}]) {
  let count=0;const mail=brevoConfirmationMailer('fake',async()=>{count++;return res()});assert.equal(await mail(input,tok,tok),'uncertain');assert.equal(count,1)
 }
})
test('Postgres claim transaction rollback duplicate and parameterized token consumption',async()=>{
 const queries=[]
 const client={async query(q,args){queries.push([q,args]);return {rowCount:q.startsWith('update')?1:0}},release(){}}
 const repo=postgresSubscriberRepository({connect:async()=>client,query:client.query})
 assert.equal(await repo.claim({...input,id:'fake',confirmDigest:'a',unsubscribeDigest:'b'}),false)
 assert.equal(queries.at(-1)[0],'rollback')
 await repo.consume('confirm','digest');assert.match(queries.at(-1)[0],/confirmed_at is null and withdrawn_at is null/);assert.deepEqual(queries.at(-1)[1],['digest'])
 await repo.consume('unsubscribe','digest');assert.match(queries.at(-1)[0],/withdrawn_at is null/)
})

test('signup fails closed before any claim without server-side verification', async () => {
 const f=fake()
 const route=createV3Handler(f.service,origin)
 assert.equal((await route(req('POST',input),'register')).status,503)
 assert.equal((await f.handler(req('POST',{...input,turnstileToken:'invalid'}),'register')).status,400)
 assert.equal(f.rows.length,0)
 assert.equal(f.sent.length,0)
})

test('link-only Preview route passes digests to the PostgreSQL repository', async () => {
 const queries=[]
 const repository=postgresSubscriberRepository({async query(sql, values) {
  queries.push({sql, values})
  return {rowCount: 1}
 }})
 const handler=createV3Handler({async register() { throw Error('link route must not register') }, consume:repository.consume}, origin)
 const confirmation=Buffer.alloc(32,3).toString('base64url')
 const withdrawal=Buffer.alloc(32,4).toString('base64url')
 assert.equal((await handler(req('POST',{token:confirmation}),'confirm')).status,202)
 assert.equal((await handler(req('POST',{token:withdrawal}),'unsubscribe')).status,202)
 assert.equal((await handler(req('POST',{token:'invalid'}),'confirm')).status,202)
 assert.equal(queries.length,2)
 assert.match(queries[0].sql,/where confirm_digest=\$1/)
 assert.match(queries[1].sql,/where unsubscribe_digest=\$1/)
 assert.deepEqual(queries.map(query=>query.values), [
  [tokenDigest('confirm', confirmation)],
  [tokenDigest('unsubscribe', withdrawal)],
 ])
})

test('Brevo receives only plain text with both direct Preview links', async () => {
 const {origin: preview}=earlyAccessV3Preview(previewEnv)
 const token=Buffer.alloc(32,1).toString('base64url')
 let body
 const send=brevoConfirmationMailer('synthetic-key',async (_url,options)=>{
  body=JSON.parse(options.body)
  return Response.json({messageId:'<test@invalid>'},{status:201})
 }, preview)
 assert.equal(await send(input,token,token),'accepted')
 for (const action of ['confirmar','baja']) {
  assert.ok(body.textContent.includes(preview+'/acceso-anticipado/'+action+'#t='+token))
 }
 assert.equal(Object.hasOwn(body, 'htmlContent'), false)
 assert.equal(Object.hasOwn(body, 'templateId'), false)
 assert.doesNotMatch(body.textContent,/www\.holyshirt\.uy/)
})

test('Preview origin uses the protected branch alias for every deployment', () => {
 for (const VERCEL_URL of ['first-deployment.vercel.app', 'second-deployment.vercel.app', undefined]) {
  assert.deepEqual(earlyAccessV3Preview({...previewEnv, VERCEL_URL}), {origin: 'https://' + previewHost})
 }
 for (const overrides of [
  {VERCEL_ENV: 'production'},
  {VERCEL: undefined},
  {VERCEL_GIT_COMMIT_REF: 'main'},
  {VERCEL_GIT_COMMIT_REF: undefined},
  {VERCEL_BRANCH_URL: 'other-project.vercel.app'},
  {VERCEL_BRANCH_URL: undefined, VERCEL_URL: previewHost},
  {HS_EARLY_ACCESS_V3_PREVIEW: '0'},
  {HS_PRELAUNCH_MODE: '0'},
 ]) {
  assert.equal(earlyAccessV3Preview({...previewEnv, ...overrides}), null)
 }
})

test('Preview signup exposes only the public Turnstile key', () => {
 const env={
  ...previewEnv,
  HS_EARLY_ACCESS_V3_TURNSTILE_SITE_KEY: 'synthetic-site-key',
  HS_EARLY_ACCESS_V3_TURNSTILE_SECRET: 'synthetic-verifier',
  HS_EARLY_ACCESS_V3_BREVO_KEY: 'synthetic-mail-key',
  HS_EARLY_ACCESS_V3_TEST_EMAIL: 'test@example.invalid',
  HS_EARLY_ACCESS_V3_STAGING_DB_PASSWORD: 'synthetic-db-password',
  HS_EARLY_ACCESS_V3_STAGING_DB_CA: 'synthetic-ca',
 }
 assert.equal(earlyAccessV3SignupPreview(previewEnv), null)
 assert.deepEqual(earlyAccessV3SignupPreview(env), {origin: 'https://' + previewHost, siteKey: 'synthetic-site-key'})
 assert.equal(earlyAccessV3SignupPreview({...env, HS_EARLY_ACCESS_V3_STAGING_DB_CA: undefined}), null)
 assert.equal(earlyAccessV3SignupPreview({...env, VERCEL_GIT_COMMIT_REF: 'main'}), null)
})
