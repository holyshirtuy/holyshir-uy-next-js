// CI only; caller independently checks the network namespace contains only loopback.
const Module = require('node:module')
const crypto = require('node:crypto')
const original = Module._load
const digest = crypto.createHash('sha256').update('a'.repeat(64)).digest('hex')
Module._load = function (request, parent, isMain) {
 if (request === 'pg') return {Pool: class {
  constructor(c) { if(c.user!=='hs_preopening_app'||c.password!=='synthetic-not-a-password'||c.ssl?.rejectUnauthorized!==true) throw Error('unexpected fixture config') }
  on(){}
  async query(q, args) {
   if(!q.includes('hs_rewards.check_preopening_invite')||args[1]!=='hs_preopening_app')throw Error('unexpected fixture query')
   return {rows:[{subscriber:args[0]===digest?'00000000-0000-4000-8000-000000000001':null}]}
  }
 }}
 return original.apply(this,arguments)
}
