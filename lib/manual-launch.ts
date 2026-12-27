import type { PublicProduct } from './product-dto'
import type { CollectionEntry } from './collections'
import type { Locale } from './site-language'

export const manualSlug = 'remera-oversize-drop-001'
export const manualCollectionSlug = 'drop-001'
const sizes = ['S', 'M', 'L', 'XL'] as const
export type ManualLaunch = { mode: 'preview' | 'consultation'; photos: string[]; whatsapp: string | null }
type Environment = Readonly<Record<string, string | undefined>>

// Empty until the owner approves real product photography. Concept assets are not eligible.
export const approvedManualPhotos: readonly string[] = []

export function manualLaunchConfig(env: Environment, approvedPhotos: readonly string[] = approvedManualPhotos): ManualLaunch | null {
 if (env.HS_PRELAUNCH_MODE === '1') return null
 if (env.HS_CATALOG_RPC_ENABLED === '1' || env.HS_SNAPSHOT_TARGET === 'production' || env.HS_SNAPSHOT_TARGET === 'staging') return null
 if (env.HS_MANUAL_LAUNCH_MODE === 'preview' && env.VERCEL !== '1') return { mode: 'preview', photos: [], whatsapp: null }
 if (env.HS_MANUAL_LAUNCH_MODE !== 'consultation') return null
 const number = env.HS_MANUAL_WHATSAPP_NUMBER ?? ''
 const photos = [...approvedPhotos]
 if (!/^\+?[1-9]\d{7,14}$/.test(number) || photos.length < 2 || new Set(photos).size !== photos.length ||
     photos.some(photo => !/^\/drop-001\/[a-z0-9][a-z0-9-]*\.(?:jpe?g|webp|png)$/.test(photo))) return null
 return { mode: 'consultation', photos, whatsapp: number.replace(/^\+/, '') }
}

export function manualProduct(launch: ManualLaunch, locale: Locale = 'es'): PublicProduct {
 return {
  slug: manualSlug, name: 'DROP 001', category: 'remeras', price: 1390, currency: 'UYU',
  description: locale === 'es'
   ? 'Remera blanca. Corte oversize. 100% algodón. Edición limitada de 15 unidades, sin reposición.'
   : 'White tee. Oversized fit. 100% cotton. Limited edition of 15 pieces, no restock.',
  images: [...launch.photos], sizes: [...sizes], edition_size: 15,
  collection: { slug: manualCollectionSlug, name: 'DROP 001' },
 }
}

export function manualCollection(launch: ManualLaunch, locale: Locale = 'es'): CollectionEntry {
 const product = manualProduct(launch, locale)
 return {
  slug: manualCollectionSlug, name: 'DROP 001', description: product.description, status: 'unknown',
  photos: [...launch.photos].slice(0, 2),
  pieces: [{ ...product, slug: manualSlug, name: 'DROP 001', status: 'unknown' }],
 }
}

export function manualMatches(product: PublicProduct, filters: { category?: string; collection?: string; size?: string }) {
 return (!filters.category || product.category === filters.category) &&
  (!filters.collection || product.collection?.slug === filters.collection) &&
  (!filters.size || product.sizes.includes(filters.size))
}

export function manualWhatsApp(launch: ManualLaunch, size: string, locale: Locale) {
 if (launch.mode !== 'consultation' || !launch.whatsapp || !/^[1-9]\d{7,14}$/.test(launch.whatsapp) ||
     !sizes.some(offered => offered === size)) return null
 const message = locale === 'es'
  ? 'Hola, me interesa DROP 001 en talle ' + size + '. ¿Podemos confirmar disponibilidad, reserva y envío?'
  : 'Hi, I’m interested in DROP 001 in size ' + size + '. Can we confirm availability, reservation and shipping?'
 return 'https://wa.me/' + launch.whatsapp + '?text=' + encodeURIComponent(message + '\nhttps://holyshirt.uy/producto/' + manualSlug)
}

