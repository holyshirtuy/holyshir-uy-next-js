import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, rm, rmdir, writeFile } from 'node:fs/promises'

// This test runs only in an ephemeral, network-isolated CI checkout. Never use
// real product photos, actual contact details, external services or a real deployment.
assert.equal(process.env.CI,'true')
assert.ok(!process.env.VERCEL)
assert.deepEqual(JSON.parse(execFileSync('ip',['-j','link','show'],{encoding:'utf8'})).map(device=>device.ifname),['lo'])
const source='lib/manual-launch.ts'
const original=await readFile(source,'utf8')
const declaration=/^export const approvedManualPhotos: readonly string\[\] = \[[\s\S]*?\](?:;)?(?=\r?$)/m
assert.ok(declaration.test(original),'Require an explicit approved-photo list')
const dir='public/drop-001'
const createdDir=await mkdir(dir,{recursive:true})
const created=[]
try {
 const a='iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAALUlEQVR4nGN89/opAy0BE01NH7Vg1IJRC0YtGLVg1IJRC0YtGLVg1IJRC6gIAMxrAv65kXBTAAAAAElFTkSuQmCC'
 const b='iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAKklEQVR4nO3NMQEAAAjDMMDB/JvFBHypgKaT1GfzegcAAAAAAAAAAACHLfpHAHOe7OO/AAAAAElFTkSuQmCC'
 await writeFile(dir+'/qa-synthetic-a.png',Buffer.from(a,'base64'),{flag:'wx'})
 created.push(dir+'/qa-synthetic-a.png')
 await writeFile(dir+'/qa-synthetic-b.png',Buffer.from(b,'base64'),{flag:'wx'})
 created.push(dir+'/qa-synthetic-b.png')
 await writeFile(source,original.replace(declaration,"export const approvedManualPhotos: readonly string[] = ['/drop-001/qa-synthetic-a.png', '/drop-001/qa-synthetic-b.png']"))
 execFileSync(process.execPath,['node_modules/next/dist/bin/next','build','--webpack'],{stdio:'inherit'})
 execFileSync(process.execPath,['scripts/capture-manual-preview.mjs','--synthetic-consultation'],{stdio:'inherit'})
} finally {
 await writeFile(source,original)
 for(const p of created)await rm(p,{force:true})
 if(createdDir)await rmdir(dir)
 await rm('.next',{recursive:true,force:true})
 assert.equal(await readFile(source,'utf8'),original)
 console.log('SYNTHETIC CONTENT REMOVED')
}
