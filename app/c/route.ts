// Short entry point for the isolated NFC preview only. Never merge this test branch.
export const dynamic = 'force-dynamic'
export function GET() {
  if (process.env.VERCEL_ENV !== 'preview' || process.env.VERCEL_GIT_COMMIT_REF !== 'codex/prueba-certificado-nfc') return new Response(null, { status: 404 })
  // Relative Location preserves the incoming fragment in the browser without sending it to the server.
  return new Response(null, { status: 307, headers: { Location: '/certificado', 'Cache-Control': 'no-store' } })
}
