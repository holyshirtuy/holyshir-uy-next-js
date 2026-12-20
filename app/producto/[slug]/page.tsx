import { redirect } from 'next/navigation'
import { prelaunchMode } from '@/lib/prelaunch'
import { ManualDetail } from '@/components/manual-launch-views'
import { manualSlug } from '@/lib/manual-launch'
import { readManualLaunch } from '@/lib/manual-launch-server'
import { notFound } from 'next/navigation'
import { CommercialProduct } from '@/components/commercial-views'
import { isProductMissing } from '@/lib/public-products'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const metadata = { title: 'Holy Shirt', robots: { index: false, follow: false } }

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
 if (prelaunchMode(process.env)) redirect('/acceso-anticipado')
 const { slug } = await params
 const manual = readManualLaunch()
 if (manual) {
  if (slug !== manualSlug) notFound()
  return <ManualDetail launch={manual} />
 }
 const media = process.env.NODE_ENV === 'development' ? (await import('@/components/campaign-media')).campaignMedia : undefined
 if (await isProductMissing(slug)) notFound()
 return <CommercialProduct key={slug} slug={slug} media={media} />
}
