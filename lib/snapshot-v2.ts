export const MAX_SNAPSHOT_BYTES = 2 * 1024 * 1024
const MAX_TTL = 15_000
const CLOCK_TOLERANCE = 250
const READ_BUDGET = 2500

const shapes = {
 unknown: 'version state complete',
 known: 'version state complete generation observed_at valid_until definitively_no_offers collections products archive',
 publicKnown: 'version state complete observed_at valid_until definitively_no_offers collections products archive',
 collection: 'slug name description releaseDate state',
 product: 'slug collectionSlug name category description images price currency editionSize sizes state',
 size: 'size status',
 archive: 'slug title editionSize publishedAt',
}

export type SnapshotReader = () => Promise<string | null>
export type SnapshotClock = { wall: () => number; mono: () => number }
const clock: SnapshotClock = { wall: Date.now, mono: () => performance.now() }

type DropState = 'open' | 'closed' | 'upcoming'
type OfferState = 'available' | 'temporarily_unavailable' | 'upcoming'
type SizeState = OfferState | 'sold_out'

function need(value: unknown): asserts value {
 if (!value) throw new Error('Invalid commercial snapshot')
}

function record(value: unknown, shape: keyof typeof shapes) {
 need(value && typeof value === 'object' && !Array.isArray(value))
 const row = value as Record<string, unknown>
 const keys = shapes[shape].split(' ')
 need(Object.keys(row).length === keys.length && keys.every((key) => Object.hasOwn(row, key)))
 return row
}

function list(value: unknown, max: number) {
 need(Array.isArray(value) && value.length <= max)
 return value as unknown[]
}

function text(value: unknown, max: number, multiline = false) {
 const invalid = multiline ? /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069<>]/u : /[\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069<>]/u
 need(typeof value === 'string' && value.trim() && value.length <= max && !invalid.test(value))
 return value
}

const description = (value: unknown) => value === null ? null : text(value, 4000, true)
function slug(value: unknown) {
 need(typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,95}$/.test(value))
 return value
}
function edition(value: unknown) {
 need(typeof value === 'number' && Number.isSafeInteger(value) && value > 0)
 return value
}
function date(value: unknown) {
 need(typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && !value.startsWith('0000'))
 const stamp = Date.parse(value)
 need(Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === value)
 return value
}
function instant(value: unknown) {
 need(typeof value === 'string')
 const match = /^(\d{4}-\d\d-\d\d)T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.(\d{1,6}))?(?:Z|[+-](?:0\d|1[0-5]):[0-5]\d)$/.exec(value)
 need(match)
 date(match[1])
 const ms = Date.parse(value)
 need(Number.isSafeInteger(ms))
 return { ms, us: BigInt(ms) * BigInt(1000) + BigInt((match[2] ?? '').padEnd(6, '0').slice(3)) }
}

