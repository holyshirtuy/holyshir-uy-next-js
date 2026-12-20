import { ManualCollections } from '@/components/manual-launch-views'
import { readManualLaunch } from '@/lib/manual-launch-server'
import { CommercialCollections } from '@/components/commercial-views'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Colecciones | Holy Shirt', robots: { index: false, follow: false } }

export default function Page() {
 const manual = readManualLaunch()
 if (manual) return <ManualCollections launch={manual} />
 return <CommercialCollections />
}
