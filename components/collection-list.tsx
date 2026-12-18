'use client'

import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Archive, CollectionEntry, ReadResult } from '@/lib/collections'
import { originalEdition } from '@/lib/release'
import { CampaignHero, SectionHeading } from './campaign-sections'
import { earlyAccessHref, EarlyAccessTeaser } from './early-access-form'
import { CertificateLookup } from './certificate-lookup'
import { ProductPhoto } from './product-photo'
import { useSitePreferences } from './site-preferences'

export function useEditorialCopy() {
 const { locale } = useSitePreferences()
 return (es: string, en: string) => locale === 'es' ? es : en
}

export function EditorialAction({ href, children, filled = false }: { href: string; children: ReactNode; filled?: boolean }) {
 return <Link prefetch={false} className={filled ? 'campaign-cta phase-action' : 'phase-action'} href={href}>{children}<ArrowUpRight aria-hidden="true" size={18} /></Link>
}

export function EditorialPhotos({ photos, name, className = '', priority = false }: { photos: string[]; name: string; className?: string; priority?: boolean }) {
 const { t } = useSitePreferences()
 return <div className={`phase-photos ${className}`} data-pair={photos.length > 1}>
  <div className="phase-image"><ProductPhoto sources={photos.slice(0, 1)} alt={`${name} — ${t('photo')} 1`} priority={priority} /></div>
  {photos.length > 1 && <div className="phase-image phase-photo-secondary"><ProductPhoto sources={photos.slice(1, 2)} alt={`${name} — ${t('photo')} 2`} /></div>}
 </div>
}

export function CollectionState({ status }: { status: 'loading' | 'error' | 'empty' | 'unknown' | 'missing' | 'archive-empty' | 'archive-unknown' }) {
 const l = useEditorialCopy()
 const copy = {
  loading: l('Cargando colecciones…', 'Loading collections…'),
  error: l('No pudimos consultar las colecciones. Volvé a intentarlo más tarde.', 'We could not load the collections. Try again later.'),
  empty: l('Todavía no hay colecciones públicas para mostrar.', 'There are no public collections to show yet.'),
  unknown: l('El estado comercial de esta colección no está confirmado.', 'The collection’s commercial status is not confirmed.'),
  missing: l('No encontramos esta colección.', 'We could not find this collection.'),
  'archive-empty': l('Por ahora no hay ediciones cerradas en el archivo público.', 'There are no closed editions in the public archive yet.'),
  'archive-unknown': l('El historial completo aún no está confirmado.', 'The complete archive has not been confirmed yet.'),
 }
 return <p className="phase-state" role={status === 'error' ? 'alert' : status === 'loading' ? 'status' : undefined}>{copy[status]}</p>
}

export function CollectionCard({ entry, variant = 'index' }: { entry: CollectionEntry; variant?: 'index' | 'archive' | 'between' }) {
 const l = useEditorialCopy()
 const closed = entry.status === 'closed'
 const archival = variant !== 'index' || closed
 const piece = entry.pieces.length === 1 ? entry.pieces[0] : undefined
 const edition = originalEdition(piece)
 const soldOut = piece?.status === 'sold-out' || (entry.pieces.length > 0 && entry.pieces.every((item) => item.status === 'sold-out'))
 const state = closed ? l('Edición cerrada', 'Closed edition') : archival ? l('Piezas agotadas', 'Sold-out pieces') : entry.status === 'upcoming' ? l('Próxima colección', 'Upcoming collection') : entry.status === 'available' ? l('Colección disponible', 'Available collection') : l('Disponibilidad sin confirmar', 'Availability unconfirmed')
 const href = `/colecciones/${encodeURIComponent(entry.slug)}${variant !== 'index' ? '?vista=archivo' : ''}`
 return <article className={`phase-card phase-card-${variant}`}>
  <EditorialPhotos photos={entry.photos} name={entry.name} />
  <div className="phase-card-copy">
   <p className="section-kicker font-mono">{state}</p><h2>{entry.name}</h2>
   {piece && variant !== 'between' && <p>{piece.name}</p>}
   {edition && <p lang="en">EDITION OF {edition} PIECES</p>}
   {archival && soldOut && variant !== 'between' && <span className="phase-badge">{l('Agotado', 'Sold out')}</span>}
   <EditorialAction href={href}>{variant === 'between' ? l('Ver colección', 'View collection') : l('Explorar colección', 'Explore collection')}</EditorialAction>
   {variant === 'between' && <Link className="editorial-text-link" href="/#verificar">{l('Comprobá la autenticidad de tu pieza', 'Check the authenticity of your piece')} <ArrowUpRight aria-hidden="true" /></Link>}
  </div>
 </article>
}

