import { NextResponse } from 'next/server'
import { earlyAccessV3OperatorCookie, earlyAccessV3OperatorTestAvailable, earlyAccessV3SignupProduction } from '@/lib/early-access-v3-production'

export const runtime = 'nodejs'

const origin = 'https://www.holyshirt.uy'
const testPath = '/acceso-anticipado/prueba'
const headers = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'same-origin',
  'X-Robots-Tag': 'noindex, nofollow',
  'Content-Type': 'text/html; charset=utf-8',
  'Content-Security-Policy': "default-src 'none'; form-action 'self'; frame-ancestors 'none'",
}

function page(content: string, status = 200) {
  return new NextResponse(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Prueba de Early Access</title><main><h1>Prueba de Early Access</h1>${content}</main></html>`, { status, headers })
}

export function GET() {
  if (!earlyAccessV3OperatorTestAvailable()) return page('<p>La prueba no está disponible.</p>', 404)
  return page(`<form method="post" action="${testPath}"><label>Código de prueba <input name="access" type="password" required autocomplete="off" maxlength="64"></label><button>Continuar</button></form>`)
}

export async function POST(request: Request) {
  if (!earlyAccessV3OperatorTestAvailable() || request.headers.get('origin') !== origin ||
      !request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded') ||
      Number(request.headers.get('content-length')) > 256) {
    return page('<p>No se pudo iniciar la prueba.</p>', 404)
  }
  const key = new URLSearchParams(await request.text()).get('access')
  if (!key || !earlyAccessV3SignupProduction(process.env, key)?.testEmail) {
    return page(`<p>El código es incorrecto o venció.</p><a href="${testPath}">Volver a la prueba</a>`, 403)
  }
  const response = page('<p>Acceso autorizado para el buzón de HOLY SHIRT.</p><a href="/acceso-anticipado">Abrir formulario de prueba</a>')
  response.cookies.set(earlyAccessV3OperatorCookie, key, {
    path: '/', httpOnly: true, secure: true, sameSite: 'strict', maxAge: 900,
  })
  return response
}
