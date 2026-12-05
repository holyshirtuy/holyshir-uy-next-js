'use client'

import { useMemo, useState, type FormEvent } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import { ArrowDown, ArrowRight, ArrowUpRight } from 'lucide-react'
import { useSitePreferences } from './site-preferences'
import { Button } from './ui/button'
import { formatPrice, localeTags, type Message } from '@/lib/site-language'

type Collection = { id?: string | number; name?: string; slug?: string; description?: string; image_url?: string }
type Product = {
  id?: string | number; slug?: string; name?: string; title?: string; category?: string
  price?: number | string; currency?: string; image_url?: string; images?: string[] | string
  collection?: Collection | null
}
type Certificate = {
  code?: string; piece_number?: string | number; edition_size?: string | number; size?: string
  buyer_display_name?: string; purchased_at?: string; status?: string
  product?: Product | null; collection?: Collection | null
}

const coverImage = 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Gemini_Generated_Image_atraqoatraqoatra-7L9gHGp2XkUXigQEoNmv9wifxKzb6c.jpg'

class RequestError extends Error {
  constructor(readonly status: number) { super(`HTTP ${status}`) }
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init)
  if (!response.ok) throw new RequestError(response.status)
  return await response.json() as T
}

function productImage(product: Product) {
  const image = product.image_url ?? (Array.isArray(product.images) ? product.images[0] : product.images)
  return typeof image === 'string' && image ? image : coverImage
}

function CertificateLookup() {
  const { t, locale } = useSitePreferences()
  const [certificateCode, setCertificateCode] = useState('')
  const [pin, setPin] = useState('')
  const [certificate, setCertificate] = useState<Certificate | null>(null)
  const [verifyError, setVerifyError] = useState<Message | null>(null)
  const [isVerifying, setIsVerifying] = useState(false)

  async function verifyCertificate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsVerifying(true)
    setVerifyError(null)
    setCertificate(null)
    try {
      setCertificate(await fetchJson<Certificate>('/api/certificates/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: certificateCode.trim(), pin: pin.trim() }),
      }))
    } catch (error) {
      setVerifyError(error instanceof RequestError && error.status === 404 ? 'verifyNotFound' : 'verifyError')
    } finally {
      setIsVerifying(false)
    }
  }

  const status = certificate?.status
  const statusLabel = status === 'active' || status === 'revoked' ? t(status) : status ?? t('verified')

  return <section className="lookup-section editorial-container editorial-grid" id="verificar" aria-labelledby="lookup-title">
    <div className="lookup-intro">
      <p className="section-kicker"><span>02</span><span>{t('afterPurchase')}</span></p>
      <p className="eyebrow">{t('oneCode')}</p>
      <h2 id="lookup-title">{t('verifyFirst')}<br />{t('verifySecond')}</h2>
      <p className="lookup-description">{t('verifyIntro')}</p>
    </div>
    <div className="lookup-card">
      <p className="card-overline">{t('certificate')}</p>
      <h3>{t('verify')}</h3>
      <p>{t('verifyCopy')}</p>
      <form className="lookup-form" onSubmit={verifyCertificate}>
        <label htmlFor="certificate-code">{t('certificateCode')}</label>
        <div className="input-row">
          <input id="certificate-code" name="code" type="text" autoComplete="off" placeholder={t('codeExample')} value={certificateCode} onChange={(event) => setCertificateCode(event.target.value)} required maxLength={128} />
        </div>
        <label htmlFor="certificate-pin">{t('pin')}</label>
        <div className="input-row">
          <input id="certificate-pin" name="pin" type="password" inputMode="numeric" autoComplete="off" placeholder={t('pinHint')} value={pin} onChange={(event) => setPin(event.target.value)} maxLength={128} />
          <Button size="site-control" type="submit" aria-label={t('verify')} disabled={isVerifying}>
            <ArrowRight aria-hidden="true" />
          </Button>
        </div>
        <p className="form-notice" aria-live="polite" role={verifyError ? 'alert' : undefined}>{isVerifying ? t('checking') : verifyError ? t(verifyError) : ''}</p>
      </form>
      {certificate ? (
        <div className="certificate-result" aria-live="polite">
          <p className="certificate-status">{t('certificateResult')} · {statusLabel}</p>
          <h4>{certificate.product?.name ?? certificate.product?.title ?? t('pieceName')}</h4>
          {certificate.collection?.name ? <p>{certificate.collection.name}</p> : null}
          <dl>
            <div><dt>{t('code')}</dt><dd>{certificate.code}</dd></div>
            <div><dt>{t('piece')}</dt><dd>{certificate.piece_number ?? '—'} / {certificate.edition_size ?? '—'}</dd></div>
            <div><dt>{t('size')}</dt><dd>{certificate.size ?? '—'}</dd></div>
            <div><dt>{t('owner')}</dt><dd>{certificate.buyer_display_name ?? '—'}</dd></div>
            <div><dt>{t('acquired')}</dt><dd>{certificate.purchased_at ? new Date(certificate.purchased_at).toLocaleDateString(localeTags[locale]) : '—'}</dd></div>
          </dl>
        </div>
      ) : null}
    </div>
  </section>
}

