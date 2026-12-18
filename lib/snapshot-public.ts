import { offeredSizes } from './release'
import type { PublicProduct } from './product-dto'
import type { Archive, CollectionEntry, EditorialPiece } from './collections'
import type { PublicCatalogProjection } from './snapshot-v2'

export type CatalogFilters = { category?: string; collection?: string; size?: string; sort?: string }

export function projectInventory(source: PublicCatalogProjection) {
 const collections = new Map(source.collections.map((c) => [c.slug, c]))
 const products = source.products.map((p) => {
  const collection = collections.get(p.collectionSlug)!
  const product: PublicProduct = {
   slug: p.slug, name: p.name, category: p.category, description: p.description, images: p.images,
   price: p.state === 'available' ? p.price : null, currency: p.state === 'available' ? p.currency : null,
   sizes: offeredSizes(p.sizes.filter((s) => s.status === 'available' || s.status === 'upcoming').map((s) => s.size)),
   edition_size: p.editionSize, collection: { slug: collection.slug, name: collection.name },
   availability: p.state,
  }
  return { product, released: collection.releaseDate ?? '', price: product.price === null ? null : Number(product.price) }
 })
 const entries: CollectionEntry[] = source.collections.map((c) => {
  const pieces = products.flatMap(({ product }): EditorialPiece[] => {
   if (product.collection?.slug !== c.slug || !product.slug || !product.name) return []
   const status = product.availability === 'temporarily_unavailable' ? 'unknown' : product.availability ?? 'unknown'
   return [{ ...product, slug: product.slug, name: product.name, status }]
  })
  const status = c.state === 'open' ? (pieces.some((p) => p.status === 'available') ? 'available' : 'unknown') : c.state
  return { slug: c.slug, name: c.name, description: c.description, status, pieces, photos: [...new Set(pieces.flatMap((p) => p.images as string[]))].slice(0, 2) }
 })
 // A04 publishes standalone archive slugs, not a collection or product foreign key.
 const archive: Archive = { complete: true, entries: source.archive.map((a) => ({
  slug: a.slug, name: a.title, description: null, photos: [], status: 'closed',
  pieces: [{ slug: a.slug, name: a.title, edition_size: a.editionSize, status: 'sold-out' }],
 })) }
 return { products, entries, archive, between: source.noOffers }
}

export function filterProducts(products: ReturnType<typeof projectInventory>['products'], filters: CatalogFilters) {
 const order = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0
 return products.filter(({ product: p }) => (!filters.category || p.category === filters.category) &&
  (!filters.collection || p.collection?.slug === filters.collection) && (!filters.size || p.sizes.includes(filters.size)))
  .sort((a, b) => {
   const ascending = filters.sort === 'price_asc'
   const byPrice = ascending || filters.sort === 'price_desc'
   const difference = !byPrice ? order(b.released, a.released) : a.price === b.price ? 0 :
    a.price === null ? 1 : b.price === null ? -1 : (ascending ? 1 : -1) * (a.price - b.price)
   return difference || order(a.product.slug ?? '', b.product.slug ?? '')
  })
  .map(({ product }) => product)
}
