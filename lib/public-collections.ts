import 'server-only'

import { cache } from 'react'
import { archivePresentation, collectionEntry, type Archive, type CollectionEntry, type PublicCollection, type ReadResult } from '@/lib/collections'
import type { CommerceSnapshot, Product } from '@/lib/release'
import { createPublicSupabaseClient } from '@/lib/supabase/server'

const collectionFields = 'id,slug,name,description'
const pieceFields = 'id,collection_id,slug,name,description,edition_size,images,price,currency'
type PieceRow = Product & { collection_id: string | number | null }

// Public catalog rows convey visibility only. No approved commercial source is connected.
export const readCommerce = cache(async (): Promise<CommerceSnapshot | undefined> => undefined)

async function readPages<T>(page: (start: number, end: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
 const rows: T[] = []
 const size = 100
 for (let offset = 0; ; offset += size) {
  const { data, error } = await page(offset, offset + size - 1)
  if (error || !data) throw new Error('Public listing unavailable')
  rows.push(...data)
  if (data.length < size) return rows
 }
}

export const readPublicCollections = cache(async (): Promise<ReadResult<CollectionEntry[]>> => {
 try {
  const db = createPublicSupabaseClient()
  const [collections, products, source] = await Promise.all([
   readPages<PublicCollection>((start, end) => db.from('collections').select(collectionFields).eq('active', true).order('id').range(start, end)),
   readPages<PieceRow>((start, end) => db.from('products').select(pieceFields).eq('active', true).order('id').range(start, end)),
   readCommerce(),
  ])
  const grouped = new Map<PieceRow['collection_id'], Product[]>()
  for (const { collection_id, ...product } of products) {
   const group = grouped.get(collection_id) ?? []
   group.push(product)
   grouped.set(collection_id, group)
  }
  return { kind: 'ready', value: collections.map((collection) => collectionEntry(collection, grouped.get(collection.id) ?? [], source)) }
 } catch { return { kind: 'error' } }
})

export const readPublicCollection = cache(async (slug: string): Promise<ReadResult<CollectionEntry | null>> => {
 try {
  const db = createPublicSupabaseClient()
  const { data, error } = await db.from('collections').select(collectionFields).eq('active', true).eq('slug', slug).maybeSingle()
  if (error) return { kind: 'error' }
  if (!data) return { kind: 'ready', value: null }
  const [products, source] = await Promise.all([
   readPages<PieceRow>((start, end) => db.from('products').select(pieceFields).eq('active', true).eq('collection_id', data.id).order('id').range(start, end)),
   readCommerce(),
  ])
  return { kind: 'ready', value: collectionEntry(data, products.map(({ collection_id: _collectionId, ...product }) => product), source) }
 } catch { return { kind: 'error' } }
})

export async function readArchive(): Promise<ReadResult<Archive>> {
 const [collections, source] = await Promise.all([readPublicCollections(), readCommerce()])
 return collections.kind === 'error' ? collections : { kind: 'ready', value: archivePresentation(collections.value, source) }
}
