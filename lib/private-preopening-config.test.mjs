import assert from 'node:assert/strict'
import test from 'node:test'
import { privatePreopeningConfig } from './private-preopening-config.ts'
const env={VERCEL:'1',VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:'main',HS_PRELAUNCH_MODE:'1',HS_PRIVATE_PREOPEN_ENABLED:'1',
 HS_PRIVATE_PREOPEN_DB_HOST:'db.xvwgodrpdbqoppgtruna.supabase.co',HS_PRIVATE_PREOPEN_DB_USER:'hs_preopening_app',
 HS_PRIVATE_PREOPEN_DB_PASSWORD:'synthetic-not-a-password',HS_PRIVATE_PREOPEN_DB_CA:'synthetic-ca',
 HS_PRIVATE_PREOPEN_WHATSAPP:'59890000000',HS_PRIVATE_PREOPEN_PHOTOS:'/drop-001/a.webp,/drop-001/b.webp'}
test('private catalog fail closed in all nonproduction or disabled modes',()=>{
 assert.equal(privatePreopeningConfig({}),null)
 for(const [key,value] of Object.entries({VERCEL:'0',VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'feature',HS_PRELAUNCH_MODE:'0',HS_PRIVATE_PREOPEN_ENABLED:'0',NODE_TLS_REJECT_UNAUTHORIZED:'0',HS_PRIVATE_PREOPEN_DB_HOST:'example.invalid',HS_PRIVATE_PREOPEN_DB_USER:'postgres',HS_PRIVATE_PREOPEN_DB_PASSWORD:'',HS_PRIVATE_PREOPEN_DB_CA:'',HS_PRIVATE_PREOPEN_PHOTOS:'/drop-001/a.webp',HS_PRIVATE_PREOPEN_WHATSAPP:'wrong'})) assert.equal(privatePreopeningConfig({...env,[key]:value}),null,key)
})
test('two approved assets, fixed host, credential role, and restricted paths',()=>{
 assert.ok(privatePreopeningConfig(env))
 for(const photos of ['/drop-001/a.webp,/drop-001/a.webp','https://example.invalid/a.webp,/drop-001/b.webp','/drop-001/../x.png,/drop-001/b.webp'])assert.equal(privatePreopeningConfig({...env,HS_PRIVATE_PREOPEN_PHOTOS:photos}),null)
 assert.ok(privatePreopeningConfig({...env,HS_PRIVATE_PREOPEN_DB_HOST:'aws-0-sa-east-1.pooler.supabase.com',HS_PRIVATE_PREOPEN_DB_USER:'hs_preopening_app.xvwgodrpdbqoppgtruna'}))
})
