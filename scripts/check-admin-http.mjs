import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
assert.equal(process.env.CI,'true')
assert.deepEqual(JSON.parse(execFileSync('ip',['-j','link','show'],{encoding:'utf8'})).map(x=>x.ifname),['lo'])
const origin='http://127.0.0.1:3098'
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3098'],{env:{PATH:process.env.PATH,HOME:process.env.HOME,NODE_ENV:'production',NEXT_TELEMETRY_DISABLED:'1',HS_PRELAUNCH_MODE:'1',HS_CATALOG_RPC_ENABLED:'0'},stdio:'inherit'})
try{let ready=false;for(let i=0;i<80;i++){try{if((await fetch(origin+'/admin')).ok){ready=true;break}}catch{}await delay(250)}assert.ok(ready);const h=await fetch(origin+'/admin');assert.match(h.headers.get('cache-control')??'',/no-store/);assert.equal(h.headers.get('referrer-policy'),'no-referrer');assert.equal(h.headers.get('x-frame-options'),'DENY');const html=await h.text();assert.match(html,/todavía no está habilitado/);assert.doesNotMatch(html,/hs_admin_reader|HS_ADMIN_DB_PASSWORD|<form/);const api=await fetch(origin+'/api/admin/snapshot');assert.equal(api.status,404);assert.deepEqual(await api.json(),{error:'not_available'});console.log('ADMIN_FAIL_CLOSED_HTTP_PASS')}finally{const end=once(child,'exit').catch(()=>{});child.kill('SIGTERM');await Promise.race([end,delay(2000)]);if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL')}
