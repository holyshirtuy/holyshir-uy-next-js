import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'

const origin='https://www.holyshirt.uy'
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export function message(kind,row) {
 if(!uuid.test(row.job_id)||!['es','en'].includes(row.locale)||!/^\S+@\S+\.\S+$/.test(row.recipient)||/[\r\n]/.test(row.recipient)||
 !/^[A-Za-z0-9_-]{43}$/.test(row.unsubscribe_token)) throw Error('invalid delivery record')
 const es=row.locale==='es'
 const unsubscribe=origin+'/acceso-anticipado/baja#t='+row.unsubscribe_token
 let subject,text
 if(kind==='invite'){
  if(!/^[0-9a-f]{64}$/.test(row.code)||!Number.isFinite(new Date(row.public_at).getTime()))throw Error('invalid invitation')
  const expires=new Intl.DateTimeFormat(es?'es-UY':'en-GB',{dateStyle:'long',timeStyle:'short',timeZone:'America/Montevideo'}).format(new Date(row.public_at))
  subject='DROP 001 — Your private access'
  text=es?('DROP 001. BE THERE FIRST.\n\nTu acceso privado está disponible hasta '+expires+' (Montevideo).\n15 piezas. Sin reposición. $1.290 UYU.\n\nAccedé con tu enlace individual: '):('DROP 001. BE THERE FIRST.\n\nYour private access is available until '+expires+' (Montevideo time).\n15 pieces. No restock. UYU 1,290.\n\nUse your individual link: ')
  text+=origin+'/preapertura#'+row.code+'\n\n'+(es?'El acceso no garantiza una unidad. La disponibilidad se confirma al reservar por WhatsApp. No compartas tu enlace.':'Access does not guarantee stock. Availability is confirmed when reserving via WhatsApp. Do not share your link.')
 }else if(kind==='discount'){
  if(!/^HS-[0-9A-F]{32}$/.test(row.code))throw Error('invalid coupon')
  subject='DROP 002 — SECOND CHANCE'
  text=es?'No llegaste a DROP 001. Tu próxima oportunidad tiene un 15% de descuento en prendas de DROP 002.\n\nTu código: ':'Missed DROP 001? Your next opportunity comes with 15% off DROP 002 apparel.\n\nYour code: '
  text+=row.code+'\n\n'+(es?'Un solo uso durante DROP 002, hasta su cierre o agotamiento. No acumulable ni canjeable por efectivo.':'Single use during DROP 002, until it closes or sells out. Cannot be combined or exchanged for cash.')
 }else throw Error('invalid delivery kind')
 return {sender:{name:'HOLY SHIRT',email:'hola@holyshirt.uy'},to:[{email:row.recipient,contactPixelTrackingConsent:false}],subject,textContent:text+'\n\n'+(es?'Darme de baja: ':'Unsubscribe: ')+unsubscribe,tags:[kind==='invite'?'drop001-private-invite':'drop001-second-chance']}
}
export async function deliver(kind,limit,db,transport,key) {
 if(!['invite','discount'].includes(kind)||!Number.isInteger(limit)||limit<1||limit>100||!key||/[\r\n]/.test(key))throw Error('invalid delivery configuration')
 let accepted=0,uncertain=0
 for(let i=0;i<limit;i++){
  const row=(await db.query('select * from hs_rewards.claim_mail($1)',[kind])).rows[0]
  if(!row)break
  let state='uncertain'
  try {
   const mail=message(kind,row)
   const active=(await db.query('select hs_rewards.mail_is_active($1) as active',[row.job_id])).rows[0]?.active
   if(active===true){
    const result=await transport('https://api.brevo.com/v3/smtp/email',{method:'POST',redirect:'error',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(7000),headers:{'api-key':key,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(mail)})
    if(result.status===201&&!result.redirected&&result.body){
     const reader=result.body.getReader(),decoder=new TextDecoder();let bytes=0,data=''
     try {for(;;){const x=await reader.read();if(x.done)break;bytes+=x.value.length;if(bytes>2048){await reader.cancel();throw Error('response too large')}data+=decoder.decode(x.value,{stream:true})}data+=decoder.decode()
      const value=JSON.parse(data)
      if(typeof value.messageId==='string'&&/^<[^<>\s]{1,240}>$/.test(value.messageId))state='accepted'
     }finally{reader.releaseLock()}
    }
   }
  }catch{}
  await db.query('select hs_rewards.mark_mail($1,$2)',[row.job_id,state])
  if(state==='accepted')accepted++;else{uncertain++;break} // no automatic resend
 }
 return {accepted,uncertain}
}
async function selfTest(){
 const row={job_id:'00000000-0000-4000-8000-000000000001',recipient:'test@example.invalid',locale:'es',code:'a'.repeat(64),unsubscribe_token:Buffer.alloc(32).toString('base64url'),public_at:'2026-12-31T18:00:00Z'}
 assert.match(message('invite',row).textContent,/preapertura#a{64}/)
 assert.match(message('invite',row).textContent,/baja#t=/)
 assert.match(message('discount',{...row,locale:'en',code:'HS-'+'A'.repeat(32)}).textContent,/15% off/)
 assert.throws(()=>message('founding_member',row))
 assert.throws(()=>message('invite',{...row,recipient:'x@example.invalid\nBcc:other@example.invalid'}))
 let claims=0,marks=[],sends=0
 const mock={async query(q,args){if(q.includes('claim_mail'))return {rows:claims++===0?[row]:[]};if(q.includes('mail_is_active'))return {rows:[{active:true}]};marks.push(args[1]);return {rows:[]}}}
 const sent=async(url,opts)=>{sends++;assert.equal(url,'https://api.brevo.com/v3/smtp/email');const m=JSON.parse(opts.body);assert.equal(m.to.length,1);assert.equal(m.to[0].email,row.recipient);assert.equal(m.htmlContent,undefined);return new Response(JSON.stringify({messageId:'<synthetic@test.invalid>'}),{status:201})}
 assert.deepEqual(await deliver('invite',3,mock,sent,'synthetic'),{accepted:1,uncertain:0})
 assert.deepEqual(marks,['accepted']);assert.equal(sends,1)
 claims=0;marks=[]
 assert.deepEqual(await deliver('invite',3,mock,async()=>{throw Error('timeout')},'synthetic'),{accepted:0,uncertain:1})
 assert.equal(claims,1);assert.deepEqual(marks,['uncertain'])
 claims=0;marks=[]
 const inactive={query:(q,args)=>q.includes('mail_is_active')?Promise.resolve({rows:[{active:false}]}):mock.query(q,args)}
 assert.deepEqual(await deliver('invite',3,inactive,sent,'synthetic'),{accepted:0,uncertain:1});assert.equal(sends,1)
 console.log('DROP001_DELIVERY_SYNTHETIC_PASS')
}
async function main(){
 const [mode,kind,rawLimit]=process.argv.slice(2)
 if(mode==='--test'){await selfTest();return}
 if(mode!=='--send'||process.env.HS_DROP001_DELIVERY_SEND!=='YES'||!['invite','discount'].includes(kind)||!/^(?:[1-9]|[1-9][0-9]|100)$/.test(rawLimit??''))throw Error('explicit send authorization required')
 const env=process.env
 if(env.HS_DROP001_DELIVERY_DB_HOST!=='db.xvwgodrpdbqoppgtruna.supabase.co'||!env.HS_DROP001_DELIVERY_DB_PASSWORD||!env.HS_DROP001_DELIVERY_DB_CA||!env.HS_DROP001_DELIVERY_BREVO_KEY)throw Error('missing dedicated production credentials')
 const {Client}=await import('pg')
 const db=new Client({host:env.HS_DROP001_DELIVERY_DB_HOST,port:5432,database:'postgres',user:'hs_drop001_mailer',password:env.HS_DROP001_DELIVERY_DB_PASSWORD,ssl:{ca:env.HS_DROP001_DELIVERY_DB_CA,rejectUnauthorized:true},connectionTimeoutMillis:5000,statement_timeout:10000})
 try{await db.connect();const r=await deliver(kind,Number(rawLimit),db,fetch,env.HS_DROP001_DELIVERY_BREVO_KEY);console.log(JSON.stringify(r));if(r.uncertain)process.exitCode=2}finally{await db.end()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(()=>{console.error('Delivery stopped; review private delivery status before any further action.');process.exitCode=1})
