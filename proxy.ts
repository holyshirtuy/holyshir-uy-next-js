import { NextResponse, type NextRequest } from 'next/server'

// A pre-render guard prevents streaming/loading UI from returning a 200 to
// a direct visit of a disabled commercial route. The page/data guards remain.
export function proxy(request: NextRequest) {
 if (process.env.HS_PRELAUNCH_MODE === '1') {
  const url = request.nextUrl.clone()
  url.pathname = '/acceso-anticipado'
  url.search = ''
  const response = NextResponse.redirect(url, 307)
  response.headers.set('Cache-Control', 'private, no-store, max-age=0')
  response.headers.set('X-Robots-Tag', 'noindex, nofollow')
  return response
 }
 return NextResponse.next()
}

export const config = {
 matcher: ['/catalogo/:path*', '/colecciones/:path*', '/archivo/:path*', '/certificado/:path*', '/producto/:path*'],
}
