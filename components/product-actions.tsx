'use client'

import { useId, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { commerceStatus, offeredSizes, whatsappLink, type Product } from '@/lib/release'
import { cn } from '@/lib/utils'
import { Button, buttonVariants } from './ui/button'
import { useSitePreferences } from './site-preferences'

export function SizeSelector({ sizes, selected, onSelect, unavailable = [], disabled = false }: {
  sizes: string[]; selected: string; onSelect: (size: string) => void; unavailable?: string[]; disabled?: boolean
}) {
  const { t } = useSitePreferences()
  const group = useId()
  if (!sizes.length) return null
  return <fieldset className="store-size-selector" disabled={disabled} aria-label={t('offeredSize')}>
    <legend className="section-kicker font-mono">{t('sizeLabel')}</legend>
    <div>{sizes.map((size) => <label key={size}>
      <input className="sr-only" type="radio" name={group} value={size} checked={selected === size} disabled={unavailable.includes(size)} onChange={() => onSelect(size)} />
      <span>{size}</span>
    </label>)}</div>
  </fieldset>
}

export function WhatsAppCTA({ product, name, selected, requiresSize }: { product: Product; name: string; selected: string; requiresSize: boolean }) {
  const { t, locale } = useSitePreferences()
  const id = useId()
  const raw = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.trim() ?? ''
  const number = /^\+?[1-9]\d{7,14}$/.test(raw) ? raw.replace(/^\+/, '') : ''
  const status = commerceStatus(product)
  const blockers = [status === 'sold-out' ? t('soldOut') : status === 'unknown' ? t('commerceUnknown') : '', !number ? t('noNumber') : '', requiresSize && !selected ? t('chooseSize') : ''].filter(Boolean)
  const arrow = <ArrowUpRight aria-hidden="true" data-icon="inline-end" />
  return <div className="store-purchase">
    {blockers.length ? <Button size="site-control" className="campaign-cta" disabled aria-describedby={id}>{t('purchaseWhatsApp')}{arrow}</Button>
      : <a className={cn(buttonVariants({ size: 'site-control' }), 'campaign-cta')} href={`https://wa.me/${number}`} target="_blank" rel="noopener noreferrer" aria-describedby={id} onClick={(event) => {
        event.currentTarget.href = whatsappLink(number, { name, collection: product.collection?.name, size: selected, url: `${window.location.origin}${window.location.pathname}` }, locale)
      }}>{t('purchaseWhatsApp')}{arrow}</a>}
    <p id={id}>{blockers.length ? blockers.join(' ') : t('chatConfirmation')}</p>
  </div>
}

export function ProductActions({ product, name }: { product: Product; name: string }) {
  const { t } = useSitePreferences()
  const sizes = offeredSizes(product.sizes)
  const [selected, setSelected] = useState('')
  return <>
    <div className="store-size-actions">
      <SizeSelector sizes={sizes} selected={selected} onSelect={setSelected} disabled={commerceStatus(product) === 'sold-out'} />
      <a href="#guia-de-talles" className="editorial-text-link" onClick={() => {
        const guide = document.getElementById('guia-de-talles')
        if (guide instanceof HTMLDetailsElement) { guide.open = true; guide.querySelector('summary')?.focus() }
      }}>{t('sizeGuide')}<ArrowUpRight aria-hidden="true" /></a>
    </div>
    <WhatsAppCTA product={product} name={name} selected={sizes.includes(selected) ? selected : ''} requiresSize={sizes.length > 0} />
  </>
}
