'use client'

import type { Archive, CollectionEntry } from '@/lib/collections'
import type { PublicProduct } from '@/lib/product-dto'
import { useCommercialRead } from '@/lib/use-commercial-read'
import type { CampaignMedia } from './campaign-sections'
import CatalogPage from './catalog-page'
import { CollectionDetail, CollectionDetailState } from './collection-detail'
import { ArchivePage, BetweenDropsHome, CollectionIndex } from './collection-list'
import ProductDetailPage, { ProductDetailState } from './product-detail-page'

export function CommercialHome({ media }: { media?: CampaignMedia }) {
 const result = useCommercialRead<{ between: boolean; archive?: Archive }>('/api/commerce?view=home')
 const state = result.data
 if (state?.between && state.archive) return <BetweenDropsHome archive={{ kind: 'ready', value: state.archive }} />
 return <CatalogPage media={media} neutral={!state} />
}

export function CommercialCollections() {
 const { data, error } = useCommercialRead<{ entries: CollectionEntry[] }>('/api/commerce?view=collections')
 return <CollectionIndex result={data ? { kind: 'ready', value: data.entries } : error ? { kind: 'error' } : undefined} />
}

export function CommercialArchive() {
 const { data, error } = useCommercialRead<{ archive: Archive }>('/api/commerce?view=archive')
 return <ArchivePage result={data ? { kind: 'ready', value: data.archive } : error ? { kind: 'error' } : undefined} />
}

export function CommercialCollection({ slug, archival }: { slug: string; archival: boolean }) {
 const { data, error } = useCommercialRead<{ entry: CollectionEntry }>(`/api/commerce?view=${archival ? 'archive-entry' : 'collection'}&slug=${encodeURIComponent(slug)}`)
 if (data) return <CollectionDetail entry={data.entry} archival={archival} />
 return <CollectionDetailState status={error ? 'error' : data === null ? 'missing' : 'loading'} />
}

export function CommercialProduct({ slug, media }: { slug: string; media?: CampaignMedia }) {
 const { data, error, mutate } = useCommercialRead<{ product: PublicProduct }>(`/api/products/${encodeURIComponent(slug)}`)
 if (data) return <ProductDetailPage key={slug} product={data.product} media={media} />
 return <ProductDetailState loading={!error && data === undefined} retry={error ? () => { void mutate() } : undefined} />
}
