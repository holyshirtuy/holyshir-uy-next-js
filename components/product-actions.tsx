'use client'

import { useId, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { commerceStatus, offeredSizes, type Product } from '@/lib/release'
import { Button } from './ui/button'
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

function WhatsAppCTA() {
  const { t } = useSitePreferences()
  const id = useId()
  return <div className="store-purchase">
    <Button type="button" size="site-control" className="campaign-cta" disabled aria-describedby={id}>
      {t('purchaseWhatsApp')}<ArrowUpRight aria-hidden="true" data-icon="inline-end" />
    </Button>
    <p id={id}>{t('commerceUnknown')}</p>
  </div>
}

export function ProductActions({ product }: { product: Product }) {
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
    <WhatsAppCTA />
  </>
}
