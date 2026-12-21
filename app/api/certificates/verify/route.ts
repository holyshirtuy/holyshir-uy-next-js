export const dynamic = 'force-dynamic'

export function POST() {
  // Keep verification offline until distributed abuse controls are in place.
  return Response.json(
    { error: 'La verificación de autenticidad no está disponible.' },
    { status: 503, headers: { 'Cache-Control': 'no-store' } },
  )
}