function ListIntro({ archive = false }: { archive?: boolean }) {
 const l = useEditorialCopy()
 const title = archive ? l('Archivo.', 'Archive.') : l('Colecciones.', 'Collections.')
 return <div className="phase-list-intro"><div><p className="section-kicker font-mono">HOLY SHIRT / {title.slice(0, -1)}</p><h1>{title}</h1></div>
 <p>{archive ? <>{l('Piezas de ediciones pasadas.', 'Pieces from past editions.')}<br />{l('Una vez agotadas, no vuelven.', 'Once they sell out, they don’t come back.')}</> : l('Las colecciones de HOLY SHIRT.', 'The collections of HOLY SHIRT.')}</p></div>
}

export function CollectionIndex({ result }: { result?: ReadResult<CollectionEntry[]> }) {
 const l = useEditorialCopy()
 const entries = result?.kind === 'ready' ? result.value.filter(({ status }) => status !== 'closed') : []
 return <main className="phase-list editorial-container"><ListIntro />
  <section className="phase-list-content" aria-label={l('Colecciones públicas', 'Public collections')}>
   <p className="section-kicker font-mono">01 / {l('Colecciones públicas', 'Public collections')}</p>
   {!result ? <CollectionState status="loading" /> : result.kind === 'error' ? <CollectionState status="error" /> : entries.length ? entries.map((entry) => <CollectionCard key={entry.slug} entry={entry} />) : <CollectionState status="empty" />}
  </section>
  <Link className="editorial-text-link" href="/archivo">{l('Explorar archivo', 'Explore archive')} <ArrowUpRight aria-hidden="true" /></Link>
 </main>
}

function ArchiveList({ result, between = false }: { result?: ReadResult<Archive>; between?: boolean }) {
 const l = useEditorialCopy()
 if (!result) return <CollectionState status="loading" />
 if (result.kind === 'error') return <CollectionState status="error" />
 const { entries, complete } = result.value
 return <>
  {entries.map((entry) => <CollectionCard key={entry.slug} entry={entry} variant={between ? 'between' : 'archive'} />)}
  {!complete ? <CollectionState status="archive-unknown" /> : !entries.length ? <CollectionState status="archive-empty" /> : null}
  {between && !entries.length && <Link className="editorial-text-link" href="/#verificar">{l('Comprobá la autenticidad de tu pieza', 'Check the authenticity of your piece')} <ArrowUpRight aria-hidden="true" /></Link>}
 </>
}

export function ArchivePage({ result }: { result?: ReadResult<Archive> }) {
 const l = useEditorialCopy()
 const { t } = useSitePreferences()
 return <main className="phase-list editorial-container"><ListIntro archive />
  <section className="phase-list-content" aria-label={l('Ediciones pasadas', 'Past editions')}>
   <p className="section-kicker font-mono">01 / {l('Colecciones agotadas', 'Sold-out collections')}</p><ArchiveList result={result} />
  </section>
  <div className="phase-closing"><h2>{l('Cada pieza tiene su momento.', 'Every piece has its moment.')}</h2>
   <div><Link className="editorial-text-link" href={earlyAccessHref}>{l('Acceso anticipado', 'Early access')} <ArrowUpRight aria-hidden="true" /></Link>
   <Link className="editorial-text-link" href="/certificado">{t('authenticity')} <ArrowUpRight aria-hidden="true" /></Link></div>
  </div>
 </main>
}

export function BetweenDropsHome({ archive, campaign = [] }: { archive: ReadResult<Archive>; campaign?: string[] }) {
 const l = useEditorialCopy()
 return <main className="phase-between">
  <CampaignHero variant="between" kicker="HOLY SHIRT / BETWEEN DROPS" title={<span lang="en">WHAT’S<br />NEXT?</span>}
   tagline={<>{l('Ahora no hay piezas disponibles.', 'No pieces are available right now.')}<br />{l('Lo próximo llegará a su tiempo.', 'The next release will come in its own time.')}</>}
   media={<EditorialPhotos className="phase-hero-photos" photos={campaign} name="Holy Shirt" priority />}
   cta={{ href: earlyAccessHref, label: l('Acceso anticipado', 'Early access') }}
   actions={<Link className="editorial-text-link" href="/archivo">{l('Explorar archivo', 'Explore archive')} <ArrowUpRight aria-hidden="true" /></Link>} />
  <section className="phase-between-archive editorial-container" id="catalogo" aria-labelledby="between-archive-title">
   <SectionHeading id="between-archive-title" kicker={l('01 / El archivo', '01 / The archive')} title={l('Lo que fue.', 'What came before.')} action={<Link className="editorial-text-link phase-between-archive-link" href="/archivo">{l('Ver archivo', 'View archive')}</Link>} />
   <ArchiveList result={archive} between />
  </section>
  <CertificateLookup />
  <EarlyAccessTeaser />
 </main>
}
