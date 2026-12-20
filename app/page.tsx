import { ManualHome } from '@/components/manual-launch-views'
import { readManualLaunch } from '@/lib/manual-launch-server'
import { CommercialHome } from '@/components/commercial-views'

export const dynamic = 'force-dynamic'

export default async function Page() {
 const manual = readManualLaunch()
 if (manual) return <ManualHome launch={manual} />
 const media = process.env.NODE_ENV === 'development' ? (await import('@/components/campaign-media')).campaignMedia : undefined
 return <CommercialHome media={media} />
}
