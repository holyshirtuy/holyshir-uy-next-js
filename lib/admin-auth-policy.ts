export function adminIdentityAllowed(user:{id:string;email_confirmed_at?:string}|null,claims:unknown,owner:string,now=Math.floor(Date.now()/1000)){
 if(!user||user.id!==owner||!user.email_confirmed_at||!claims||typeof claims!=='object')return false
 const c=claims as Record<string,unknown>
 return c.sub===owner&&c.role==='authenticated'&&typeof c.iat==='number'&&Number.isFinite(c.iat)&&c.iat<=now+30&&c.iat>=now-900&&typeof c.exp==='number'&&c.exp>now&&typeof c.session_id==='string'&&c.session_id.length>0
}