function image(value: unknown, origin?: string) {
 need(typeof value === 'string' && value.length <= 512 && !/[\\?#%\s]/u.test(value))
 const local = /^\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.(?:png|jpe?g|webp|avif)$/i
 if (local.test(value)) return value
 const url = new URL(value)
 need(origin && url.origin === origin && url.protocol === 'https:' && !url.username && !url.password && url.href === value)
 need(url.pathname.startsWith('/storage/v1/object/public/') && local.test(url.pathname))
 return value
}

function price(value: unknown) {
 need(typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 99_999_999.99)
 const decimal = value.toFixed(2)
 need(Number(decimal) === value)
 return decimal
}

function unique<T>(values: T[]) {
 need(new Set(values).size === values.length)
}

export const MAX_PUBLIC_CATALOG_BYTES = 128 * 1024

function parseCatalog(raw: string, version: 1 | 2, imageOrigin?: string) {
 need(typeof raw === 'string' && Buffer.byteLength(raw) <= (version === 1 ? MAX_PUBLIC_CATALOG_BYTES : MAX_SNAPSHOT_BYTES))
 const value: unknown = JSON.parse(raw)
 need(value && typeof value === 'object')
 if ((value as { state?: unknown }).state === 'unknown') {
  const row = record(value, 'unknown')
  need(row.version === version && row.complete === false)
  return null
 }
 const row = record(value, version === 1 ? 'publicKnown' : 'known')
 need(row.version === version && row.state === 'known' && row.complete === true)
 const noOffers = row.definitively_no_offers
 need(typeof noOffers === 'boolean')
 const observed = instant(row.observed_at)
 const until = instant(row.valid_until)
 const ttl = until.us - observed.us
 need(version === 1 ? ttl === BigInt(5_000_000) : ttl > BigInt(0) && ttl <= BigInt(MAX_TTL * 1000))
 const collections = list(row.collections, 100).map((value) => {
  const c = record(value, 'collection')
  need(c.state === 'open' || c.state === 'upcoming' || c.state === 'closed')
  return { slug: slug(c.slug), name: text(c.name, 160), description: description(c.description), releaseDate: c.releaseDate === null ? null : date(c.releaseDate), state: c.state as DropState }
 })
 unique(collections.map((c) => c.slug))
 const parents = new Map(collections.map((c) => [c.slug, c.state]))
 need(!noOffers || collections.every((c) => c.state === 'closed'))
 const products = list(row.products, 500).map((value) => {
  const p = record(value, 'product')
  const collectionSlug = slug(p.collectionSlug)
  const parent = parents.get(collectionSlug)
  need(p.state === 'upcoming' ? parent === 'upcoming' : parent === 'open' && (p.state === 'available' || p.state === 'temporarily_unavailable'))
  const sizes = list(p.sizes, 32).map((value) => {
   const s = record(value, 'size')
   need(typeof s.size === 'string' && /^[A-Z0-9][A-Z0-9_-]{0,15}$/.test(s.size))
   need(parent === 'upcoming' ? s.status === 'upcoming' : s.status === 'available' || s.status === 'temporarily_unavailable' || s.status === 'sold_out')
   return { size: s.size, status: s.status as SizeState }
  })
  unique(sizes.map((s) => s.size))
  need(sizes.length && (parent === 'upcoming' || p.state === (sizes.some((s) => s.status === 'available') ? 'available' : sizes.some((s) => s.status === 'temporarily_unavailable') ? 'temporarily_unavailable' : 'sold_out')))
  need(p.currency === 'UYU' || p.currency === 'USD')
  return { slug: slug(p.slug), collectionSlug, name: text(p.name, 160), category: text(p.category, 80), description: description(p.description), images: list(p.images, 16).map((src) => image(src, imageOrigin)), price: price(p.price), currency: p.currency, editionSize: edition(p.editionSize), sizes, state: p.state as OfferState }
 })
 unique(products.map((p) => p.slug))
 const archive = list(row.archive, 500).map((value) => {
  const a = record(value, 'archive')
  need(instant(a.publishedAt).us <= observed.us)
  return { slug: slug(a.slug), title: text(a.title, 160), editionSize: edition(a.editionSize), publishedAt: a.publishedAt as string }
 })
 unique(archive.map((a) => a.slug))
 const bySlug = <T extends { slug: string }>(a: T, b: T) => a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0
 for (const p of products) p.sizes.sort((a, b) => a.size < b.size ? -1 : a.size > b.size ? 1 : 0)
 return { observed, until, row, projection: { noOffers, collections: collections.sort(bySlug), products: products.sort(bySlug), archive: archive.sort(bySlug) } }
}

export function parseSnapshot(raw: string, imageOrigin?: string) {
 const parsed = parseCatalog(raw, 2, imageOrigin)
 if (!parsed) return null
 const generation = parsed.row.generation
 need(typeof generation === 'string' && /^(0|[1-9]\d{0,18})$/.test(generation) && BigInt(generation) <= BigInt('9223372036854775807'))
 return { observed: parsed.observed, until: parsed.until, projection: { generation, ...parsed.projection } }
}

export function parsePublicCatalogV1(raw: string, imageOrigin?: string) {
 const parsed = parseCatalog(raw, 1, imageOrigin)
 return parsed && { observed: parsed.observed, until: parsed.until, projection: parsed.projection }
}

type ParsedCatalog<T> = { observed: ReturnType<typeof instant>; until: ReturnType<typeof instant>; projection: T }
export type PublicCatalogProjection = NonNullable<ReturnType<typeof parsePublicCatalogV1>>['projection']
export type SnapshotProjection = NonNullable<ReturnType<typeof parseSnapshot>>['projection']
export type SnapshotLease<T = SnapshotProjection> = { projection: T; remaining: () => number }

export function readSnapshotLease(read: SnapshotReader | null, time = clock, imageOrigin?: string) {
 return readLease(read, time, (raw) => parseSnapshot(raw, imageOrigin), false)
}

export function readPublicCatalogLease(read: SnapshotReader | null, time = clock, imageOrigin?: string) {
 return readLease(read, time, (raw) => parsePublicCatalogV1(raw, imageOrigin), true)
}

async function readLease<T>(read: SnapshotReader | null, time: SnapshotClock, parse: (raw: string) => ParsedCatalog<T> | null, requireLaterObservation: boolean): Promise<SnapshotLease<T> | null> {
 if (!read) return null
 let timer: ReturnType<typeof setTimeout> | undefined
 try {
  const timeout = new Promise<null>((resolve) => { timer = setTimeout(resolve, READ_BUDGET, null) })
  const start = { wall: time.wall(), mono: time.mono() }
  let lastMono = start.mono
  const tick = () => {
   const wall = time.wall(), mono = time.mono()
   need(Number.isFinite(wall) && Number.isFinite(mono) && mono >= lastMono && Math.abs(wall - start.wall - (mono - start.mono)) <= CLOCK_TOLERANCE)
   lastMono = mono
   return { wall, mono }
  }
  const sample = async () => {
   const before = tick()
   const raw = await Promise.race([read(), timeout])
   const after = tick()
   need(raw !== null && after.mono - start.mono < READ_BUDGET)
   const parsed = parse(raw)
   need(parsed && parsed.observed.ms >= before.wall - CLOCK_TOLERANCE && parsed.observed.ms <= after.wall + CLOCK_TOLERANCE)
   return parsed
  }
  const first = await sample()
  const second = await sample()
  need((requireLaterObservation ? second.observed.us > first.observed.us : second.observed.us >= first.observed.us) && JSON.stringify(first.projection) === JSON.stringify(second.projection))
  const deadline = Math.min(first.until.ms, second.until.ms, first.observed.ms + MAX_TTL) - CLOCK_TOLERANCE
  const remaining = () => {
   try {
    const now = tick()
    return Math.max(0, Math.floor(deadline - Math.max(now.wall, start.wall + now.mono - start.mono)))
   } catch { return 0 }
  }
  return remaining() > 0 ? { projection: second.projection, remaining } : null
 } catch { return null } finally { clearTimeout(timer) }
}
