import { createHash, timingSafeEqual } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'

export type PublicCertificate = {
  status: 'active'
  product_name: string | null
  collection_name: string | null
  piece_number: number | null
  edition_size: number | null
  size: string | null
}

const codePattern = /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/
const pinPattern = /^[0-9]+$/
const maxCredentialLength = 128

function parseCredentials(body: unknown) {
  if (typeof body !== 'object' || !body || Array.isArray(body) || !('code' in body)) return null
  const code = body.code
  const pin = 'pin' in body ? body.pin : ''
  if (typeof code !== 'string' || typeof pin !== 'string') return null
  if (code.length > maxCredentialLength || pin.length > maxCredentialLength) return null

  const trimmedCode = code.trim()
  const trimmedPin = pin.trim()
  if (!codePattern.test(trimmedCode) || (trimmedPin !== '' && !pinPattern.test(trimmedPin))) return null
  return { code: trimmedCode.toUpperCase(), pin: trimmedPin }
}

function matchesPin(input: string, expected: string) {
  const digest = (pin: string) => createHash('sha256').update(pin).digest()
  return timingSafeEqual(digest(input), digest(expected))
}

function json(body: PublicCertificate | { error: string }, status: number) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

const notVerified = () => json({ error: 'No encontramos un certificado con esos datos.' }, 404)
const invalid = () => json({ error: 'Ingresa un código y PIN válidos.' }, 400)

// Internal only: the public route must not call this until abuse controls are verified.
export async function verifyCertificate(request: Request, getClient: () => SupabaseClient) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return invalid()
  }

  const credentials = parseCredentials(body)
  if (!credentials) return invalid()

  try {
    const supabase = getClient()
    const { data: certificate, error } = await supabase
      .from('certificates')
      .select('status,verify_pin,product_id,piece_number,size')
      .eq('code', credentials.code)
      .eq('status', 'active')
      .maybeSingle()

    if (error) throw error
    if (certificate?.status !== 'active') return notVerified()

    const expectedPin = certificate.verify_pin
    if (expectedPin !== null && expectedPin !== '' && (
      typeof expectedPin !== 'string' || !matchesPin(credentials.pin, expectedPin)
    )) return notVerified()

    const { data: product, error: productError } = await supabase
      .from('products')
      .select('name,edition_size,collection_id')
      .eq('id', certificate.product_id)
      .maybeSingle()

    if (productError) throw productError

    let collectionName: string | null = null
    if (product?.collection_id) {
      const { data: collection, error: collectionError } = await supabase
        .from('collections')
        .select('name')
        .eq('id', product.collection_id)
        .maybeSingle()

      if (collectionError) throw collectionError
      collectionName = collection?.name ?? null
    }

    return json({
      status: 'active',
      product_name: product?.name ?? null,
      collection_name: collectionName,
      piece_number: certificate.piece_number ?? null,
      edition_size: product?.edition_size ?? null,
      size: certificate.size ?? null,
    }, 200)
  } catch {
    return json({ error: 'No se pudo verificar el certificado.' }, 500)
  }
}
