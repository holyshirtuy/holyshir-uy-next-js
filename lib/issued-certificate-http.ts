import { createHmac } from 'node:crypto'
import { isIP } from 'node:net'
import type { PublicCertificate } from './certificate-verification'

type Verify = (code: string, originHash: string) => Promise<unknown>
type Config = { origin: string; hmacKey: string }

export function unavailableCertificateResponse() {
  return json({ error: 'La verificación de autenticidad no está disponible.' }, 503)
}
function json(body: unknown, status: number) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

export function publicCertificate(value: unknown): PublicCertificate | null {
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  if (v.status !== 'active' || typeof v.product_name !== 'string' ||
      typeof v.collection_name !== 'string' || typeof v.size !== 'string' ||
      typeof v.piece_number !== 'number' || !Number.isSafeInteger(v.piece_number) || v.piece_number < 1 ||
      typeof v.edition_size !== 'number' || !Number.isSafeInteger(v.edition_size) || v.edition_size < v.piece_number) return null
  return { status: 'active', product_name: v.product_name, collection_name: v.collection_name,
    piece_number: v.piece_number, edition_size: v.edition_size, size: v.size }
}

async function readCredentials(request: Request) {
  if (!request.body || !request.headers.get('content-type')?.startsWith('application/json')) return null
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), 1500) })
    while (true) {
      const chunk = await Promise.race([reader.read(), timeout])
      if (chunk.done) break
      size += chunk.value.byteLength
      if (size > 512) return null
      chunks.push(chunk.value)
    }
    const input = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (!input || typeof input !== 'object' || Array.isArray(input) ||
        typeof input.code !== 'string' || (input.pin !== undefined && input.pin !== '')) return null
    const code = input.code.trim().toUpperCase()
    return /^HS-[0-9A-F]{32}$/.test(code) ? code : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
    void reader.cancel().catch(() => {})
  }
}

export async function verifyIssuedCertificate(request: Request, config: Config, verify: Verify) {
  if (request.headers.get('origin') !== config.origin || new URL(request.url).origin !== config.origin)
    return json({ error: 'Solicitud no válida.' }, 403)
  const ip = request.headers.get('x-vercel-forwarded-for') ?? ''
  if (!isIP(ip) || !/^[0-9a-f]{64}$/.test(config.hmacKey)) return unavailableCertificateResponse()
  const code = await readCredentials(request)
  if (!code) return json({ error: 'Ingresa un código válido.' }, 400)
  const originHash = createHmac('sha256', Buffer.from(config.hmacKey, 'hex')).update(ip).digest('hex')
  try {
    const result = await verify(code, originHash)
    if (!result || typeof result !== 'object') return unavailableCertificateResponse()
    const data = result as Record<string, unknown>
    if (data.kind === 'invalid') return json({ error: 'No encontramos un certificado con esos datos.' }, 404)
    if (data.kind === 'limited') return json({ error: 'Alcanzaste el límite de intentos.' }, 429)
    const certificate = data.kind === 'verified' ? publicCertificate(data.certificate) : null
    return certificate ? json(certificate, 200) : unavailableCertificateResponse()
  } catch {
    return unavailableCertificateResponse()
  }
}
