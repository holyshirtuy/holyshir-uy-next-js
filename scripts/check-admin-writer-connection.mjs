import { pathToFileURL } from 'node:url'
import { X509Certificate } from 'node:crypto'

const role='hs_admin_writer'
const check=`select current_user=$1 and session_user=$1 and not pg_is_in_recovery() as identity_ok,
 pg_has_role(current_user,'hs_operator','USAGE') or pg_has_role(current_user,'hs_director','USAGE') as direct_role,
 (select has_function_privilege(current_user,p.oid,'EXECUTE') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='hs_admin' and p.proname='operate' and p.pronargs=8) as operate_ok,
 (select has_function_privilege(current_user,p.oid,'EXECUTE') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='hs_admin' and p.proname='snapshot' and p.pronargs=0) as reader_ok,
 (select has_function_privilege(current_user,p.oid,'EXECUTE') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='hs_ops' and p.proname='apply' and p.pronargs=9) as core_ok,
 (select has_table_privilege(current_user,c.oid,'SELECT,INSERT,UPDATE,DELETE') from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='hs_data' and c.relname='allocation') as inventory_direct,
 (select has_table_privilege(current_user,c.oid,'SELECT,INSERT,UPDATE,DELETE') from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='hs_early_access_v3' and c.relname='subscribers') as contacts_direct`
export function writerConfig(e){
 if(e.HS_ADMIN_OPERATIONS_ENABLED!=='1')return null
 if(e.VERCEL!=='1'||e.VERCEL_ENV!=='production'||e.VERCEL_GIT_COMMIT_REF!=='main'||e.HS_ADMIN_ENABLED!=='1'||e.NODE_TLS_REJECT_UNAUTHORIZED==='0'||!e.HS_ADMIN_WRITER_DB_PASSWORD||e.HS_ADMIN_WRITER_DB_PASSWORD===e.HS_ADMIN_DB_PASSWORD||!e.HS_ADMIN_DB_CA||!new X509Certificate(e.HS_ADMIN_DB_CA).ca)throw Error('unsafe_configuration')
 const host='aws-0-sa-east-1.pooler.supabase.com'
 return {host,port:5432,user:role+'.xvwgodrpdbqoppgtruna',database:'postgres',password:e.HS_ADMIN_WRITER_DB_PASSWORD,ssl:{ca:e.HS_ADMIN_DB_CA,rejectUnauthorized:true,servername:host},connectionTimeoutMillis:12000,query_timeout:5000,statement_timeout:5000}
}
export async function verifyWriter(e,create,phase=()=>{}){
 phase('configuration');const config=writerConfig(e);if(!config)return false
 const c=create(config)
 try{
  phase('connect');await c.connect()
  phase('role_acl');await c.query('begin read only')
  const {rows:[r]}=await c.query(check,[role])
  if(r?.identity_ok!==true||r.direct_role!==false||r.operate_ok!==true||r.reader_ok!==false||r.core_ok!==false||r.inventory_direct!==false||r.contacts_direct!==false)throw Error('acl_failed')
  await c.query('rollback')
  // No real allocation ID, email, reference, or beneficiary. With verification false
  // this call must be rejected before any write, even after future launch.
  phase('invalid_operation_guard');await c.query('begin')
  let denied=false
  try{await c.query("select hs_admin.operate('reserve',gen_random_uuid(),'S',null,null,null,false,null)")}catch(e){denied=e?.code==='22023'&&e?.message==='invalid operation'}
  await c.query('rollback');if(!denied)throw Error('invalid_guard_failed')
  // One-time closed-deployment QA. The SQL role and launch remain blocked.
  // The flag must be removed before any authorized commercial opening.
  if(e.HS_ADMIN_WRITER_QA_CLOSED==='1'){
   phase('closed_operation_guard');await c.query('begin')
   let locked=false
   try{await c.query("select hs_admin.operate('reserve',gen_random_uuid(),'S',null,null,null,true,null)")}catch(e){locked=e?.code==='42501'&&e?.message==='operations disabled'}
   await c.query('rollback');if(!locked)throw Error('closed_guard_failed')
  }
  return true
 }finally{await c.end()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href&&process.env.HS_ADMIN_OPERATIONS_ENABLED==='1'){
 let phase='driver_import'
 try{const {Client}=await import('pg');await verifyWriter(process.env,config=>new Client(config),p=>{phase=p});console.log('HOLY SHIRT ADMIN WRITER: TLS, ACL AND GUARDS PASS'+(process.env.HS_ADMIN_WRITER_QA_CLOSED==='1'?' (closed operation guard verified)':''))}
 catch{console.error('HOLY SHIRT ADMIN WRITER: CHECK FAILED; phase='+phase);process.exitCode=1}
}
