import { imageSources, validatedCommerce, type CollectionStatus, type CommerceScope, type CommerceSnapshot, type CommerceStatus, type Product } from './release'

export type PublicCollection = { slug: string; name: string; description: string | null }
export type EditorialPiece = Product & { slug: string; name: string; status: CommerceStatus }
export type CollectionEntry = PublicCollection & { status: CollectionStatus; pieces: EditorialPiece[]; photos: string[] }
export type ReadResult<T> = { kind: 'ready'; value: T } | { kind: 'error' }
export type Archive = { entries: CollectionEntry[]; complete: boolean }

// Only explicitly approved campaign assets belong here; supplied concept images are not commercial assets.
const approvedCampaigns: ReadonlyMap<string, readonly string[]> = new Map()

export function collectionEntry(collection: PublicCollection, products: Product[], source?: CommerceSnapshot, scope?: CommerceScope, now = Date.now()): CollectionEntry {
 const snapshot = validatedCommerce(source, scope, now)
 const status = snapshot?.collections.get(collection.slug) ?? 'unknown'
 const pieces = products.flatMap(({ slug, name, price, currency, ...piece }): EditorialPiece[] => {
  if (!slug || !name) return []
  const pieceStatus = scope?.productCollections.get(slug) === collection.slug ? snapshot?.products.get(slug) ?? 'unknown' : 'unknown'
  const sellable = status === 'available' && pieceStatus === 'available'
  return [{ ...piece, slug, name, status: pieceStatus, collection: { name: collection.name, slug: collection.slug }, ...(sellable ? { price, currency } : {}) }]
 })
 const campaign = approvedCampaigns.get(collection.slug)
 const photos = [...new Set(campaign ?? pieces.flatMap(imageSources))].slice(0, 2)
 return { ...collection, status, pieces, photos }
}

export function archivePresentation(entries: CollectionEntry[], source?: CommerceSnapshot, scope?: CommerceScope, now = Date.now()): Archive {
 const snapshot = validatedCommerce(source, scope, now)
 if (!snapshot) return { entries: [], complete: false }
 const archived = entries.flatMap((entry) => {
  const published = snapshot.archive.get(entry.slug)
  if (!published) return []
  const pieces = entry.pieces.filter((piece) => published.has(piece.slug))
   .map(({ price: _price, currency: _currency, ...piece }): EditorialPiece => ({ ...piece, status: 'sold-out' }))
  if (published.size && !pieces.length) return []
  const photos = [...new Set(approvedCampaigns.get(entry.slug) ?? pieces.flatMap(imageSources))].slice(0, 2)
  return [{ ...entry, status: snapshot.collections.get(entry.slug) ?? 'unknown', photos, pieces }]
 })
 const complete = snapshot.completeArchive && [...snapshot.archive].every(([slug, pieces]) => {
  const entry = archived.find((candidate) => candidate.slug === slug)
  return !!entry && [...pieces].every((piece) => entry.pieces.some((candidate) => candidate.slug === piece))
 })
 return { entries: archived, complete }
}
