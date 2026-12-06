import { useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { imageSources, originalEdition, type Product } from '@/lib/release'
import { formatPrice } from '@/lib/site-language'
import { cn } from '@/lib/utils'
import { CampaignPhoto, type CampaignMedia } from './campaign-sections'
import { useSitePreferences } from './site-preferences'
import { buttonVariants } from './ui/button'

export function ProductPhoto({ sources, alt, priority = false }: { sources: string[]; alt: string; priority?: boolean }) {
  return <ResilientPhoto key={JSON.stringify(sources)} sources={sources} alt={alt} priority={priority} />
}

function ResilientPhoto({ sources, alt, priority }: { sources: string[]; alt: string; priority: boolean }) {
  const { t } = useSitePreferences()
  const [index, setIndex] = useState(0)
  if (!sources[index]) return <div className="missing-product-photo">{t('imageUnavailable')}</div>
  const fail = () => setIndex((current) => current === index ? current + 1 : current)
  return <img key={sources[index]} src={sources[index]} alt={alt} loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined}
    ref={(image) => { if (image?.complete && (image.naturalWidth <= 1 || image.naturalHeight <= 1)) fail() }}
    onError={fail} onLoad={(event) => { if (event.currentTarget.naturalWidth <= 1 || event.currentTarget.naturalHeight <= 1) fail() }} />
}

function productHref(product: Product) {
  return `/producto/${encodeURIComponent(product.slug!.trim())}`
}

export function FeaturedProduct({ product, media }: { product: Product; media?: CampaignMedia }) {
  const { t, locale } = useSitePreferences()
  const images = imageSources(product)
  const name = product.name ?? product.title ?? t('product')
  const edition = originalEdition(product)
  const preview = media && product.slug === 'remera-oversize-drop-001'
  return <article className="featured-product">
    <div className="featured-photos">
      {([['01 / FRONT', t('frontPhoto'), images.slice(0, 1), media?.productFront], ['02 / BACK', t('backPhoto'), images.slice(1, 2), media?.productBack]] as const).map(([caption, alt, sources, concept]) => (
        <figure key={caption}>
          <div className="featured-photo">
            {preview && concept ? <CampaignPhoto photo={{ src: concept, alt }} sizes="(min-width: 768px) 34vw, 48vw" /> : <ProductPhoto sources={sources} alt={`${name} — ${alt}`} />}
          </div>
          <figcaption className="edition-note font-mono" lang="en">{caption}</figcaption>
        </figure>
      ))}
    </div>
    <div className="featured-copy">
      <p className="section-kicker font-mono featured-collection">{product.collection?.name}</p>
      <div className="featured-name-price">
        <h3>{name}</h3>
        {product.price != null && product.currency && <p>{formatPrice(product.price, product.currency, locale, true)}</p>}
      </div>
      {product.description && <p className="featured-description">{product.description.split(/\r?\n/)[0]}</p>}
      {edition && <p className="edition-note featured-edition font-mono" lang="en">EDITION OF {edition} PIECES</p>}
      <Link className={cn(buttonVariants({ size: 'site-control' }), 'campaign-cta')} href={productHref(product)}>{t('viewPiece')}<ArrowUpRight aria-hidden="true" data-icon="inline-end" /></Link>
    </div>
    {preview && <p className="provisional-note featured-preview-note">{t('conceptPhoto')}</p>}
  </article>
}

export function ProductCard({ product }: { product: Product }) {
  const { t, locale } = useSitePreferences()
  const name = product.name ?? product.title ?? t('product')
  return <article className="product-card">
    <Link href={productHref(product)}>
      <div className="product-card-image"><ProductPhoto sources={imageSources(product)} alt="" /><span className="product-card-arrow" aria-hidden="true"><ArrowUpRight /></span></div>
      <div className="product-card-copy"><h3>{name}</h3>{product.price != null && product.currency && <span>{formatPrice(product.price, product.currency, locale, true)}</span>}</div>
    </Link>
  </article>
}

export function ProductGrid({ products }: { products: Product[] }) {
  return <div className="product-grid">{products.map((product) => <ProductCard key={product.id ?? product.slug} product={product} />)}</div>
}
