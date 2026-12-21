import { earlyAccessPublic } from '@/lib/early-access'
import { earlyAccessV3SignupProduction } from '@/lib/early-access-v3-production'
import { prelaunchMode, prelaunchWhatsApp } from '@/lib/prelaunch'
import { PrelaunchHome } from '@/components/prelaunch-home'
import { ManualHome } from '@/components/manual-launch-views'
import { readManualLaunch } from '@/lib/manual-launch-server'
import { CommercialHome } from '@/components/commercial-views'

export const dynamic = 'force-dynamic'

export default async function Page() {
 if (prelaunchMode(process.env)) {
  const signup = earlyAccessV3SignupProduction()
  return <PrelaunchHome whatsapp={prelaunchWhatsApp(process.env)} emailAccess={earlyAccessPublic(process.env)} v3SiteKey={signup?.siteKey} privacyHref={signup?.privacyHref} />
 }
 const manual = readManualLaunch()
 if (manual) return <ManualHome launch={manual} />
 const media = process.env.NODE_ENV === 'development' ? (await import('@/components/campaign-media')).campaignMedia : undefined
 return <CommercialHome media={media} />
}
