import { editorialResponse } from '@/lib/public-collections'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export function GET(request: Request) {
 const params = new URL(request.url).searchParams
 const view = params.get('view')
 if (view === 'home' || view === 'collections' || view === 'archive' || view === 'collection' || view === 'archive-entry') {
  return editorialResponse(view, params.get('slug'))
 }
 return new Response(null, { status: 400, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } })
}
