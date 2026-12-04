'use client'

import { useMemo, useState, type FormEvent } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import { ArrowDown, ArrowRight, ArrowUpRight } from 'lucide-react'

type Collection = { id?: string | number; name?: string; slug?: string; description?: string; image_url?: string }
type Product = {
  id?: string | number
  slug?: string
  name?: string
  title?: string
  description?: string
  category?: string
  price?: number | string
  currency?: string
  image_url?: string
  images?: string[] | string
  size?: string
  material?: string
  collection?: Collection | null
  [key: string]: unknown
}
type Certificate = {
  code?: string
  piece_number?: string | number
  edition_size?: string | number
  size?: string
  buyer_display_name?: string
  purchased_at?: string
  status?: string
  product?: Product | null
  collection?: Collection | null
}

const coverImage = 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Gemini_Generated_Image_atraqoatraqoatra-7L9gHGp2XkUXigQEoNmv9wifxKzb6c.jpg'

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init)
  const payload = await response.json()
  if (!response.ok) throw new Error(payload.error ?? 'No se pudo completar la solicitud.')
  return payload as T
}

function productImage(product: Product) {
  const image = product.image_url ?? (Array.isArray(product.images) ? product.images[0] : product.images)
  return typeof image === 'string' && image ? image : coverImage
}

function productName(product: Product) {
  return product.name ?? product.title ?? 'Prenda Holy Shirt'
}

function formatPrice(price: number | string, currency: string) {
  const amount = Number(price)
  if (!Number.isFinite(amount)) return String(price)
  try {
    return new Intl.NumberFormat('es-UY', { style: 'currency', currency }).format(amount)
  } catch {
    return `${currency} ${amount.toLocaleString('es-UY')}`
  }
}

