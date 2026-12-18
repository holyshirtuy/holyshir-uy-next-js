import { notFound } from 'next/navigation'
import { CommercialCollection } from '@/components/commercial-views'
import { isCollectionMissing } from '@/lib/public-collections'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const metadata = { title: 'Colecciones | Holy Shirt', robots: { index: false, follow: false } }

export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ vista?: string }> }) {
 const [{ slug }, { vista }] = await Promise.all([params, searchParams])
 const archival = vista === 'archivo'
 if (await isCollectionMissing(slug, archival)) notFound()
 return <CommercialCollection key={`${slug}:${Number(archival)}`} slug={slug} archival={archival} />
}
