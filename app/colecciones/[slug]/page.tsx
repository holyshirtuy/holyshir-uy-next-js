import { notFound } from 'next/navigation'
import { CollectionDetail, CollectionDetailState } from '@/components/collection-detail'
import { archivePresentation } from '@/lib/collections'
import { readPublicCollection } from '@/lib/public-collections'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
 const result = await readPublicCollection((await params).slug)
 return { title: `${result.kind === 'ready' && result.value ? result.value.name : 'Colecciones'} | Holy Shirt` }
}

export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ vista?: string }> }) {
 const { slug } = await params
 const result = await readPublicCollection(slug)
 if (result.kind === 'error') return <CollectionDetailState status="error" />
 if (!result.value) notFound()
 if ((await searchParams).vista === 'archivo') {
  const [entry] = archivePresentation([result.value]).entries
  if (!entry) notFound()
  return <CollectionDetail entry={entry} archival />
 }
 return <CollectionDetail entry={result.value} />
}
