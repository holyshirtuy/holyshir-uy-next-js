import type { Metadata } from 'next'
import { Suspense } from 'react'
import StoreCatalog from '@/components/store-catalog'

export const metadata: Metadata = {
  title: 'Catálogo | HOLY SHIRT',
  description: 'Explorá las piezas y colecciones de HOLY SHIRT.',
}

export default async function Page() {
  const media = process.env.NODE_ENV === 'development' ? (await import('@/components/campaign-media')).campaignMedia : undefined
  return <Suspense><StoreCatalog media={media} /></Suspense>
}
