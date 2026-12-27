import {createClient} from '@supabase/supabase-js'
import {Pool} from 'pg'
import {adminConfig} from '@/lib/admin-config'
import {adminIdentityAllowed} from '@/lib/admin-auth-policy'
import {operationPayload} from '@/lib/admin-operation-policy'
export const runtime='nodejs'
export const dynamic='force-dynamic'
let db:{password:string;ca:string;pool:Pool}|undefined
const response=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store, max-age=0','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow','X-Frame-Options':'DENY'}})
export async function POST(req:Request){
 const c=adminConfig(),password=process.env.HS_ADMIN_WRITER_DB_PASSWORD
 if(!c||process.env.HS_ADMIN_OPERATIONS_ENABLED!=='1'||!password)return response({error:'not_available'},404)
 if(req.headers.get('origin')!=='https://www.holyshirt.uy'||req.headers.get('content-type')?.split(';')[0]!=='application/json')return response({error:'unauthorized'},403)
 const auth=req.headers.get('authorization')
 if(!auth||!/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(auth)||auth.length>8192)return response({error:'unauthorized'},401)
 const token=auth.slice(7)
 try{
  const client=createClient(c.url,c.key,{auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false}})
  const {data,error}=await client.auth.getUser(token)
  if(error||!data.user)return response({error:'unauthorized'},401)
  const claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString('utf8'))
  if(!adminIdentityAllowed(data.user,claims,c.owner))return response({error:'unauthorized'},403)
  const body=await req.text()
  if(body.length>2048)return response({error:'invalid_payload'},400)
  let args:ReturnType<typeof operationPayload>
  try{args=operationPayload(JSON.parse(body))}catch{return response({error:'invalid_payload'},400)}
  if(!args)return response({error:'invalid_payload'},400)
  if(!db){const pool=new Pool({host:c.host,port:5432,user:'hs_admin_writer',password,database:'postgres',ssl:{ca:c.ca,rejectUnauthorized:true,servername:c.host},max:1,connectionTimeoutMillis:2000,idleTimeoutMillis:5000,options:'-c statement_timeout=6000 -c lock_timeout=2000'});pool.on('error',()=>{});db={password,ca:c.ca,pool}}
  if(db.password!==password||db.ca!==c.ca)return response({error:'unavailable'},503)
  const r=await db.pool.query('select hs_admin.operate($1::text,$2::uuid,$3::text,$4::uuid,$5::text,$6::text,$7::boolean,$8::uuid) result',args)
  return response(r.rows[0].result)
 }catch(e){const code=(e as {code?:string})?.code;return response({error:'operation_not_confirmed'},code==='P0001'||code==='22023'||code==='42501'?409:503)}
}
