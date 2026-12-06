import CatalogPage from '@/components/catalog-page'

export default async function Page() {
  const media = process.env.NODE_ENV === 'development'
    ? (await import('@/components/campaign-media')).campaignMedia
    : undefined
  return <CatalogPage media={media} />
}
