import { NextResponse } from 'next/server'
import { earlyAccessV3OperatorCookie, earlyAccessV3OperatorTestAvailable, earlyAccessV3SignupProduction } from '@/lib/early-access-v3-production'

export const runtime = 'nodejs'

const origin = 'https://www.holyshirt.uy'
const headers = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
}

export function GET() {
  if (!earlyAccessV3OperatorTestAvailable()) return new Response(null, { status: 404, headers })
  return new Response(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Prueba de Early Access</title><main><h1>Prueba de Early Access</h1><form method="post"><label>Código de prueba <input name="access" type="password" required autocomplete="off" maxlength="64"></label><button>Continuar</button></form></main></html>`, {
    headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; form-action 'self'; frame-ancestors 'none'" },
  })
}

export async function POST(request: Request) {
  if (!earlyAccessV3OperatorTestAvailable() || request.headers.get('origin') !== origin ||
      !request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded') ||
      Number(request.headers.get('content-length')) > 256) {
    return new Response(null, { status: 404, headers })
  }
  const key = new URLSearchParams(await request.text()).get('access')
  if (!key || !earlyAccessV3SignupProduction(process.env, key)?.testEmail) {
    return new Response(null, { status: 403, headers })
  }
  const response = NextResponse.redirect(origin + '/acceso-anticipado', { status: 303, headers })
  response.cookies.set(earlyAccessV3OperatorCookie, key, {
    path: '/', httpOnly: true, secure: true, sameSite: 'strict', maxAge: 900,
  })
  return response
}
