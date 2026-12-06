import CatalogPage from '@/components/catalog-page'
import { BetweenDropsHome } from '@/components/collection-list'
import { readArchive, readCommerce } from '@/lib/public-collections'
import { homeMode } from '@/lib/release'

export default async function Page() {
  const mode = homeMode(await readCommerce())
  if (mode === 'between') return <BetweenDropsHome archive={await readArchive()} />
  const media = process.env.NODE_ENV === 'development'
    ? (await import('@/components/campaign-media')).campaignMedia
    : undefined
  return <CatalogPage media={media} neutral={mode === 'unknown'} />
}
