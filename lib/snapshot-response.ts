import 'server-only'

import { readCommercialSnapshot } from './snapshot-rpc'
import { projectInventory } from './snapshot-public'
import type { PublicCatalogProjection, SnapshotLease } from './snapshot-v2'

const headers = { 'Cache-Control': 'private, no-store, max-age=0, must-revalidate', 'CDN-Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Content-Type': 'application/json; charset=utf-8' }

type Projection = (inventory: ReturnType<typeof projectInventory>) => object | null

export async function snapshotResponse(project: Projection, read: () => Promise<SnapshotLease<PublicCatalogProjection> | null> = readCommercialSnapshot) {
 const unavailable = () => new Response('{"error":"Inventario no disponible."}', { status: 503, headers })
 try {
  const lease = await read()
  if (!lease) return unavailable()
  const result = project(projectInventory(lease.projection))
  const body = JSON.stringify(result ?? { error: 'No encontrado.' })
  const remaining = lease.remaining()
  if (remaining <= 0) return unavailable()
  return new Response(body, { status: result === null ? 404 : 200, headers: { ...headers, 'X-HS-Lease-Ms': String(remaining) } })
 } catch { return unavailable() }
}
