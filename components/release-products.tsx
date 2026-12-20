import type { ReactNode } from 'react'
import { ProductPhoto } from './product-photo'
import { ProductGallery } from './product-gallery'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { imageSources, originalEdition, type Product } from '@/lib/release'
import { formatPrice } from '@/lib/site-language'
import { cn } from '@/lib/utils'
import { CampaignPhoto, type CampaignMedia } from './campaign-sections'
import { useSitePreferences } from './site-preferences'
import { buttonVariants } from './ui/button'

function productHref(product: Product) {
  return `/producto/${encodeURIComponent(product.slug!.trim())}`
}

export function FeaturedProduct({ product, media, storefront, supporting, editorial }: { product: Product; media?: CampaignMedia; storefront?: boolean; supporting?: ReactNode; editorial?: { status: string; sellable: boolean; showDetails?: boolean } }) {
  const { t, locale } = useSitePreferences()
  const images = imageSources(product)
  const name = product.name ?? product.title ?? t('product')
  const edition = originalEdition(product)
  const preview = media && product.slug === 'remera-oversize-drop-001'
  if (editorial) return <article className="phase-piece phase-featured-piece">
    <div className="phase-piece-images">
      <div className="phase-image"><ProductPhoto sources={images.slice(0, 1)} alt={`${name} — ${t('photo')} 1`} /></div>
      {images.length > 1 && <div className="phase-image"><ProductPhoto sources={images.slice(1, 2)} alt={`${name} — ${t('photo')} 2`} /></div>}
    </div>
    <div className="phase-piece-copy"><p className="section-kicker font-mono">{product.collection?.name} / {t('piece')}</p>
      <h3>{name}</h3><p>{editorial.status}</p>
      {edition && <p className="edition-note font-mono" lang="en">EDITION OF {edition} PIECES</p>}
      {(editorial.sellable || editorial.showDetails) && product.price != null && product.currency && <p className="store-price">{formatPrice(product.price, product.currency, locale, true)}</p>}
      {(editorial.sellable || editorial.showDetails) && <PieceLink product={product} />}
    </div>
  </article>
  if (storefront) return <article className="store-featured">
    <ProductGallery key={product.slug} product={product} media={media} mode="catalog" name={name} />
    <div className="store-featured-copy">
      <p className="section-kicker font-mono">{product.collection?.name ?? product.category}</p>
      <h2>{name}</h2>
      {product.price != null && product.currency && <p className="store-price">{formatPrice(product.price, product.currency, locale, true)}</p>}
      {(product.description || edition) && <div className="store-featured-description">
        {product.description && <p lang="es">{product.description}</p>}
        {!!edition && <p>{t('editionOf')} {edition} {t('pieces')}.</p>}
      </div>}
      <PieceLink product={product} />
      {supporting}
    </div>
  </article>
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
      <Link className={cn(buttonVariants({ size: 'site-control' }), 'campaign-cta')} prefetch={false} href={productHref(product)}>{t('viewPiece')}<ArrowUpRight aria-hidden="true" data-icon="inline-end" /></Link>
    </div>
    {preview && <p className="provisional-note featured-preview-note">{t('conceptPhoto')}</p>}
  </article>
}

function PieceLink({ product }: { product: Product }) {
  const { t } = useSitePreferences()
  return <Link className={cn(buttonVariants({ size: 'site-control' }), 'campaign-cta')} prefetch={false} href={productHref(product)}>{t('viewPiece')}<ArrowUpRight aria-hidden="true" data-icon="inline-end" /></Link>
}

export function ProductCard({ product, storefront, media, editorial }: { product: Product; storefront?: boolean; media?: CampaignMedia; editorial?: { status: string; sellable: boolean; showDetails?: boolean } }) {
  const { t, locale } = useSitePreferences()
  const name = product.name ?? product.title ?? t('product')
  if (editorial) return <FeaturedProduct product={product} editorial={editorial} />
  if (storefront) return <article className="store-card">
    <ProductGallery product={product} media={media} mode="card" name={name} />
    <p className="section-kicker font-mono">{product.collection?.name ?? product.category}</p>
    <h2>{name}</h2>
    {product.price != null && product.currency && <p className="store-price">{formatPrice(product.price, product.currency, locale, true)}</p>}
    <PieceLink product={product} />
  </article>
  return <article className="product-card">
    <Link prefetch={false} href={productHref(product)}>
      <div className="product-card-image"><ProductPhoto sources={imageSources(product)} alt="" /><span className="product-card-arrow" aria-hidden="true"><ArrowUpRight /></span></div>
      <div className="product-card-copy"><h3>{name}</h3>{product.price != null && product.currency && <span>{formatPrice(product.price, product.currency, locale, true)}</span>}</div>
    </Link>
  </article>
}

export function ProductGrid({ products, storefront, media, editorial }: { products: Product[]; storefront?: boolean; media?: CampaignMedia; editorial?: (product: Product) => { status: string; sellable: boolean; showDetails?: boolean } }) {
  return <div className={editorial ? 'phase-piece-grid' : storefront ? 'store-grid' : 'product-grid'}>{products.map((product) => <ProductCard key={product.id ?? product.slug} product={product} storefront={storefront} media={media} editorial={editorial?.(product)} />)}</div>
}
