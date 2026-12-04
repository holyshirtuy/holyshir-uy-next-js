import { NextResponse } from 'next/server'
import { createPublicSupabaseClient } from '@/lib/supabase/server'

type RouteContext = { params: Promise<{ slug: string }> }

export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: RouteContext) {
  const { slug } = await params

  try {
    const supabase = createPublicSupabaseClient()
    const { data: product, error } = await supabase
      .from('products')
      .select('*')
      .eq('slug', slug)
      .eq('active', true)
      .maybeSingle()

    if (error) throw error
    if (!product) return NextResponse.json({ error: 'Producto no encontrado.' }, { status: 404 })

    const collectionId = product.collection_id
    let collection: Record<string, unknown> | null = null

    if (typeof collectionId === 'string' || typeof collectionId === 'number') {
      const { data, error: collectionError } = await supabase
        .from('collections')
        .select('*')
        .eq('id', String(collectionId))
        .maybeSingle()

      if (collectionError) throw collectionError
      collection = data
    }

    return NextResponse.json({ product: { ...product, collection } })
  } catch {
    return NextResponse.json({ error: 'No se pudo cargar el producto.' }, { status: 500 })
  }
}
