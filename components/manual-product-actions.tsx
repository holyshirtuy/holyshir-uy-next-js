'use client'

import { useId, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { manualWhatsApp, type ManualLaunch } from '@/lib/manual-launch'
import { SizeSelector } from './product-actions'
import { Button, buttonVariants } from './ui/button'
import { useSitePreferences } from './site-preferences'
import { cn } from '@/lib/utils'

export function ManualProductActions({ launch, sizes }: { launch: ManualLaunch; sizes: string[] }) {
 const { t, locale } = useSitePreferences()
 const [selected, setSelected] = useState('')
 const hint = useId()
 const href = manualWhatsApp(launch, selected, locale)
 return <>
  <div className="store-size-actions">
   <SizeSelector sizes={sizes} selected={selected} onSelect={setSelected} />
   <a href="#guia-de-talles" className="editorial-text-link" onClick={() => {
    const guide = document.getElementById('guia-de-talles')
    if (guide instanceof HTMLDetailsElement) { guide.open = true; guide.querySelector('summary')?.focus() }
   }}>{t('sizeGuide')}<ArrowUpRight aria-hidden="true" /></a>
  </div>
  <div className="store-purchase">
   {href ? <a href={href} className={cn(buttonVariants({ size: 'site-control' }), 'campaign-cta')} aria-describedby={hint} rel="noreferrer">{t('manualConsult')}<ArrowUpRight aria-hidden="true" data-icon="inline-end" /></a>
    : <Button type="button" size="site-control" className="campaign-cta" disabled aria-describedby={hint}>{t('manualConsult')}<ArrowUpRight aria-hidden="true" data-icon="inline-end" /></Button>}
   <p id={hint}>{launch.mode === 'preview' ? t('manualPreview') : !selected ? t('chooseSize') + ' ' + t('manualConfirmation') : t('manualConfirmation')}</p>
  </div>
 </>
}
