import { imageSources, offeredSizes } from './release'

export type PublicProduct = {
  slug: string | null
  name: string | null
  category: string | null
  price: number | string | null
  currency: string | null
  description: string | null
  images: string[]
  sizes: string[]
  availability?: 'upcoming' | 'available' | 'temporarily_unavailable'
  edition_size: number | string | null
  collection: { slug: string; name: string } | null
}

function text(value: unknown) {
  return typeof value === 'string' && value.trim() ? value : null
}

function numeric(value: unknown) {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  return typeof value === 'string' && /^\d+(?:\.\d+)?$/.test(value) ? value : null
}

export function serializePublicProduct(row: Record<string, unknown>, collection?: Record<string, unknown> | null): PublicProduct {
  const slug = text(collection?.slug)
  const name = text(collection?.name)
  return {
    slug: text(row.slug),
    name: text(row.name),
    category: text(row.category),
    price: numeric(row.price),
    currency: text(row.currency),
    description: text(row.description),
    images: imageSources({ images: row.images }).filter((url) => !/[?#]/.test(url) && !url.includes('/object/sign/')),
    sizes: offeredSizes(row.sizes),
    edition_size: numeric(row.edition_size),
    collection: slug && name ? { slug, name } : null,
  }
}
