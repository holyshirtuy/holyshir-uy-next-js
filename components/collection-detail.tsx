'use client'

import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import type { ManualLaunch } from '@/lib/manual-launch'
import type { CollectionEntry } from '@/lib/collections'
import { originalEdition } from '@/lib/release'
import { CampaignHero, EditorialSection } from './campaign-sections'
import { CollectionState, EditorialPhotos, useEditorialCopy } from './collection-list'
import { FeaturedProduct, ProductGrid } from './release-products'

export function CollectionDetail({ entry, archival = false, manual }: { entry: CollectionEntry; archival?: boolean; manual?: ManualLaunch }) {
 const l = useEditorialCopy()
 const closed = archival || entry.status === 'closed'
 const single = entry.pieces.length === 1 ? entry.pieces[0] : undefined
 const edition = originalEdition(single)
 const editorial = (product: typeof entry.pieces[number]) => ({
  status: manual ? (manual.mode === 'preview' ? l('Vista previa; consultas cerradas', 'Preview; enquiries closed') : l('Disponibilidad a confirmar por WhatsApp', 'Availability to be confirmed on WhatsApp')) : product.status === 'sold-out' ? l('Agotada', 'Sold out') : closed ? l('Pieza de archivo', 'Archive piece') : product.status === 'upcoming' ? l('Próximamente', 'Upcoming') : product.status === 'available' && entry.status === 'available' ? l('Disponible', 'Available') : l('Disponibilidad sin confirmar', 'Availability unconfirmed'),
  sellable: !manual && !closed && entry.status === 'available' && product.status === 'available',
  showDetails: !!manual && !closed,
 })
 return <main className="phase-detail">
  <CampaignHero variant="collection" kicker={`${l('COLECCIONES', 'COLLECTIONS')} / ${entry.slug === 'drop-001' ? '001' : entry.name}`} title={entry.name}
   tagline={<span lang="en">THE PIECE YOU DIDN’T<br />KNOW YOU NEEDED.</span>}
   edition={edition ? `EDITION OF ${edition} PIECES` : undefined}
   media={<EditorialPhotos className="phase-hero-photos" photos={entry.photos} name={entry.name} priority />}
   cta={entry.pieces.length ? { href: '#piezas', label: closed ? l('Ver las piezas', 'View the pieces') : l('Descubrir la pieza', 'Discover the piece') } : undefined} />
  <EditorialSection variant="collection" kicker={l('01 / La colección', '01 / The collection')} title={entry.slug === 'drop-001' ? l('El comienzo.', 'The beginning.') : l('La colección.', 'The collection.')} description={entry.description} />
  <section className="phase-detail-pieces editorial-container" id="piezas" aria-labelledby="phase-pieces-title">
   <h2 id="phase-pieces-title" className="sr-only">{l('Piezas de la colección', 'Collection pieces')}</h2>
   {!manual && !closed && entry.status === 'unknown' && <CollectionState status="unknown" />}
   {closed && <p className="section-kicker font-mono phase-detail-status">{entry.status === 'closed' ? l('Edición cerrada', 'Closed edition') : l('Piezas agotadas', 'Sold-out pieces')}</p>}
   {!entry.pieces.length ? <p className="phase-state">{l('No hay piezas públicas para mostrar en esta colección.', 'There are no public pieces to show in this collection.')}</p> : single ? <FeaturedProduct product={single} editorial={editorial(single)} /> : <ProductGrid products={entry.pieces} editorial={(piece) => editorial(piece as typeof entry.pieces[number])} />}
   <Link className="editorial-text-link" href={closed ? '/archivo' : '/colecciones'}>{closed ? l('Volver al archivo', 'Back to archive') : l('Ver todas las colecciones', 'View all collections')} <ArrowUpRight aria-hidden="true" /></Link>
  </section>
 </main>
}

export function CollectionDetailState({ status }: { status: 'loading' | 'error' | 'missing' }) {
 const l = useEditorialCopy()
 return <main className="phase-list editorial-container"><div className="phase-list-intro"><h1>{l('Colecciones.', 'Collections.')}</h1></div>
  <CollectionState status={status} /><Link className="editorial-text-link" href="/colecciones">{l('Ver todas las colecciones', 'View all collections')} <ArrowUpRight aria-hidden="true" /></Link>
 </main>
}
