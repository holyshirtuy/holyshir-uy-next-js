export const adminUuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export function operationPayload(v:unknown){
 if(!v||typeof v!=='object'||Array.isArray(v))return null
 const x=v as Record<string,unknown>
 if(Object.keys(x).some(k=>!['action','key','size','allocation','email','reference','verified','beneficiary'].includes(k)))return null
 if(x.verified!==true||typeof x.key!=='string'||!adminUuid.test(x.key))return null
 const nullable=(k:string)=>x[k]===undefined||x[k]===null
 if(x.action==='reserve'){
  if(typeof x.size!=='string'||!['S','M','L','XL'].includes(x.size)||!nullable('allocation'))return null
  if(!nullable('email')&&(typeof x.email!=='string'||x.email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.email)))return null
  if(!nullable('reference')&&(typeof x.reference!=='string'||!/^[A-F0-9]{20}$/.test(x.reference)||nullable('email')))return null
  if(!nullable('beneficiary')&&(typeof x.beneficiary!=='string'||!adminUuid.test(x.beneficiary)))return null
 }else if(x.action==='sell'||x.action==='cancel'){
  if(typeof x.allocation!=='string'||!adminUuid.test(x.allocation)||!['size','email','reference','beneficiary'].every(nullable))return null
 }else return null
 return [x.action,x.key,x.size??null,x.allocation??null,x.email??null,x.reference??null,true,x.beneficiary??null]
}