export default function CatalogPage() {
  const [category, setCategory] = useState('')
  const [collection, setCollection] = useState('')
  const [sort, setSort] = useState('newest')
  const [certificateCode, setCertificateCode] = useState('')
  const [pin, setPin] = useState('')
  const [certificate, setCertificate] = useState<Certificate | null>(null)
  const [verifyError, setVerifyError] = useState('')
  const [isVerifying, setIsVerifying] = useState(false)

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

  async function verifyCertificate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsVerifying(true)
    setVerifyError('')
    setCertificate(null)
    try {
      const result = await fetchJson<Certificate>('/api/certificates/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: certificateCode.trim(), pin: pin.trim() }),
      })
      setCertificate(result)
    } catch (verificationError) {
      setVerifyError(verificationError instanceof Error ? verificationError.message : 'No se pudo verificar el certificado.')
    } finally {
      setIsVerifying(false)
    }
  }

  return (
    <div className="holy-shirt-site">
      <header className="site-header">
        <Link className="wordmark" href="/" aria-label="Holy Shirt, inicio">
          <span className="wordmark-name">HOLY SHIRT</span>
          <span className="wordmark-caption font-mono">THE PIECE YOU DIDN&apos;T KNOW YOU NEEDED</span>
        </Link>
        <nav className="site-nav" aria-label="Navegación principal">
          <a href="#catalogo">Catálogo</a>
          <a href="#verificar">Verificar autenticidad</a>
        </nav>
      </header>

      <main>
        <section className="hero" id="inicio" aria-labelledby="hero-title">
          <div className="hero-art" aria-hidden="true"><img src={coverImage} alt="" fetchPriority="high" /></div>
          <div className="hero-copy">
            <p className="eyebrow">HOLY SHIRT · EST. 2026</p>
            <h1 id="hero-title">Vístete<br /><span>a tu manera.</span></h1>
            <p className="hero-tagline">PIEZAS CON IDENTIDAD. HECHAS PARA SER TUYAS.</p>
            <a className="hero-link" href="#catalogo">Explorar catálogo <ArrowDown aria-hidden="true" /></a>
          </div>
          <span className="hero-index" aria-hidden="true">01 — 03</span>
        </section>

        <section className="catalog-section live-catalog" id="catalogo" aria-labelledby="catalog-title">
          <div className="section-kicker"><span>01</span><span>EL CATÁLOGO</span></div>
          <div className="catalog-content">
            <div>
              <p className="eyebrow muted-eyebrow">VISTE A TU MANERA</p>
              <h2 id="catalog-title">Menos ruido.<br /><span>Más identidad.</span></h2>
            </div>
            <p className="catalog-note catalog-description">Descubre prendas creadas para convertirse en tus favoritas. Cada pieza tiene su propia historia.</p>
          </div>

          <div className="catalog-filters" aria-label="Filtros de catálogo">
            <label>Ordenar por
              <select value={sort} onChange={(event) => setSort(event.target.value)}>
                <option value="newest">Más recientes</option>
                <option value="price_asc">Menor precio</option>
                <option value="price_desc">Mayor precio</option>
              </select>
            </label>
            <label>Categoría
              <select value={category} onChange={(event) => setCategory(event.target.value)}>
                <option value="">Todas</option>
                {categories.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <label>Colección
              <select value={collection} onChange={(event) => setCollection(event.target.value)}>
                <option value="">Todas</option>
                {collections.map((value) => <option key={value.slug} value={value.slug}>{value.name ?? value.slug}</option>)}
              </select>
            </label>
          </div>

          {isLoading ? <p className="catalog-state" role="status">Cargando prendas…</p> : null}
          {error ? <p className="catalog-state catalog-error" role="alert">No pudimos cargar el catálogo. Inténtalo de nuevo más tarde.</p> : null}
          {!isLoading && !error && products.length === 0 ? <p className="catalog-state">No hay prendas disponibles con estos filtros.</p> : null}
          {products.length > 0 ? (
            <div className="product-grid">
              {products.map((product, index) => (
                <Link className="product-card" href={`/producto/${encodeURIComponent(product.slug ?? '')}`} key={product.id ?? product.slug ?? index}>
                  <div className="product-card-image">
                    <img src={productImage(product)} alt={product.name ?? product.title ?? 'Prenda de la colección Holy Shirt'} loading="lazy" />
                    <span className="product-card-index">{String(index + 1).padStart(2, '0')}</span>
                    <span className="product-card-arrow" aria-hidden="true"><ArrowUpRight /></span>
                  </div>
                  <div className="product-card-copy">
                    <div><h3>{productName(product)}</h3><p>{product.collection?.name ?? product.category ?? 'Holy Shirt'}</p></div>
                    {product.price !== undefined && product.price !== null ? <span>{formatPrice(product.price, product.currency ?? 'UYU')}</span> : null}
                  </div>
                </Link>
              ))}
            </div>
          ) : null}
          <div className="catalog-bottomline"><span>HOLY SHIRT — EST. 2026</span><span>HECHO PARA SER TUYO</span></div>
        </section>

        <section className="lookup-section authenticity-section" id="verificar" aria-labelledby="lookup-title">
          <div className="lookup-intro">
            <div className="section-kicker"><span>02</span><span>DESPUÉS DE LA COMPRA</span></div>
            <p className="eyebrow muted-eyebrow">TU PRENDA, A UN CÓDIGO DE DISTANCIA</p>
            <h2 id="lookup-title">Verifica<br />su origen.</h2>
            <p className="lookup-description">Confirma la autenticidad de tu pieza con el código y PIN que recibiste con tu compra.</p>
          </div>
          <div className="lookup-card">
            <span className="card-overline">CERTIFICADO DIGITAL</span>
            <h3>Verificar autenticidad</h3>
            <p>Ingresa los datos de tu certificado para consultar la edición y los detalles de tu prenda.</p>
            <form className="lookup-form" onSubmit={verifyCertificate}>
              <label htmlFor="certificate-code">Código del certificado</label>
              <div className="input-row">
                <input id="certificate-code" name="code" type="text" autoComplete="off" placeholder="Ej. HS-2048" value={certificateCode} onChange={(event) => setCertificateCode(event.target.value)} required maxLength={128} />
              </div>
              <label htmlFor="certificate-pin">PIN de verificación</label>
              <div className="input-row">
                <input id="certificate-pin" name="pin" type="password" inputMode="numeric" autoComplete="off" placeholder="Ingresa tu PIN" value={pin} onChange={(event) => setPin(event.target.value)} maxLength={128} />
                <button type="submit" aria-label="Verificar certificado" disabled={isVerifying}>
                  <ArrowRight aria-hidden="true" />
                </button>
              </div>
              <span className="form-help">Tus datos de contacto no se muestran en la consulta.</span>
              <p className="form-notice" aria-live="polite" role={verifyError ? 'alert' : undefined}>{isVerifying ? 'Verificando certificado…' : verifyError}</p>
            </form>
            {certificate ? (
              <div className="certificate-result" aria-live="polite">
                <p className="certificate-status">CERTIFICADO {certificate.status ?? 'VERIFICADO'}</p>
                <h4>{certificate.product?.name ?? certificate.product?.title ?? 'Pieza Holy Shirt'}</h4>
                {certificate.collection?.name ? <p>{certificate.collection.name}</p> : null}
                <dl>
                  <div><dt>Código</dt><dd>{certificate.code}</dd></div>
                  <div><dt>Pieza</dt><dd>{certificate.piece_number ?? '—'} / {certificate.edition_size ?? '—'}</dd></div>
                  <div><dt>Talla</dt><dd>{certificate.size ?? '—'}</dd></div>
                  <div><dt>Propietario</dt><dd>{certificate.buyer_display_name ?? '—'}</dd></div>
                  <div><dt>Adquirida</dt><dd>{certificate.purchased_at ? new Date(certificate.purchased_at).toLocaleDateString('es-UY') : '—'}</dd></div>
                </dl>
              </div>
            ) : null}
            <span className="card-stamp" aria-hidden="true">HS<br />01</span>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <Link className="footer-wordmark" href="/">HOLY SHIRT<span>®</span></Link>
        <p>THE PIECE YOU DIDN&apos;T KNOW YOU NEEDED</p>
        <a className="back-to-top" href="#inicio">VOLVER ARRIBA ↑</a>
      </footer>
    </div>
  )
}
