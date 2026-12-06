import type { Locale } from './site-language'

export function whatsappLink(number: string, product: { name: string; collection?: string; size?: string; url: string }, locale: Locale) {
 const collection = product.collection ? (locale === 'es' ? ` del ${product.collection}` : ` from ${product.collection}`) : ''
 const size = product.size ? (locale === 'es' ? `, en talle ${product.size}` : `, in size ${product.size}`) : ''
 const message = locale === 'es' ? `Hola, me interesa ${product.name}${collection}${size}. ¿Está disponible?` : `Hi, I’m interested in ${product.name}${collection}${size}. Is it available?`
 return `https://wa.me/${number}?text=${encodeURIComponent(`${message}\n${product.url}`)}`
}

export type Collection = { id?: string | number; name?: string; slug?: string }
export type Product = {
  id?: string | number; slug?: string; name?: string; title?: string; category?: string
  price?: number | string; currency?: string; description?: string; edition_size?: number | string
  image_url?: string; images?: unknown; collection?: Collection | null
 sizes?: unknown; color?: string; material?: string
}

export function offeredSizes(sizes: unknown) {
 if (!sizes || typeof sizes !== 'object' || Array.isArray(sizes)) return []
 const order = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL']
 const rank = (size: string) => order.includes(size) ? order.indexOf(size) : order.length
 return [...new Set(Object.keys(sizes).map((key) => key.trim()).filter(Boolean))]
  .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, undefined, { numeric: true }))
}

export function isCatalogProduct(product: Product) {
 return isListed(product) && commerceStatus(product) !== 'sold-out'
}

function isListed(product: Product) {
 return typeof product.slug === 'string' && product.slug.trim() !== ''
}

export type CommerceStatus = 'upcoming' | 'available' | 'sold-out' | 'unknown'
export type CollectionStatus = 'upcoming' | 'available' | 'closed' | 'unknown'
export type CommerceSnapshot = {
 products: ReadonlyMap<string, CommerceStatus>
 collections: ReadonlyMap<string, CollectionStatus>
 noAvailableProducts: boolean
 completeArchive: boolean
}

export function commerceStatus(product?: Product, source?: CommerceSnapshot): CommerceStatus {
 return product?.slug ? source?.products.get(product.slug) ?? 'unknown' : 'unknown'
}

export function collectionStatus(slug: string, source?: CommerceSnapshot): CollectionStatus {
 return source?.collections.get(slug) ?? 'unknown'
}

export function homeMode(source?: CommerceSnapshot) {
 if (!source) return 'unknown'
 if ([...source.products.values()].includes('available')) return 'live'
 return source.noAvailableProducts ? 'between' : 'unknown'
}

export function releasePresentation(products: Product[]) {
  // Listing visibility is not proof of commercial availability.
  const listed = products.filter(isListed)
  const release = listed.filter((item) => item.collection?.slug === 'drop-001')
  return { listed, release, commerceStatus: commerceStatus() }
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
