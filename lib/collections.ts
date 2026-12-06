import { collectionStatus, commerceStatus, imageSources, type CollectionStatus, type CommerceSnapshot, type CommerceStatus, type Product } from './release'

export type PublicCollection = { id: string | number; slug: string; name: string; description: string | null }
export type EditorialPiece = Product & { slug: string; name: string; status: CommerceStatus }
export type CollectionEntry = PublicCollection & { status: CollectionStatus; pieces: EditorialPiece[]; photos: string[] }
export type ReadResult<T> = { kind: 'ready'; value: T } | { kind: 'error' }
export type Archive = { entries: CollectionEntry[]; complete: boolean }

// Only explicitly approved campaign assets belong here; supplied concept images are not commercial assets.
const approvedCampaigns: ReadonlyMap<string, readonly string[]> = new Map()

export function collectionEntry(collection: PublicCollection, products: Product[], source?: CommerceSnapshot): CollectionEntry {
 const status = collectionStatus(collection.slug, source)
 const pieces = products.flatMap(({ slug, name, price, currency, ...piece }): EditorialPiece[] => {
  if (!slug || !name) return []
  const pieceStatus = commerceStatus({ slug }, source)
  const sellable = status === 'available' && pieceStatus === 'available'
  return [{ ...piece, slug, name, status: pieceStatus, collection: { name: collection.name, slug: collection.slug }, ...(sellable ? { price, currency } : {}) }]
 })
 const campaign = approvedCampaigns.get(collection.slug)
 const photos = [...new Set(campaign ?? pieces.flatMap(imageSources))].slice(0, 2)
 return { ...collection, status, pieces, photos }
}

export function archivePresentation(entries: CollectionEntry[], source?: CommerceSnapshot): Archive {
 const archived = entries.flatMap((entry) => {
  const closed = entry.status === 'closed'
  const pieces = (closed ? entry.pieces : entry.pieces.filter((piece) => piece.status === 'sold-out')).map(({ price: _price, currency: _currency, ...piece }) => piece)
  if (!closed && !pieces.length) return []
  const photos = closed ? entry.photos : [...new Set(pieces.flatMap(imageSources))].slice(0, 2)
  return [{ ...entry, photos, pieces }]
 })
 return { entries: archived, complete: source?.completeArchive === true }
}
