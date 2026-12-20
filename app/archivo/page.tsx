import { ManualArchive } from '@/components/manual-launch-views'
import { readManualLaunch } from '@/lib/manual-launch-server'
import { CommercialArchive } from '@/components/commercial-views'

export const metadata = { title: 'Archivo | Holy Shirt', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

export default function Page() {
 if (readManualLaunch()) return <ManualArchive />
 return <CommercialArchive />
}
