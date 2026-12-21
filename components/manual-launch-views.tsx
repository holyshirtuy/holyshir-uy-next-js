'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ArrowUpRight } from 'lucide-react'
import { manualCollection, manualMatches, manualProduct, type ManualLaunch } from '@/lib/manual-launch'
import { CampaignHero, EditorialSection, SectionHeading } from './campaign-sections'
import { CertificateLookup } from './certificate-lookup'
import { EarlyAccessTeaser } from './early-access-form'
import { FeaturedProduct } from './release-products'
import { ProductPhoto } from './product-photo'
import { ArchiveNote, CatalogFilters, type Filter } from './store-catalog'
import { CollectionDetail } from './collection-detail'
import { ArchivePage, CollectionIndex } from './collection-list'
import ProductDetailPage from './product-detail-page'
import { useSitePreferences } from './site-preferences'

function ManualNotice({ launch }: { launch: ManualLaunch }) {
 const { t } = useSitePreferences()
 return <p className="home-commerce-note">{t(launch.mode === 'preview' ? 'manualPreview' : 'manualAvailability')}</p>
}

export function ManualHome({ launch }: { launch: ManualLaunch }) {
 const { t, locale } = useSitePreferences()
 const product = manualProduct(launch, locale)
 const hero = launch.photos.length >= 2 ? <div className="hero-photos">
  <div><ProductPhoto sources={launch.photos.slice(0, 1)} alt={t('frontPhoto')} priority /></div>
  <div className="hero-secondary"><ProductPhoto sources={launch.photos.slice(1, 2)} alt={t('backPhoto')} /></div>
 </div> : undefined
 return <main>
  <CampaignHero title="DROP 001." kicker="HOLY SHIRT / FIRST RELEASE" tagline="THE PIECE YOU DIDN’T KNOW YOU NEEDED."
   edition="EDITION OF 15 PIECES" media={hero} cta={{ label: t('discoverDrop'), href: '#catalogo' }} />
  <section className="current-release editorial-container" id="catalogo" aria-labelledby="catalog-title">
   <SectionHeading id="catalog-title" kicker="01 / CURRENT RELEASE" title={t('release')} action={<Link className="editorial-text-link" href="/catalogo">{t('viewCatalog')} <ArrowUpRight aria-hidden="true" /></Link>} />
   <ManualNotice launch={launch} />
   <FeaturedProduct product={product} />
  </section>
  <EditorialSection title={t('storyTitle')} description={t('storyCopy')} cta={{ href: '/colecciones', label: t('exploreCollection') }} />
  <CertificateLookup /><EarlyAccessTeaser />
 </main>
}

const sorts = ['newest', 'price_asc', 'price_desc']
const filterKeys = ['category', 'collection', 'size', 'sort'] as const

export function ManualCatalog({ launch }: { launch: ManualLaunch }) {
 const { t, locale } = useSitePreferences()
 const params = useSearchParams()
 const sort = params.get('sort') ?? ''
 const filters = { category: params.get('category') ?? '', collection: params.get('collection') ?? '', size: params.get('size') ?? '', sort: sorts.includes(sort) ? sort : '' }
 const product = manualProduct(launch, locale)
 const matches = manualMatches(product, filters)
 function update(key?: Filter, value = '') {
  const next = new URLSearchParams(window.location.search)
  if (key && value) next.set(key, value)
  else if (key) next.delete(key)
  else filterKeys.forEach(filter => next.delete(filter))
  window.history.pushState(null, '', '/catalogo' + (next.size ? '?' + next : '') + window.location.hash)
 }
 return <main className="store-catalog store-page editorial-container">
  <header className="store-intro">
   <p className="section-kicker font-mono" lang="en">01 / THE PIECES</p>
   <h1>{t('catalogTitle')}</h1><p>{t('catalogIntro')}</p>
  </header>
  <ManualNotice launch={launch} />
  <div className="store-filter-bar">
   <CatalogFilters products={[product]} filters={filters} update={update} />
   <p className="store-count font-mono" role="status">{matches ? '01' : '00'} {t(matches ? 'result' : 'results')}</p>
  </div>
  {matches ? <FeaturedProduct product={product} storefront supporting={<ArchiveNote />} /> : <div className="catalog-state release-state"><p>{t('catalogEmpty')}</p><button className="editorial-text-link" type="button" onClick={() => update()}>{t('clearFilters')}</button></div>}
 </main>
}

export function ManualDetail({ launch }: { launch: ManualLaunch }) {
 const { locale } = useSitePreferences()
 return <ProductDetailPage product={manualProduct(launch, locale)} manual={launch} />
}

export function ManualCollections({ launch }: { launch: ManualLaunch }) {
 const { locale } = useSitePreferences()
 return <CollectionIndex result={{ kind: 'ready', value: [manualCollection(launch, locale)] }} />
}

export function ManualCollectionDetail({ launch }: { launch: ManualLaunch }) {
 const { locale } = useSitePreferences()
 return <CollectionDetail entry={manualCollection(launch, locale)} manual={launch} />
}

export function ManualArchive() {
 return <ArchivePage result={{ kind: 'ready', value: { entries: [], complete: false } }} />
}
