import { useState } from 'react'
import { useSitePreferences } from './site-preferences'

export function ProductPhoto({ sources, alt, priority = false }: { sources: string[]; alt: string; priority?: boolean }) {
  return <ResilientPhoto key={JSON.stringify(sources)} sources={sources} alt={alt} priority={priority} />
}

function ResilientPhoto({ sources, alt, priority }: { sources: string[]; alt: string; priority: boolean }) {
  const { t } = useSitePreferences()
  const [index, setIndex] = useState(0)
  if (!sources[index]) return <div className="missing-product-photo">{t('imageUnavailable')}</div>
  const fail = () => setIndex((current) => current === index ? current + 1 : current)
  return <img key={sources[index]} src={sources[index]} alt={alt} loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined} decoding="async"
    ref={(image) => { if (image?.complete && (image.naturalWidth <= 1 || image.naturalHeight <= 1)) fail() }}
    onError={fail} onLoad={(event) => { if (event.currentTarget.naturalWidth <= 1 || event.currentTarget.naturalHeight <= 1) fail() }} />
}