export default function CatalogPage() {
  const { t, locale } = useSitePreferences()
  const [category, setCategory] = useState('')
  const [collection, setCollection] = useState('')
  const [sort, setSort] = useState('newest')

  const query = new URLSearchParams()
  if (category) query.set('category', category)
  if (collection) query.set('collection', collection)
  if (sort) query.set('sort', sort)
  const { data, error, isLoading } = useSWR<{ products: Product[] }>(`/api/products?${query.toString()}`, fetchJson)
  const products = data?.products ?? []
  const categories = useMemo(() => [...new Set(products.flatMap((product) => typeof product.category === 'string' ? [product.category] : []))], [products])
  const collections = useMemo(() => {
    const bySlug = new Map<string, Collection>()
    for (const product of products) {
      if (product.collection?.slug) bySlug.set(product.collection.slug, product.collection)
    }
    return [...bySlug.values()]
  }, [products])

  return <main>
    <section className="hero editorial-container" aria-labelledby="hero-title">
      <div className="hero-art" aria-hidden="true">
        <img className="brand-light" src="/hs-brand-light.svg" alt="" width="360" height="282" fetchPriority="high" />
        <img className="brand-dark" src="/hs-brand-dark.svg" alt="" width="360" height="282" />
      </div>
      <div className="hero-copy">
        <p className="eyebrow">HOLY SHIRT · EST. 2026</p>
        <h1 id="hero-title">{t('heroFirst')}<br />{t('heroSecond')}</h1>
        <p className="hero-tagline">{t('heroTag')}</p>
        <a className="hero-link" href="#catalogo">{t('explore')} <ArrowDown aria-hidden="true" /></a>
      </div>
      <span className="hero-index" aria-hidden="true">01 — 03</span>
    </section>

    <section className="catalog-section editorial-container" id="catalogo" aria-labelledby="catalog-title">
      <p className="section-kicker"><span>01</span><span>{t('catalog')}</span></p>
      <div className="catalog-content">
        <div>
          <p className="eyebrow">{t('wear')}</p>
          <h2 id="catalog-title">{t('less')}<br />{t('more')}</h2>
        </div>
        <p className="catalog-description">{t('catalogCopy')}</p>
      </div>

      <div className="catalog-filters" role="group" aria-label={t('filters')}>
        <label>{t('sort')}
          <select value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="newest">{t('newest')}</option>
            <option value="price_asc">{t('ascending')}</option>
            <option value="price_desc">{t('descending')}</option>
          </select>
        </label>
        <label>{t('category')}
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">{t('all')}</option>
            {categories.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <label>{t('collection')}
          <select value={collection} onChange={(event) => setCollection(event.target.value)}>
            <option value="">{t('all')}</option>
            {collections.map((value) => <option key={value.slug} value={value.slug}>{value.name ?? value.slug}</option>)}
          </select>
        </label>
      </div>

      {isLoading ? <p className="catalog-state" role="status">{t('loadingCatalog')}</p> : null}
      {error ? <p className="catalog-state catalog-error" role="alert">{t('catalogError')}</p> : null}
      {!isLoading && !error && products.length === 0 ? <p className="catalog-state">{t('catalogEmpty')}</p> : null}
      {products.length > 0 ? (
        <div className="product-grid">
          {products.map((product, index) => (
            <Link className="product-card" href={`/producto/${encodeURIComponent(product.slug ?? '')}`} key={product.id ?? product.slug ?? index}>
              <div className="product-card-image">
                <img src={productImage(product)} alt="" loading="lazy" />
                <span className="product-card-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                <span className="product-card-arrow" aria-hidden="true"><ArrowUpRight /></span>
              </div>
              <div className="product-card-copy">
                <div><h3>{product.name ?? product.title ?? t('product')}</h3><p>{product.collection?.name ?? product.category ?? 'Holy Shirt'}</p></div>
                {product.price !== undefined && product.price !== null ? <span>{formatPrice(product.price, product.currency ?? 'UYU', locale)}</span> : null}
              </div>
            </Link>
          ))}
        </div>
      ) : null}
      <div className="catalog-bottomline"><span>HOLY SHIRT — EST. 2026</span><span>{t('madeForYou')}</span></div>
    </section>

    <CertificateLookup />
  </main>
}
