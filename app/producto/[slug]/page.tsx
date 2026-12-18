import { notFound } from 'next/navigation'
import { CommercialProduct } from '@/components/commercial-views'
import { isProductMissing } from '@/lib/public-products'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const metadata = { title: 'Holy Shirt', robots: { index: false, follow: false } }

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
 const { slug } = await params
 const media = process.env.NODE_ENV === 'development' ? (await import('@/components/campaign-media')).campaignMedia : undefined
 if (await isProductMissing(slug)) notFound()
 return <CommercialProduct key={slug} slug={slug} media={media} />
}
