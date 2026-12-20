import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'
const {outputText}=ts.transpileModule(readFileSync(new URL('./early-access-confirmation-email-draft.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}})
const mod={exports:{}};new Function('exports','module','require',outputText)(mod.exports,mod,createRequire(import.meta.url))
const {draftConfirmationEmail}=mod.exports
const token=Buffer.alloc(32,7).toString('base64url')
test('both confirmation templates use a fixed HTTPS origin, fragment token and no remote scripts/images',()=>{
 for(const locale of ['es','en']){
  const mail=draftConfirmationEmail(locale,token)
  assert.match(mail.subject,/HOLY SHIRT/)
  const href=mail.html.match(/href="([^"]+)"/)[1]
  const url=new URL(href)
  assert.equal(url.origin,'https://www.holyshirt.uy')
  assert.equal(url.pathname,'/acceso-anticipado/confirmar')
  assert.equal(url.search,'');assert.equal(url.hash,'#t='+token)
  assert.ok(mail.text.includes(href))
  assert.doesNotMatch(mail.html,/<(?:script|img|iframe)\b|mailto:|example\.invalid/)
  assert.doesNotMatch(mail.subject,new RegExp(token))
 }
})
test('reject invalid or injectable token and locale',()=>{
 for(const bad of ['',token+'=',token+'?x=1','a" onclick="bad','😎']) assert.throws(()=>draftConfirmationEmail('es',bad),/Invalid confirmation token/)
 assert.throws(()=>draftConfirmationEmail('fr',token),/Invalid locale/)
})
