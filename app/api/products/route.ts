import { NextResponse } from 'next/server'
import { createPublicSupabaseClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

function getCollectionId(product: Record<string, unknown>) {
  const collectionId = product.collection_id
  return typeof collectionId === 'string' || typeof collectionId === 'number'
    ? String(collectionId)
    : null
}

export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams
  const category = searchParams.get('category')?.trim()
  const collectionSlug = searchParams.get('collection')?.trim()
  const requestedSort = searchParams.get('sort')
  const sort = ['newest', 'price_asc', 'price_desc'].includes(requestedSort ?? '')
    ? requestedSort
    : 'newest'

  try {
    const supabase = createPublicSupabaseClient()
    let collectionId: string | null = null

    if (collectionSlug) {
      const { data: collection, error } = await supabase
        .from('collections')
        .select('id')
        .eq('slug', collectionSlug)
        .maybeSingle()

      if (error) throw error
      if (!collection) return NextResponse.json({ products: [] })
      collectionId = String(collection.id)
    }

    let query = supabase.from('products').select('*').eq('active', true)
    if (category) query = query.eq('category', category)
    if (collectionId) query = query.eq('collection_id', collectionId)

    if (sort === 'price_asc') query = query.order('price', { ascending: true, nullsFirst: false })
    else if (sort === 'price_desc') query = query.order('price', { ascending: false, nullsFirst: false })
    else query = query.order('created_at', { ascending: false, nullsFirst: false })

    const { data: products, error: productsError } = await query
    if (productsError) throw productsError

    const collectionIds = [...new Set((products ?? []).map((product) => getCollectionId(product)).filter((id): id is string => id !== null))]
    const collectionsById = new Map<string, Record<string, unknown>>()

    if (collectionIds.length) {
      const { data: collections, error: collectionsError } = await supabase
        .from('collections')
        .select('id, name, slug')
        .in('id', collectionIds)

      if (collectionsError) throw collectionsError
      for (const collection of collections ?? []) collectionsById.set(String(collection.id), collection)
    }

    return NextResponse.json({
      products: (products ?? []).map((product) => ({
        ...product,
        collection: collectionsById.get(getCollectionId(product) ?? '') ?? null,
      })),
    })
  } catch {
    return NextResponse.json({ error: 'No se pudieron cargar los productos.' }, { status: 500 })
  }
}
