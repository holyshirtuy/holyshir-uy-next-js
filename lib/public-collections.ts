import 'server-only'

import { readCommercialSnapshot } from './snapshot-rpc'
import { snapshotResponse } from './snapshot-response'

export type EditorialView = 'home' | 'collections' | 'archive' | 'collection' | 'archive-entry'

export function editorialResponse(view: EditorialView, slug: string | null) {
 return snapshotResponse(({ between, archive, entries }) => {
  if (view === 'home') return between ? { between, archive } : { between }
  if (view === 'archive') return { archive }
  if (view === 'collections') return { entries: entries.filter((entry) => entry.status !== 'closed') }
  const entry = (view === 'archive-entry' ? archive.entries : entries).find((entry) => entry.slug === slug)
  return entry ? { entry } : null
 })
}

export async function isCollectionMissing(slug: string, archival: boolean) {
 const snapshot = await readCommercialSnapshot()
 if (!snapshot) return false
 const items = archival ? snapshot.projection.archive : snapshot.projection.collections
 return !items.some((item) => item.slug === slug) && snapshot.remaining() > 0
}
