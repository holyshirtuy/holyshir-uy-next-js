import { listProductsResponse } from '@/lib/public-products'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export function GET(request: Request) {
 const params = new URL(request.url).searchParams
 return listProductsResponse({
  category: params.get('category')?.trim(), collection: params.get('collection')?.trim(),
  size: params.get('size')?.trim(), sort: params.get('sort') ?? undefined,
 })
}
