'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useCommercialRead } from '@/lib/use-commercial-read'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import { isCatalogProduct } from '@/lib/release'
import type { PublicProduct } from '@/lib/product-dto'
import type { Message } from '@/lib/site-language'
import type { CampaignMedia } from './campaign-sections'
import { FeaturedProduct, ProductGrid } from './release-products'
import { useSitePreferences } from './site-preferences'

const defaultQuery = '/api/products?sort=newest'
const filterKeys = ['category', 'collection', 'size', 'sort'] as const
const sorts = ['newest', 'price_asc', 'price_desc']
export type Filter = (typeof filterKeys)[number]

export function CatalogFilters({ products, filters, update }: {
  products: PublicProduct[]; filters: Record<Filter, string>; update: (key?: Filter, value?: string) => void
}) {
  const { t } = useSitePreferences()
  const entries: Record<Filter, Map<string, string>> = {
    category: new Map(products.flatMap((product) => product.category ? [[product.category, product.category === 'remeras' ? t('tees') : product.category]] : [])),
    collection: new Map(products.flatMap((product) => product.collection?.slug ? [[product.collection.slug, product.collection.name ?? product.collection.slug]] : [])),
    size: new Map(products.flatMap((product) => product.sizes.map((size) => [size, size] as const))),
    sort: new Map([['newest', t('newest')], ['price_asc', t('ascending')], ['price_desc', t('descending')]]),
  }
  const labels: Record<Filter, Message> = { category: 'category', collection: 'collection', size: 'offeredSize', sort: 'sort' }
  return <div className="store-filter-group" role="group" aria-label={t('filters')}>
    {filterKeys.map((key) => {
      const options = entries[key]
      if (filters[key] && !options.has(filters[key])) options.set(filters[key], filters[key])
      return <label className={`store-select store-select-${key}`} key={key}>
        <span className="sr-only">{t(labels[key])}</span>
        <select value={filters[key]} onChange={(event) => update(key, event.target.value)}>
          <option value="">{key === 'size' ? t('sizeLabel') : t(labels[key])}</option>
          {[...options].map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select><ChevronDown aria-hidden="true" />
      </label>
    })}
    {filterKeys.some((key) => filters[key]) && <button className="store-clear" type="button" onClick={() => update()}>{t('clearFilters')}</button>}
  </div>
}

export function ArchiveNote() {
  const { t } = useSitePreferences()
  return <aside className="store-archive">
    <h2>{t('otherDrops')}</h2>
    <p>{t('archivePending')}</p>
  </aside>
}

export default function StoreCatalog({ media }: { media?: CampaignMedia }) {
  const { t } = useSitePreferences()
  const params = useSearchParams()
  const sort = params.get('sort') ?? ''
  const filters = { category: params.get('category') ?? '', collection: params.get('collection') ?? '', size: params.get('size') ?? '', sort: sorts.includes(sort) ? sort : '' }
  const query = new URLSearchParams({ sort: filters.sort || 'newest' })
  if (filters.category) query.set('category', filters.category)
  if (filters.collection) query.set('collection', filters.collection)
  if (filters.size) query.set('size', filters.size)
  const activeUrl = `/api/products?${query}`
  const sameQuery = activeUrl === defaultQuery
  const baseList = useCommercialRead<{ products: PublicProduct[] }>(defaultQuery, true, !sameQuery)
  const filtered = useCommercialRead<{ products: PublicProduct[] }>(activeUrl, !sameQuery)
  const { data, error, isLoading, mutate } = sameQuery ? baseList : filtered
  const initial = baseList.data
  const products = (data?.products ?? []).filter(isCatalogProduct)

  function update(key?: Filter, value = '') {
    const next = new URLSearchParams(window.location.search)
    if (key && value) next.set(key, value)
    else if (key) next.delete(key)
    else filterKeys.forEach((filter) => next.delete(filter))
    window.history.pushState(null, '', `/catalogo${next.size ? `?${next}` : ''}${window.location.hash}`)
  }

  return <main className="store-catalog store-page editorial-container">
    <header className="store-intro">
      <p className="section-kicker font-mono" lang="en">01 / THE PIECES</p>
      <h1>{t('catalogTitle')}</h1>
      <p>{t('catalogIntro')}</p>
    </header>
    <div className="store-filter-bar">
      <CatalogFilters products={(initial?.products ?? data?.products ?? []).filter(isCatalogProduct)} filters={filters} update={update} />
      {!isLoading && !error && <p className="store-count font-mono" role="status">{String(products.length).padStart(2, '0')} {t(products.length === 1 ? 'result' : 'results')}</p>}
    </div>
    {isLoading ? <p className="catalog-state release-state" role="status">{t('loadingCatalog')}</p> : error ? <div className="catalog-state" role="alert"><p>{t('catalogError')}</p><button type="button" className="editorial-text-link" onClick={() => void mutate()}>{t('retry')}</button></div> : products.length === 1 ? <FeaturedProduct product={products[0]} media={media} storefront supporting={<ArchiveNote />} /> : products.length > 1 ? <><ProductGrid products={products} storefront media={media} /><ArchiveNote /></> : <div className="catalog-state release-state"><p>{t('catalogEmpty')}</p><Link href="/#catalogo" className="editorial-text-link">{t('release')}<ArrowUpRight aria-hidden="true" /></Link></div>}
  </main>
}
