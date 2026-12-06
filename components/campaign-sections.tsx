import Image, { type StaticImageData } from 'next/image'
import { ArrowUpRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button, buttonVariants } from './ui/button'
import { useSitePreferences } from './site-preferences'
import { cn } from '@/lib/utils'

export type CampaignMedia = Record<'front' | 'back' | 'story' | 'detail' | 'productFront' | 'productBack', StaticImageData>
type Photograph = { src: StaticImageData; alt: string }

export function SectionHeading({ id, kicker, title, action }: { id: string; kicker: string; title: ReactNode; action?: ReactNode }) {
  return <div className="section-heading">
    <div><p className="section-kicker font-mono" lang="en">{kicker}</p><h2 id={id}>{title}</h2></div>
    {action}
  </div>
}

export function CampaignPhoto({ photo, sizes, priority = false }: { photo: Photograph; sizes: string; priority?: boolean }) {
  return <Image src={photo.src} alt={photo.alt} fill sizes={sizes} loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined} />
}

export function CampaignHero({ title, tagline, kicker, edition, photos, cta, media, actions, variant }: {
  title: ReactNode; tagline: ReactNode; kicker: string; edition?: string; photos?: [Photograph, Photograph]; cta?: { href: string; label: string }; media?: ReactNode; actions?: ReactNode; variant?: 'collection' | 'between'
}) {
  return <section className={cn('campaign-hero', (media || photos) && 'has-campaign-media', variant && 'phase-hero', variant === 'between' && 'phase-hero-between')} aria-labelledby="hero-title">
    {media ?? (photos && <div className="hero-photos">
      <div><CampaignPhoto photo={photos[0]} sizes="(min-width: 768px) 29vw, 100vw" priority /></div>
      <div className="hero-secondary"><CampaignPhoto photo={photos[1]} sizes="(min-width: 768px) 29vw, 1px" /></div>
    </div>)}
    <div className="campaign-copy">
      <p className="section-kicker font-mono" lang={variant ? undefined : 'en'}>{kicker}</p>
      <h1 id="hero-title">{title}</h1>
      <p className="campaign-tagline" lang={variant ? undefined : 'en'}>{tagline}</p>
      {variant && edition && <p className="edition-note font-mono" lang="en">{edition}</p>}
      {cta && <a className={cn(buttonVariants({ size: 'site-control' }), 'campaign-cta')} href={cta.href}>{cta.label}<ArrowUpRight aria-hidden="true" data-icon="inline-end" /></a>}
      {actions}
      {!variant && edition && <p className="edition-note font-mono" lang="en">{edition}</p>}
    </div>
  </section>
}

export function EditorialSection({ title, description, photos, cta, variant, kicker }: { title: string; description?: string | null; photos?: [Photograph, Photograph]; cta?: { href: string; label: string }; variant?: 'collection'; kicker?: string }) {
  if (variant === 'collection') return <section className="phase-story editorial-container" aria-labelledby="story-title">
    <SectionHeading id="story-title" kicker={kicker ?? ''} title={title} />
    {description && <p>{description}</p>}
  </section>
  return <section id="historia" className={cn('editorial-story', photos && 'has-campaign-media')} aria-labelledby="story-title">
    {photos && <div className="story-photos">
      <div><CampaignPhoto photo={photos[0]} sizes="(min-width: 768px) 34vw, 100vw" /></div>
      <div className="story-secondary"><CampaignPhoto photo={photos[1]} sizes="(min-width: 768px) 27vw, 1px" /></div>
    </div>}
    <div className="story-copy">
      <SectionHeading id="story-title" kicker="02 / BEHIND THE PIECE" title={title} />
      <p>{description}</p>
      {cta && <a className="editorial-text-link" href={cta.href}>{cta.label} <ArrowUpRight aria-hidden="true" /></a>}
    </div>
  </section>
}

export function EarlyAccessForm({ id }: { id?: string } = {}) {
  const { t } = useSitePreferences()
  return <section id={id} className="early-access editorial-container" aria-labelledby="early-title">
    <div>
      <SectionHeading id="early-title" kicker="04 / NEXT RELEASE" title={<span lang="en">BE THERE FIRST.</span>} />
      <p>{t('earlyCopy')}</p>
    </div>
    <form className="early-form" aria-describedby="early-note" onSubmit={(event) => event.preventDefault()}>
      <div className="early-controls">
        <label className="sr-only" htmlFor="early-email">{t('email')}</label>
        <input disabled id="early-email" type="email" placeholder={t('email')} />
        <Button disabled type="button" size="site-control" className="campaign-cta">{t('signUp')}<ArrowUpRight aria-hidden="true" data-icon="inline-end" /></Button>
      </div>
      <p id="early-note" className="provisional-note">{t('earlyPending')}</p>
    </form>
  </section>
}
