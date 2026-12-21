import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'

// This test runs only in an ephemeral, network-isolated CI checkout. Never use
// real product photos, actual contact details, external services or a real deployment.
assert.equal(process.env.CI,'true')
assert.ok(!process.env.VERCEL)
assert.deepEqual(JSON.parse(execFileSync('ip',['-j','link','show'],{encoding:'utf8'})).map(device=>device.ifname),['lo'])
const source='lib/manual-launch.ts'
const original=await readFile(source,'utf8')
const empty='export const approvedManualPhotos: readonly string[] = []'
assert.ok(original.includes(empty),'Require the pre-photo candidate')
const dir='public/drop-001'
await mkdir(dir,{recursive:false}) // fail if any existing product assets are present
try {
 const a='iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAALUlEQVR4nGN89/opAy0BE01NH7Vg1IJRC0YtGLVg1IJRC0YtGLVg1IJRC6gIAMxrAv65kXBTAAAAAElFTkSuQmCC'
 const b='iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAKklEQVR4nO3NMQEAAAjDMMDB/JvFBHypgKaT1GfzegcAAAAAAAAAAACHLfpHAHOe7OO/AAAAAElFTkSuQmCC'
 await writeFile(dir+'/qa-synthetic-a.png',Buffer.from(a,'base64'),{flag:'wx'})
 await writeFile(dir+'/qa-synthetic-b.png',Buffer.from(b,'base64'),{flag:'wx'})
 await writeFile(source,original.replace(empty,"export const approvedManualPhotos: readonly string[] = ['/drop-001/qa-synthetic-a.png', '/drop-001/qa-synthetic-b.png']"))
 execFileSync(process.execPath,['node_modules/next/dist/bin/next','build','--webpack'],{stdio:'inherit'})
 execFileSync(process.execPath,['scripts/capture-manual-preview.mjs','--synthetic-consultation'],{stdio:'inherit'})
} finally {
 await writeFile(source,original)
 await rm(dir,{recursive:true,force:true})
 await rm('.next',{recursive:true,force:true})
 assert.equal(await readFile(source,'utf8'),original)
 console.log('SYNTHETIC CONTENT REMOVED')
}
