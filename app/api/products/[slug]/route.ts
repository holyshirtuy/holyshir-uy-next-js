import { productResponse } from '@/lib/public-products'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
 return productResponse((await params).slug)
}
