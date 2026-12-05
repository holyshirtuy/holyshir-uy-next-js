'use client'

import Link from 'next/link'
import useSWR from 'swr'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { formatPrice } from '@/lib/site-language'
import { useSitePreferences } from './site-preferences'

type Product = {
  id?: string | number
  slug?: string
  name?: string
  title?: string
  description?: string
  category?: string
  price?: number | string
  currency?: string
  image_url?: string
  images?: string[] | string
  collection?: { name?: string; slug?: string; description?: string } | null
  [key: string]: unknown
}

async function fetchProduct(url: string): Promise<{ product: Product }> {
  const response = await fetch(url)
  const payload = await response.json()
  if (!response.ok) throw new Error(payload.error ?? 'No se pudo cargar el producto.')
  return payload
}

function getImage(product: Product) {
  const image = product.image_url ?? (Array.isArray(product.images) ? product.images[0] : product.images)
  return typeof image === 'string' && image ? image : 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Gemini_Generated_Image_atraqoatraqoatra-7L9gHGp2XkUXigQEoNmv9wifxKzb6c.jpg'
}

export default function ProductDetailPage({ slug }: { slug: string }) {
  const { t, locale } = useSitePreferences()
  const { data, error, isLoading } = useSWR<{ product: Product }>(`/api/products/${encodeURIComponent(slug)}`, fetchProduct)
  const product = data?.product
  const name = product?.name ?? product?.title ?? t('product')
  const formattedPrice = product?.price != null ? formatPrice(product.price, product.currency ?? 'UYU', locale) : ''

  return (
    <main className="product-detail-main editorial-container">
      <Link className="product-back-link" href="/#catalogo"><ArrowLeft aria-hidden="true" /> {t('back')}</Link>
      {isLoading ? <p className="catalog-state" role="status">{t('loadingProduct')}</p> : null}
      {error ? <div className="product-error" role="alert"><h1>{t('productUnavailable')}</h1><p>{t('productError')}</p><Link href="/#catalogo">{t('back')}</Link></div> : null}
      {product ? (
        <article className="product-detail editorial-grid">
          <div className="product-detail-image"><img src={getImage(product)} alt={name} fetchPriority="high" /></div>
          <div className="product-detail-copy">
            <p className="eyebrow">{product.collection?.name ?? product.category ?? 'HOLY SHIRT'}</p>
            <h1>{name}</h1>
            {product.description ? <p className="product-detail-description">{product.description}</p> : null}
            {formattedPrice ? <p className="product-detail-price">{formattedPrice}</p> : null}
            <dl className="product-specs">
              {typeof product.category === 'string' ? <div><dt>{t('category')}</dt><dd>{product.category}</dd></div> : null}
              {typeof product.size === 'string' ? <div><dt>{t('size')}</dt><dd>{product.size}</dd></div> : null}
              {typeof product.material === 'string' ? <div><dt>{t('material')}</dt><dd>{product.material}</dd></div> : null}
              {product.collection?.name ? <div><dt>{t('collection')}</dt><dd>{product.collection.name}</dd></div> : null}
            </dl>
            {product.collection?.slug ? <Link className="collection-link" href={`/?collection=${encodeURIComponent(product.collection.slug)}#catalogo`}>{t('viewCollection')} <ArrowUpRight aria-hidden="true" /></Link> : null}
            <Link className="authenticity-link" href="/#verificar">{t('verifyPiece')}</Link>
          </div>
        </article>
      ) : null}
    </main>
  )
}
