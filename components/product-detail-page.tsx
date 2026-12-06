'use client'

import Link from 'next/link'
import useSWR from 'swr'
import { formatPrice } from '@/lib/site-language'
import { originalEdition, type Product } from '@/lib/release'
import type { CampaignMedia } from './campaign-sections'
import { ProductGallery } from './product-gallery'
import { ProductActions } from './product-actions'
import { useSitePreferences } from './site-preferences'

async function fetchProduct(url: string): Promise<{ product: Product | null }> {
  const response = await fetch(url)
  if (response.status === 404) return { product: null }
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

function Breadcrumbs({ product, name }: { product?: Product | null; name?: string }) {
  const { t } = useSitePreferences()
  return <nav className="store-breadcrumbs font-mono" aria-label={t('breadcrumbs')}><ol>
    <li><Link href="/catalogo">{t('catalog')}</Link></li>
    {product?.collection?.slug && <li><span aria-hidden="true">/</span><Link href={`/catalogo?collection=${encodeURIComponent(product.collection.slug)}`}>{product.collection.name ?? product.collection.slug}</Link></li>}
    {product && name && <li className="store-breadcrumb-current" aria-current="page"><span aria-hidden="true">/</span>{name}</li>}
  </ol></nav>
}

function ProductAccordion({ product }: { product: Product }) {
  const { t } = useSitePreferences()
  const items = [
    { id: 'materiales', title: t('materialsCare'), body: typeof product.material === 'string' && product.material.trim() ? product.material : t('unconfirmedCare') },
    { id: 'guia-de-talles', title: t('sizeGuide'), body: t('unconfirmedGuide') },
    { id: 'autenticidad', title: t('authenticity'), body: t('verifyPaused') },
  ]
  return <div className="store-accordion">{items.map(({ id, title, body }) => <details key={id} id={id}>
    <summary>{title}<span aria-hidden="true" /></summary><p>{body}</p>
  </details>)}</div>
}

function ProductDetails({ product, name }: { product: Product; name: string }) {
  const { t, locale } = useSitePreferences()
  const edition = originalEdition(product)
  return <div className="store-details">
    <p className="section-kicker font-mono">{[product.collection?.name, edition && `${t('editionOf')} ${edition} ${t('pieces')}`].filter(Boolean).join(' / ')}</p>
    <h1>{name}</h1>
    {product.price != null && product.currency && <p className="store-price">{formatPrice(product.price, product.currency, locale, true)}</p>}
    {typeof product.color === 'string' && product.color.trim() && <p className="store-color">{t('colorLabel')}: {product.color}</p>}
    <ProductActions product={product} name={name} />
    {product.description && <section className="store-description">
      <h2>{t('descriptionLabel')}</h2><p>{product.description}</p>
    </section>}
    <ProductAccordion product={product} />
    <p className="store-detail-slogan section-kicker font-mono" lang="en">THE PIECE YOU DIDN’T KNOW YOU NEEDED.</p>
  </div>
}

export default function ProductDetailPage({ slug, media }: { slug: string; media?: CampaignMedia }) {
  const { t } = useSitePreferences()
  const { data, error, isLoading, mutate } = useSWR(`/api/products/${encodeURIComponent(slug)}`, fetchProduct, { shouldRetryOnError: false })
  const product = data?.product
  const name = product?.name ?? product?.title ?? t('product')
  return <main className="store-product store-page editorial-container">
    <Breadcrumbs product={product} name={name} />
    {isLoading ? <p className="catalog-state" role="status">{t('loadingProduct')}</p> : error ? <div className="catalog-state" role="alert"><p>{t('productError')}</p><button type="button" className="editorial-text-link" onClick={() => void mutate()}>{t('retry')}</button></div> : product ? <article className="store-product-layout">
      <ProductGallery product={product} media={media} mode="detail" name={name} />
      <ProductDetails product={product} name={name} />
    </article> : <div className="catalog-state"><h1>{t('missingProduct')}</h1><Link className="editorial-text-link" href="/catalogo">{t('back')}</Link></div>}
  </main>
}
