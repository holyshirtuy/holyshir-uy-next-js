import type { Locale } from './site-language'

export function whatsappLink(number: string, product: { name: string; collection?: string; size?: string; url: string }, locale: Locale) {
 const collection = product.collection ? (locale === 'es' ? ` del ${product.collection}` : ` from ${product.collection}`) : ''
 const size = product.size ? (locale === 'es' ? `, en talle ${product.size}` : `, in size ${product.size}`) : ''
 const message = locale === 'es' ? `Hola, me interesa ${product.name}${collection}${size}. ¿Está disponible?` : `Hi, I’m interested in ${product.name}${collection}${size}. Is it available?`
 return `https://wa.me/${number}?text=${encodeURIComponent(`${message}\n${product.url}`)}`
}

export type Collection = { id?: string | number; name?: string; slug?: string }
export type Product = {
  id?: string | number; slug?: string | null; name?: string | null; title?: string; category?: string | null
  price?: number | string | null; currency?: string | null; description?: string | null; edition_size?: number | string | null
  image_url?: string; images?: unknown; collection?: Collection | null
  sizes?: unknown
}

export function offeredSizes(sizes: unknown) {
 if (!sizes || typeof sizes !== 'object') return []
 const names: unknown[] = Array.isArray(sizes) ? sizes : Object.keys(sizes)
 const order = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL']
 const rank = (size: string) => order.includes(size) ? order.indexOf(size) : order.length
 return [...new Set(names.flatMap((name) => typeof name === 'string' && name.trim() ? [name.trim()] : []))]
  .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, undefined, { numeric: true }))
}

export function isCatalogProduct(product: Product) {
 return isListed(product)
}

function isListed(product: Product) {
 return typeof product.slug === 'string' && product.slug.trim() !== ''
}

export type CommerceStatus = 'upcoming' | 'available' | 'sold-out' | 'unknown'
export type CollectionStatus = 'upcoming' | 'available' | 'closed' | 'unknown'
export type CommerceScope = {
 productCollections: ReadonlyMap<string, string>
 collections: ReadonlySet<string>
}

export type CommerceSnapshot = {
 source: 'qa-fixture'
 capturedAt: number
 expiresAt: number
 phase: 'live' | 'waiting'
 products: ReadonlyMap<string, CommerceStatus>
 collections: ReadonlyMap<string, CollectionStatus>
 noAvailableProducts: boolean
 completeArchive: boolean
 archive: ReadonlyMap<string, ReadonlySet<string>>
}

export function validatedCommerce(source?: CommerceSnapshot, scope?: CommerceScope, now = Date.now()): CommerceSnapshot | undefined {
 if (source?.source !== 'qa-fixture' || !scope || !Number.isFinite(now)) return
 if (!Number.isFinite(source.capturedAt) || !Number.isFinite(source.expiresAt) || source.capturedAt > now || source.expiresAt <= now) return
 if (!(source.products instanceof Map) || !(source.collections instanceof Map) || !(source.archive instanceof Map) ||
     !(scope.productCollections instanceof Map) || !(scope.collections instanceof Set)) return
 if (!scope.collections.size || source.collections.size !== scope.collections.size || source.products.size !== scope.productCollections.size) return
 if (typeof source.completeArchive !== 'boolean') return

 const liveCollections = new Set<string>()
 for (const [slug, parent] of scope.productCollections) {
  if (typeof slug !== 'string' || !slug.trim() || !scope.collections.has(parent)) return
  const state = source.products.get(slug)
  const collection = source.collections.get(parent)
  if (state === 'available' && collection === 'available') liveCollections.add(parent)
  else if (state === 'sold-out' && (collection === 'available' || collection === 'closed')) continue
  else if (state === 'upcoming' && (collection === 'available' || collection === 'upcoming')) continue
  else return
 }

 for (const slug of scope.collections) {
  if (typeof slug !== 'string' || !slug.trim()) return
  const state = source.collections.get(slug)
  if (state === 'available' ? !liveCollections.has(slug) : state !== 'closed' && state !== 'upcoming') return
 }

 const hasAvailable = liveCollections.size > 0
 if (source.noAvailableProducts !== !hasAvailable || source.phase !== (hasAvailable ? 'live' : 'waiting')) return
 for (const [slug, pieces] of source.archive) {
  if (!scope.collections.has(slug) || !(pieces instanceof Set)) return
  if (source.collections.get(slug) !== 'closed' && !pieces.size) return
  for (const piece of pieces) {
   if (scope.productCollections.get(piece) !== slug || source.products.get(piece) !== 'sold-out') return
  }
 }
 return source
}

export function commerceStatus(product?: Product, source?: CommerceSnapshot, scope?: CommerceScope, now = Date.now()): CommerceStatus {
 return product?.slug ? validatedCommerce(source, scope, now)?.products.get(product.slug) ?? 'unknown' : 'unknown'
}

export function homeMode(source?: CommerceSnapshot, scope?: CommerceScope, now = Date.now()) {
 const snapshot = validatedCommerce(source, scope, now)
 return snapshot ? (snapshot.phase === 'live' ? 'live' : 'between') : 'unknown'
}

export function releasePresentation(products: Product[]) {
  // Listing visibility is not proof of commercial availability.
  const listed = products.filter(isListed)
  const release = listed.filter((item) => item.collection?.slug === 'drop-001')
  return { listed, release, commerceStatus: 'unknown' as CommerceStatus }
}

export function originalEdition(product?: Product) {
  const size = Number(product?.edition_size)
  return Number.isSafeInteger(size) && size > 0 ? size : null
}

export function imageSources(product: Product) {
  const candidates = [...(Array.isArray(product.images) ? product.images : [product.images]), product.image_url]
  return [...new Set(candidates.flatMap((candidate) => {
    if (typeof candidate !== 'string' || !candidate.trim()) return []
    const value = candidate.trim()
    if (value.startsWith('/') && !value.startsWith('//') && !value.includes('\\')) return [value]
    try {
      const url = new URL(value)
      return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password ? [url.href] : []
    } catch { return [] }
  }))]
}
