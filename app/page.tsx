import { CommercialHome } from '@/components/commercial-views'

export const dynamic = 'force-dynamic'

export default async function Page() {
 const media = process.env.NODE_ENV === 'development' ? (await import('@/components/campaign-media')).campaignMedia : undefined
 return <CommercialHome media={media} />
}
