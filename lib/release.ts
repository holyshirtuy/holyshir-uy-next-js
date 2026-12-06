export type Collection = { id?: string | number; name?: string; slug?: string }
export type Product = {
  id?: string | number; slug?: string; name?: string; title?: string; category?: string
  price?: number | string; currency?: string; description?: string; edition_size?: number | string
  image_url?: string; images?: unknown; collection?: Collection | null
}

export function releasePresentation(products: Product[]) {
  // Listing visibility is not proof of commercial availability.
  const listed = products.filter((item) => typeof item.slug === 'string' && item.slug.trim() !== '')
  const release = listed.filter((item) => item.collection?.slug === 'drop-001')
  return { listed, release, commerceStatus: 'unknown' as const }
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
