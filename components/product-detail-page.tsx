'use client'

import Link from 'next/link'
import { formatPrice } from '@/lib/site-language'
import { originalEdition } from '@/lib/release'
import type { PublicProduct } from '@/lib/product-dto'
import type { CampaignMedia } from './campaign-sections'
import { ProductGallery } from './product-gallery'
import { ProductActions } from './product-actions'
import { ManualProductActions } from './manual-product-actions'
import type { ManualLaunch } from '@/lib/manual-launch'
import { useSitePreferences } from './site-preferences'

function Breadcrumbs({ product, name }: { product?: PublicProduct; name?: string }) {
  const { t } = useSitePreferences()
  return <nav className="store-breadcrumbs font-mono" aria-label={t('breadcrumbs')}><ol>
    <li><Link href="/catalogo">{t('catalog')}</Link></li>
    {product?.collection?.slug && <li><span aria-hidden="true">/</span><Link href={`/catalogo?collection=${encodeURIComponent(product.collection.slug)}`}>{product.collection.name ?? product.collection.slug}</Link></li>}
    {product && name && <li className="store-breadcrumb-current" aria-current="page"><span aria-hidden="true">/</span>{name}</li>}
  </ol></nav>
}

const drop001Measurements = [
  ['S', 50, 66],
  ['M', 52, 71],
  ['L', 56, 72],
  ['XL', 59, 77],
] as const

function Drop001Guide() {
  const { locale } = useSitePreferences()
  const es = locale === 'es'
  return <table style={{ width: '100%', marginBottom: '1rem', textAlign: 'center' }}>
    <caption style={{ textAlign: 'left', marginBottom: '.75rem' }}>{es ? 'Medidas de la prenda en cm' : 'Garment measurements in cm'}</caption>
    <thead><tr>
      <th scope="col">{es ? 'Talle' : 'Size'}</th>
      <th scope="col">{es ? 'Hombros' : 'Shoulders'}</th>
      <th scope="col">{es ? 'Largo de torso' : 'Body length'}</th>
    </tr></thead>
    <tbody>{drop001Measurements.map(([size, shoulders, length]) =>
      <tr key={size}><th scope="row">{size}</th><td>{shoulders}</td><td>{length}</td></tr>
    )}</tbody>
  </table>
}

function ProductAccordion({ product }: { product: PublicProduct }) {
  const isDrop001 = product.slug === 'remera-oversize-drop-001' && product.collection?.slug === 'drop-001'
  const { t } = useSitePreferences()
  const items = [
    { id: 'materiales', title: t('materialsCare'), body: isDrop001 ? t('drop001Material') : t('unconfirmedCare') },
    { id: 'guia-de-talles', title: t('sizeGuide'), body: t('unconfirmedGuide') },
    ...(isDrop001 ? [{ id: 'envio-y-retiro', title: t('drop001DeliveryTitle'), body: t('drop001Delivery') }] : []),
    { id: 'autenticidad', title: t('authenticity'), body: t('verifyPaused') },
  ]
  return <div className="store-accordion">{items.map(({ id, title, body }) => <details key={id} id={id}>
    <summary>{title}<span aria-hidden="true" /></summary>
    {isDrop001 && id === 'guia-de-talles' ? <Drop001Guide /> : <p>{body}</p>}
  </details>)}</div>
}

function ProductDetails({ product, name, manual }: { product: PublicProduct; name: string; manual?: ManualLaunch }) {
  const { t, locale } = useSitePreferences()
  const edition = originalEdition(product)
  return <div className="store-details">
    <p className="section-kicker font-mono">{[product.collection?.name, edition && `${t('editionOf')} ${edition} ${t('pieces')}`].filter(Boolean).join(' / ')}</p>
    <h1>{name}</h1>
    {product.price != null && product.currency && <p className="store-price">{formatPrice(product.price, product.currency, locale, true)}</p>}
    {manual ? <ManualProductActions launch={manual} sizes={product.sizes} /> : <ProductActions product={product} />}
    {product.description && <section className="store-description">
      <h2>{t('descriptionLabel')}</h2><p lang={manual ? locale : "es"}>{product.description}</p>
    </section>}
    <ProductAccordion product={product} />
    <p className="store-detail-slogan section-kicker font-mono" lang="en">THE PIECE YOU DIDN’T KNOW YOU NEEDED.</p>
  </div>
}

export function ProductDetailState({ retry, loading = false }: { retry?: () => void; loading?: boolean }) {
  const { t } = useSitePreferences()
  return <main className="store-product store-page editorial-container">
    <Breadcrumbs />
    {loading ? <p className="catalog-state" role="status">{t('loadingCatalog')}</p> : retry ? <div className="catalog-state" role="alert"><p>{t('productError')}</p><button type="button" className="editorial-text-link" onClick={retry}>{t('retry')}</button></div>
      : <div className="catalog-state"><h1>{t('missingProduct')}</h1><Link className="editorial-text-link" href="/catalogo">{t('back')}</Link></div>}
  </main>
}

export default function ProductDetailPage({ product, media, manual }: { product: PublicProduct; media?: CampaignMedia; manual?: ManualLaunch }) {
  const { t } = useSitePreferences()
  const name = product.name ?? t('product')
  return <main className="store-product store-page editorial-container">
    <Breadcrumbs product={product} name={name} />
    <article className="store-product-layout">
      <ProductGallery product={product} media={media} mode="detail" name={name} />
      <ProductDetails product={product} name={name} manual={manual} />
    </article>
  </main>
}
