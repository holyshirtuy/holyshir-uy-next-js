'use client'

import { useState } from 'react'
import type { StaticImageData } from 'next/image'
import { imageSources, type Product } from '@/lib/release'
import { CampaignPhoto, type CampaignMedia } from './campaign-sections'
import { ProductPhoto } from './product-photo'
import { useSitePreferences } from './site-preferences'

type Frame = { source: string | StaticImageData; alt: string }
export function usesConcept(product: Product, media?: CampaignMedia) {
  return !!media && product.slug === 'remera-oversize-drop-001'
}

function FrameImage({ frame, thumbnail = false, priority = false }: { frame?: Frame; thumbnail?: boolean; priority?: boolean }) {
  const alt = thumbnail ? '' : frame?.alt ?? ''
  if (!frame || typeof frame.source === 'string') return <ProductPhoto sources={frame ? [frame.source as string] : []} alt={alt} priority={priority} />
  return <CampaignPhoto photo={{ src: frame.source, alt }} sizes={thumbnail ? '90px' : '(min-width: 64rem) 54vw, 100vw'} priority={priority} />
}

export function ProductGallery({ product, media, mode, name }: { product: Product; media?: CampaignMedia; mode: 'catalog' | 'detail' | 'card'; name: string }) {
  const { t } = useSitePreferences()
  const [selected, select] = useState(0)
  const concept = usesConcept(product, media)
  const labels = [t('frontPhoto'), t('flatPhoto'), t('backPhoto'), t('detailPhoto')]
  const frames: Frame[] = concept && media
    ? [media.front, media.productFront, media.back, media.detail].map((source, i) => ({ source, alt: `${name} — ${labels[i]}` }))
    : imageSources(product).map((source, i) => ({ source, alt: `${name} — ${t('photo')} ${i + 1}` }))
  const views = mode === 'detail' ? frames : frames.slice(0, 2)
  const index = Math.min(selected, Math.max(0, views.length - 1))
  const next = (index + 1) % Math.max(views.length, 1)
  const position = `${String(index + 1).padStart(2, '0')} / ${String(views.length).padStart(2, '0')}`
  const desktop = concept && mode === 'detail' ? [views[0], views[2], views[1], views[3]] : views
  const catalogViews = views.length > 1 ? [views[index], views[next]] : views.length ? views : [undefined]

  return <div className={`store-gallery store-gallery-${mode}`} aria-label={t('gallery')} role="group">
    <div className="store-gallery-mobile">
      <div className="store-frame store-frame-active">
        <FrameImage frame={views[index]} priority={mode !== 'card'} />
        {mode === 'card' && views.length > 1 && <div className="store-hover-photo" aria-hidden="true"><FrameImage frame={views[next]} thumbnail /></div>}
        {mode !== 'detail' && views.length > 1 && <button className="store-gallery-peek" type="button" aria-label={`${t('switchView')}: ${views[next].alt}`} onClick={() => select(next)}><FrameImage frame={views[next]} thumbnail /></button>}
      </div>
      {views.length > 1 && <div className="store-gallery-controls">
        {mode === 'detail' && <div className="store-thumbnails" onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
          event.preventDefault()
          const target = event.target as HTMLElement
          const buttons = Array.from(event.currentTarget.querySelectorAll('button'))
          const current = buttons.findIndex((button) => button === target)
          const nextIndex = (current + (event.key === 'ArrowRight' ? 1 : -1) + views.length) % views.length
          select(nextIndex)
          buttons[nextIndex]?.focus()
        }}>{views.map((frame, i) => <button type="button" key={i} aria-label={frame.alt} aria-pressed={index === i} onClick={() => select(i)}><FrameImage frame={frame} thumbnail /></button>)}</div>}
        <span className="font-mono" role="status">{position}</span>
        {mode !== 'detail' && <button type="button" className="font-mono" onClick={() => select(next)}>{t('switchView')} <span aria-hidden="true">→</span></button>}
      </div>}
    </div>
    {mode !== 'card' && <div className="store-gallery-desktop" data-images={views.length}>
      {(mode === 'detail' && desktop.length ? desktop : catalogViews).map((frame, i) => <figure key={i}>
        <div className="store-frame"><FrameImage frame={frame} priority={i === 0} />
          {mode === 'catalog' && i === 0 && views.length > 1 && <div className="store-hover-photo" aria-hidden="true"><FrameImage frame={views[next]} thumbnail /></div>}
        </div>
        {mode === 'catalog' && frame && <figcaption className="font-mono">{i === 0 ? '01' : '02'} / {concept ? frame === views[0] ? t('lifestyle') : t('productPhoto') : t('photo')}</figcaption>}
      </figure>)}
      {mode === 'catalog' && views.length > 1 && <button type="button" className="store-desktop-switch font-mono" onClick={() => select(next)}>{t('switchView')} <span aria-hidden="true">→</span></button>}
    </div>}
    {concept && <p className="provisional-note store-concept">{t('conceptPhoto')}</p>}
  </div>
}
