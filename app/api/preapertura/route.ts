import { NextRequest, NextResponse } from 'next/server'
import { privateAccessCookie, verifyPrivateAccess } from '@/lib/private-preopening'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const headers = {'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'}
export async function POST(req: NextRequest) {
  if (req.headers.get('origin') !== 'https://www.holyshirt.uy' ||
      !/^application\/json(?:;|$)/.test(req.headers.get('content-type') || '') ||
      Number(req.headers.get('content-length') || 0) > 256)
    return NextResponse.json({ok:false},{status:403,headers})
  let token: unknown
  try {
    const reader = req.body?.getReader()
    if (!reader) throw new Error()
    let bytes = 0, chunks = ''
    const decoder = new TextDecoder()
    while (true) {
      const r = await reader.read()
      if (r.done) break
      bytes += r.value.byteLength
      if (bytes > 256) { await reader.cancel(); throw new Error() }
      chunks += decoder.decode(r.value,{stream:true})
    }
    chunks += decoder.decode()
    token = JSON.parse(chunks).token
  } catch { return NextResponse.json({ok:false},{status:400,headers}) }
  if (typeof token !== 'string' || !(await verifyPrivateAccess(token)))
    return NextResponse.json({ok:false},{status:403,headers})
  const response = NextResponse.json({ok:true},{headers})
  response.cookies.set(privateAccessCookie,token,{secure:true,httpOnly:true,sameSite:'strict',path:'/',maxAge:86400})
  return response
}
