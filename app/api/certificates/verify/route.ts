import { NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { createAdminSupabaseClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const publicCertificateFields = [
  'code',
  'piece_number',
  'edition_size',
  'size',
  'buyer_display_name',
  'purchased_at',
  'status',
] as const

function matchesPin(input: string, expected: string) {
  const inputBuffer = Buffer.from(input)
  const expectedBuffer = Buffer.from(expected)
  return inputBuffer.length === expectedBuffer.length && timingSafeEqual(inputBuffer, expectedBuffer)
}

function publicProduct(product: Record<string, unknown>) {
  const publicFields = [
    'id', 'slug', 'name', 'title', 'description', 'category', 'price', 'currency',
    'image_url', 'images', 'sku', 'color', 'size', 'material', 'collection_id', 'edition_size',
  ]
  return Object.fromEntries(publicFields.flatMap((field) => field in product ? [[field, product[field]]] : []))
}

function publicCollection(collection: Record<string, unknown>) {
  const publicFields = ['id', 'name', 'slug', 'description']
  return Object.fromEntries(publicFields.flatMap((field) => field in collection ? [[field, collection[field]]] : []))
}

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'El cuerpo debe ser JSON válido.' }, { status: 400 })
  }

  if (!body || typeof body !== 'object' || !('code' in body) || typeof body.code !== 'string') {
    return NextResponse.json({ error: 'Ingresa un código de autenticidad válido.' }, { status: 400 })
  }

  const code = body.code.trim().toUpperCase()
  const pin = 'pin' in body && typeof body.pin === 'string' ? body.pin.trim() : ''
  if (!code || code.length > 128 || pin.length > 128) {
    return NextResponse.json({ error: 'Ingresa un código de autenticidad válido.' }, { status: 400 })
  }

  try {
    const supabase = createAdminSupabaseClient()
    const { data: certificate, error } = await supabase
      .from('certificates')
      .select('*')
      .eq('code', code)
      .maybeSingle()

    if (error) throw error
    if (!certificate) return NextResponse.json({ error: 'No encontramos un certificado con esos datos.' }, { status: 404 })

    if (certificate.verify_pin && !matchesPin(pin, String(certificate.verify_pin))) {
      return NextResponse.json({ error: 'No encontramos un certificado con esos datos.' }, { status: 404 })
    }

    const productId = certificate.product_id
    let product: Record<string, unknown> | null = null
    let collection: Record<string, unknown> | null = null

    if (typeof productId === 'string' || typeof productId === 'number') {
      const { data, error: productError } = await supabase
        .from('products')
        .select('*')
        .eq('id', String(productId))
        .maybeSingle()

      if (productError) throw productError
      product = data ? publicProduct(data) : null

      const collectionId = data?.collection_id
      if (typeof collectionId === 'string' || typeof collectionId === 'number') {
        const { data: collectionData, error: collectionError } = await supabase
          .from('collections')
          .select('*')
          .eq('id', String(collectionId))
          .maybeSingle()

        if (collectionError) throw collectionError
        collection = collectionData ? publicCollection(collectionData) : null
      }
    }

    const publicCertificate = Object.fromEntries(
      publicCertificateFields.flatMap((field) => field in certificate ? [[field, certificate[field]]] : []),
    )

    if (publicCertificate.edition_size == null && product?.edition_size != null) {
      publicCertificate.edition_size = product.edition_size
    }

    return NextResponse.json({ ...publicCertificate, product, collection })
  } catch (error) {
    console.error('[certificates/verify] No se pudo verificar el certificado:', error)
    return NextResponse.json({ error: 'No se pudo verificar el certificado.' }, { status: 500 })
  }
}
