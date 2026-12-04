'use client'

import Link from 'next/link'
import useSWR from 'swr'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'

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
  collection?: { name?: string; slug?: string; description?: string } | null
  [key: string]: unknown
}

async function fetchProduct(url: string): Promise<{ product: Product }> {
  const response = await fetch(url)
  const payload = await response.json()
  if (!response.ok) throw new Error(payload.error ?? 'No se pudo cargar el producto.')
  return payload
}

function getImage(product: Product) {
  const image = product.image_url ?? (Array.isArray(product.images) ? product.images[0] : product.images)
  return typeof image === 'string' && image ? image : 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Gemini_Generated_Image_atraqoatraqoatra-7L9gHGp2XkUXigQEoNmv9wifxKzb6c.jpg'
}

export default function ProductDetailPage({ slug }: { slug: string }) {
  const { data, error, isLoading } = useSWR<{ product: Product }>(`/api/products/${encodeURIComponent(slug)}`, fetchProduct)
  const product = data?.product
  const name = product?.name ?? product?.title ?? 'Prenda Holy Shirt'
  const price = Number(product?.price)
  const currency = typeof product?.currency === 'string' ? product.currency : 'UYU'
  let formattedPrice = ''
  if (product?.price !== undefined && Number.isFinite(price)) {
    try { formattedPrice = new Intl.NumberFormat('es-UY', { style: 'currency', currency }).format(price) }
    catch { formattedPrice = `${currency} ${price.toLocaleString('es-UY')}` }
  }

  return (
    <div className="holy-shirt-site">
      <header className="site-header product-header">
        <Link className="wordmark" href="/" aria-label="Holy Shirt, inicio">
          <span className="wordmark-name">HOLY SHIRT</span>
          <span className="wordmark-caption font-mono">THE PIECE YOU DIDN&apos;T KNOW YOU NEEDED</span>
        </Link>
        <nav className="site-nav" aria-label="Navegación principal"><Link href="/#catalogo">Catálogo</Link><Link href="/#verificar">Verificar autenticidad</Link></nav>
      </header>

      <main className="product-detail-main">
        <Link className="product-back-link" href="/#catalogo"><ArrowLeft aria-hidden="true" /> Volver al catálogo</Link>
        {isLoading ? <p className="catalog-state" role="status">Cargando prenda…</p> : null}
        {error ? <div className="product-error" role="alert"><h1>Esta pieza no está disponible.</h1><p>{error.message}</p><Link href="/#catalogo">Volver al catálogo</Link></div> : null}
        {product ? (
          <article className="product-detail">
            <div className="product-detail-image"><img src={getImage(product)} alt={name} fetchPriority="high" /></div>
            <div className="product-detail-copy">
              <p className="eyebrow muted-eyebrow">{product.collection?.name ?? product.category ?? 'HOLY SHIRT'}</p>
              <h1>{name}</h1>
              {product.description ? <p className="product-detail-description">{product.description}</p> : null}
              {formattedPrice ? <p className="product-detail-price">{formattedPrice}</p> : null}
              <dl className="product-specs">
                {typeof product.category === 'string' ? <div><dt>Categoría</dt><dd>{product.category}</dd></div> : null}
                {typeof product.size === 'string' ? <div><dt>Talla</dt><dd>{product.size}</dd></div> : null}
                {typeof product.material === 'string' ? <div><dt>Material</dt><dd>{product.material}</dd></div> : null}
                {product.collection?.name ? <div><dt>Colección</dt><dd>{product.collection.name}</dd></div> : null}
              </dl>
              {product.collection?.slug ? <Link className="collection-link" href={`/?collection=${encodeURIComponent(product.collection.slug)}#catalogo`}>Ver colección <ArrowUpRight aria-hidden="true" /></Link> : null}
              <Link className="authenticity-link" href="/#verificar">Verificar autenticidad de una pieza</Link>
            </div>
          </article>
        ) : null}
      </main>
      <footer className="site-footer"><Link className="footer-wordmark" href="/">HOLY SHIRT<span>®</span></Link><p>THE PIECE YOU DIDN&apos;T KNOW YOU NEEDED</p><Link className="back-to-top" href="/#inicio">VOLVER ARRIBA ↑</Link></footer>
    </div>
  )
}
