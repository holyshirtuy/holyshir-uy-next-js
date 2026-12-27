import test from 'node:test'
import assert from 'node:assert/strict'
import ts from 'typescript'
import fs from 'node:fs'
const source=ts.transpileModule(fs.readFileSync(new URL('./admin-auth-policy.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText
const {adminIdentityAllowed}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
const owner='00000000-0000-4000-8000-000000000001',user={id:owner,email_confirmed_at:'2026-12-26'},claims={sub:owner,role:'authenticated',iat:1000,exp:2000,session_id:'session-id'}
test('owner-only verified fresh session',()=>{assert.equal(adminIdentityAllowed(user,claims,owner,1050),true);for(const c of [{...claims,sub:'other'},{...claims,role:'anon'},{...claims,iat:100},{...claims,exp:1049},{...claims,session_id:undefined}])assert.equal(adminIdentityAllowed(user,c,owner,1050),false);assert.equal(adminIdentityAllowed({...user,id:'other'},claims,owner,1050),false);assert.equal(adminIdentityAllowed({id:owner},claims,owner,1050),false)})
