import { ManualCatalog } from '@/components/manual-launch-views'
import { readManualLaunch } from '@/lib/manual-launch-server'
import type { Metadata } from 'next'
import { Suspense } from 'react'
import StoreCatalog from '@/components/store-catalog'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Catálogo | HOLY SHIRT',
  description: 'Explorá las piezas y colecciones de HOLY SHIRT.',
}

export default async function Page() {
  const manual = readManualLaunch()
  if (manual) return <Suspense><ManualCatalog launch={manual} /></Suspense>
  const media = process.env.NODE_ENV === 'development' ? (await import('@/components/campaign-media')).campaignMedia : undefined
  return <Suspense><StoreCatalog media={media} /></Suspense>
}
