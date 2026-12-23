import assert from 'node:assert/strict'
import { execFileSync,spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir,writeFile,rm,rmdir } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
assert.equal(process.env.CI,'true')
assert.deepEqual(JSON.parse(execFileSync('ip',['-j','link','show'],{encoding:'utf8'})).map(x=>x.ifname),['lo'])
const origin='http://127.0.0.1:3095'
const files=['public/drop-001/qa-private-a.png','public/drop-001/qa-private-b.png']
const createdDir=await mkdir('public/drop-001',{recursive:true})
for(const p of files)await writeFile(p,Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aV1sAAAAASUVORK5CYII=','base64'),{flag:'wx'})
const env={PATH:process.env.PATH,HOME:process.env.HOME,NODE_ENV:'production',NEXT_TELEMETRY_DISABLED:'1',HS_PRELAUNCH_MODE:'1',HS_CATALOG_RPC_ENABLED:'0',VERCEL:'1',VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:'main',HS_PRIVATE_PREOPEN_ENABLED:'1',HS_PRIVATE_PREOPEN_DB_HOST:'db.xvwgodrpdbqoppgtruna.supabase.co',HS_PRIVATE_PREOPEN_DB_USER:'hs_preopening_app',HS_PRIVATE_PREOPEN_DB_PASSWORD:'synthetic-not-a-password',HS_PRIVATE_PREOPEN_DB_CA:'synthetic-ca',HS_PRIVATE_PREOPEN_WHATSAPP:'59890000000',HS_PRIVATE_PREOPEN_PHOTOS:'/drop-001/qa-private-a.png,/drop-001/qa-private-b.png'}
const child=spawn(process.execPath,['--require','./scripts/private-preopening-fixture.cjs','node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3095'],{env,stdio:'inherit'})
try {
 let ready=false
 for(let i=0;i<80;i++){try{if((await fetch(origin+'/preapertura')).ok){ready=true;break}}catch{}await delay(250)}
 assert.ok(ready)
 const unauth=await fetch(origin+'/preapertura')
 assert.match(unauth.headers.get('cache-control'),/no-store/)
 assert.equal(unauth.headers.get('referrer-policy'),'no-referrer')
 assert.doesNotMatch(await unauth.text(),/qa-private-a\.png|59890000000|ACCESS [A-F0-9]{20}/)
 const submit=(token,requestOrigin='https://www.holyshirt.uy')=>fetch(origin+'/api/preapertura',{method:'POST',headers:{Origin:requestOrigin,'Content-Type':'application/json'},body:JSON.stringify({token})})
 assert.equal((await submit('a'.repeat(64),'https://other.invalid')).status,403)
 assert.equal((await submit('short')).status,403)
 const denied=await submit('b'.repeat(64));assert.equal(denied.status,403);assert.equal(denied.headers.get('set-cookie'),null)
 const accepted=await submit('a'.repeat(64))
 assert.equal(accepted.status,200)
 const cookie=accepted.headers.get('set-cookie')
 assert.match(cookie,/HttpOnly/i);assert.match(cookie,/Secure/i);assert.match(cookie,/SameSite=strict/i)
 const html=await(await fetch(origin+'/preapertura',{headers:{cookie:cookie.split(';')[0]}})).text()
 assert.match(html,/qa-private-a\.png/)
 assert.match(html,/59890000000/)
 assert.doesNotMatch(html,/synthetic-not-a-password|a{64}|00000000-0000-4000-8000-000000000001/)
 const bad=await(await fetch(origin+'/preapertura',{headers:{cookie:'__Host-hs-preopening='+ 'b'.repeat(64)}})).text()
 assert.doesNotMatch(bad,/qa-private-a\.png|59890000000/)
 assert.equal((await fetch(origin+'/catalogo',{redirect:'manual'})).status,307)
 await rm(files[1])
 const missing=await(await fetch(origin+'/preapertura',{headers:{cookie:cookie.split(';')[0]}})).text()
 assert.doesNotMatch(missing,/59890000000/)
 console.log('PRIVATE_PREOPENING_HTTP_SYNTHETIC_PASS')
} finally {
 const end=once(child,'exit').catch(()=>{})
 child.kill('SIGTERM');await Promise.race([end,delay(2000)])
 if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL')
 for(const p of files)await rm(p,{force:true})
 if(createdDir)await rmdir('public/drop-001')
}
