import {createClient} from '@supabase/supabase-js'
import {Pool} from 'pg'
import {adminConfig} from '@/lib/admin-config'
import {adminIdentityAllowed} from '@/lib/admin-auth-policy'
export const runtime='nodejs'
export const dynamic='force-dynamic'
let db:{password:string;ca:string;pool:Pool}|undefined
const response=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store, max-age=0','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow','X-Frame-Options':'DENY'}})
export async function GET(req:Request){
 const c=adminConfig()
 if(!c)return response({error:'not_available'},404)
 const auth=req.headers.get('authorization')
 if(!auth||!/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(auth)||auth.length>8192)return response({error:'unauthorized'},401)
 const token=auth.slice(7)
 try{
  const client=createClient(c.url,c.key,{auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false}})
  const {data,error}=await client.auth.getUser(token)
  if(error||!data.user)return response({error:'unauthorized'},401)
  const claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString('utf8'))
  if(!adminIdentityAllowed(data.user,claims,c.owner))return response({error:'unauthorized'},403)
  if(!db){const pool=new Pool({host:c.host,port:5432,user:'hs_admin_reader',password:c.password,database:'postgres',ssl:{ca:c.ca,rejectUnauthorized:true,servername:c.host},max:2,connectionTimeoutMillis:2000,idleTimeoutMillis:5000,options:'-c statement_timeout=2500 -c lock_timeout=1000'});pool.on('error',()=>{});db={password:c.password,ca:c.ca,pool}}
  if(db.password!==c.password||db.ca!==c.ca)return response({error:'unavailable'},503)
  const r=await db.pool.query("select case when session_user='hs_admin_reader' and current_user=session_user then hs_admin.snapshot() end as snapshot")
  return r.rows[0]?.snapshot?response(r.rows[0].snapshot):response({error:'unavailable'},503)
 }catch{return response({error:'unavailable'},503)}
}
