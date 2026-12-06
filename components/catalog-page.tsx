'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import useSWR from 'swr'
import { ArrowUpRight } from 'lucide-react'
import { originalEdition, releasePresentation, type Product } from '@/lib/release'
import { CampaignHero, EditorialSection, SectionHeading, type CampaignMedia } from './campaign-sections'
import { EarlyAccessTeaser } from './early-access-form'
import { CertificateLookup } from './certificate-lookup'
import { FeaturedProduct, ProductGrid } from './release-products'
import { useSitePreferences } from './site-preferences'

const catalogUrl = '/api/products?sort=newest'

async function fetchCatalog(url: string): Promise<{ products: Product[] }> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

function CatalogFilters({ products }: { products: Product[] }) {
  const { t } = useSitePreferences()
  const [category, setCategory] = useState('')
  const [collection, setCollection] = useState('')
  const [sort, setSort] = useState('newest')
  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get('collection')
    if (value) setCollection(value)
  }, [])
  const query = new URLSearchParams({ sort })
  if (category) query.set('category', category)
  if (collection) query.set('collection', collection)
  const { data, error, isLoading } = useSWR(`/api/products?${query}`, fetchCatalog)
  const categories = [...new Set(products.flatMap((item) => item.category ? [item.category] : []))]
  const collections = new Map(products.flatMap((item) => item.collection?.slug ? [[item.collection.slug, item.collection.name ?? item.collection.slug] as const] : []))
  if (collection && !collections.has(collection)) collections.set(collection, collection)
  const listed = releasePresentation(data?.products ?? []).listed
  return <>
    <div className="catalog-filters" role="group" aria-label={t('filters')}>
      <label>{t('sort')}<select value={sort} onChange={(event) => setSort(event.target.value)}>
        <option value="newest">{t('newest')}</option><option value="price_asc">{t('ascending')}</option><option value="price_desc">{t('descending')}</option>
      </select></label>
      <label>{t('category')}<select value={category} onChange={(event) => setCategory(event.target.value)}>
        <option value="">{t('all')}</option>{categories.map((value) => <option key={value}>{value}</option>)}
      </select></label>
      <label>{t('collection')}<select value={collection} onChange={(event) => setCollection(event.target.value)}>
        <option value="">{t('all')}</option>{[...collections].map(([slug, name]) => <option key={slug} value={slug}>{name}</option>)}
      </select></label>
    </div>
    {isLoading ? <p className="catalog-state" role="status">{t('loadingCatalog')}</p> : error ? <p className="catalog-state catalog-error" role="alert">{t('catalogError')}</p> : listed.length ? <ProductGrid products={listed} /> : <p className="catalog-state">{t('catalogEmpty')}</p>}
  </>
}

export default function CatalogPage({ media, neutral = false }: { media?: CampaignMedia; neutral?: boolean }) {
  const { t } = useSitePreferences()
  const { data, error, isLoading } = useSWR(catalogUrl, fetchCatalog)
  const [showCatalog, setShowCatalog] = useState(false)
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('collection')) setShowCatalog(true)
  }, [])
  const { listed, release } = releasePresentation(data?.products ?? [])
  const single = release.length === 1 ? release[0] : undefined
  const edition = originalEdition(single)

  return <main>
    <CampaignHero title="DROP 001." kicker="HOLY SHIRT / FIRST RELEASE" tagline="THE PIECE YOU DIDN’T KNOW YOU NEEDED."
      edition={edition ? `EDITION OF ${edition} PIECES` : undefined}
      photos={media && [{ src: media.front, alt: t('frontPhoto') }, { src: media.back, alt: t('backPhoto') }]}
      cta={{ label: t('discoverDrop'), href: '#catalogo' }} />
    <section className="current-release editorial-container" id="catalogo" aria-labelledby="catalog-title">
      <SectionHeading id="catalog-title" kicker="01 / CURRENT RELEASE" title={t('release')} action={
        <Link className="editorial-text-link" href="/catalogo">{t('viewCatalog')} <ArrowUpRight aria-hidden="true" /></Link>
      } />
      {neutral && <p className="home-commerce-note">{t('commerceUnknown')}</p>}
      <div id="catalog-filters-panel" hidden={!showCatalog}>{showCatalog && <CatalogFilters products={listed} />}</div>
      {isLoading ? <p className="catalog-state release-state" role="status">{t('loadingCatalog')}</p> : error ? <p className="catalog-state catalog-error" role="alert">{t('catalogError')}</p> : single ? <FeaturedProduct product={single} media={media} /> : release.length ? <ProductGrid products={release} /> : <p className="catalog-state">{t('releaseEmpty')}</p>}
    </section>
    <EditorialSection title={t('storyTitle')} description={t('storyCopy')} cta={{ href: '/colecciones', label: t('exploreCollection') }} photos={media && [{ src: media.story, alt: t('storyPhoto') }, { src: media.detail, alt: t('detailPhoto') }]} />
    <CertificateLookup />
    <EarlyAccessTeaser />
  </main>
}
