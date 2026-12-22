// CI-only preload, no network. Patch the actual node pg module and its Pool prototype.
const crypto = require('node:crypto')
const pg = require('pg')
const digest = crypto.createHash('sha256').update('a'.repeat(64)).digest('hex')
const originalQuery=pg.Pool.prototype.query
pg.Pool.prototype.query=async function(q,args){
 if(typeof q!=='string'||!q.includes('hs_rewards.check_preopening_invite')) return originalQuery.apply(this,arguments)
 if(this.options.user!=='hs_preopening_app'||this.options.password!=='synthetic-not-a-password'||this.options.ssl?.rejectUnauthorized!==true||args[1]!=='hs_preopening_app') throw Error('unexpected fixture configuration')
 console.log('PRIVATE_PREOPENING_FIXTURE_QUERY')
 return {rows:[{subscriber:args[0]===digest?'00000000-0000-4000-8000-000000000001':null}]}
}
