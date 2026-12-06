import { Suspense } from 'react'
import { CollectionIndex } from '@/components/collection-list'
import { readPublicCollections } from '@/lib/public-collections'

export const metadata = { title: 'Colecciones | Holy Shirt' }
export const dynamic = 'force-dynamic'

async function Collections() {
 return <CollectionIndex result={await readPublicCollections()} />
}

export default function Page() {
 return <Suspense fallback={<CollectionIndex />}><Collections /></Suspense>
}
