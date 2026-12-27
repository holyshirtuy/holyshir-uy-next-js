import 'server-only'
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export function adminConfig(env=process.env){
 if(env.HS_ADMIN_ENABLED!=='1'||env.VERCEL!=='1'||env.VERCEL_ENV!=='production'||env.VERCEL_GIT_COMMIT_REF!=='main')return null
 const key=env.HS_ADMIN_AUTH_PUBLISHABLE_KEY,owner=env.HS_ADMIN_OWNER_ID,password=env.HS_ADMIN_DB_PASSWORD,ca=env.HS_ADMIN_DB_CA
 if(!key||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)||!owner||!uuid.test(owner)||!password||!ca?.includes('-----BEGIN CERTIFICATE-----'))return null
 return {url:'https://xvwgodrpdbqoppgtruna.supabase.co',key,owner,password,ca,host:'aws-0-sa-east-1.pooler.supabase.com',reader:'hs_admin_reader.xvwgodrpdbqoppgtruna',writer:'hs_admin_writer.xvwgodrpdbqoppgtruna',redirect:'https://www.holyshirt.uy/admin'}
}
