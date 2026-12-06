import ProductDetailPage from '@/components/product-detail-page'

type ProductPageProps = { params: Promise<{ slug: string }> }

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params
  const media = process.env.NODE_ENV === 'development' ? (await import('@/components/campaign-media')).campaignMedia : undefined
  return <ProductDetailPage key={slug} slug={slug} media={media} />
}
