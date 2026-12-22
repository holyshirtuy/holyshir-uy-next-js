export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

async function verify(request: Request) {
  const { issuedCertificateConfig } = await import('../../../../lib/issued-certificate-config')
  const { unavailableCertificateResponse, verifyIssuedCertificate } = await import('../../../../lib/issued-certificate-http')
  const config = issuedCertificateConfig()
  if (!config) return unavailableCertificateResponse()
  return verifyIssuedCertificate(request, config, async (code, originHash) => {
    const { readIssuedCertificate } = await import('../../../../lib/issued-certificate-server')
    return readIssuedCertificate(config, code, originHash)
  })
}

export function POST(request: Request) {
  if (process.env.HS_CERTIFICATE_LOOKUP_ENABLED === '1') return verify(request)
  return Response.json(
    { error: 'La verificación de autenticidad no está disponible.' },
    { status: 503, headers: { 'Cache-Control': 'no-store' } },
  )
}
