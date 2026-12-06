export type Locale = 'es' | 'en'
export type Theme = 'light' | 'dark' | 'system'

export const localeCookie = 'hs_locale'
export const themeCookie = 'hs_theme'
export const localeTags = { es: 'es-UY', en: 'en-US' } as const
export const navigation = [
  { id: 'catalog', href: '/#catalogo' },
  { id: 'story', href: '/#historia' },
  { id: 'authenticity', href: '/#verificar' },
] as const

const copy = {
  home: ['Inicio', 'Home'], nav: ['Navegación principal', 'Main navigation'], menu: ['Menú', 'Menu'],
  catalog: ['Catálogo', 'Catalog'], story: ['Historia', 'Story'], exploreCollection: ['Explorar la colección', 'Explore the collection'], authenticity: ['Autenticidad', 'Authenticity'], top: ['Volver arriba', 'Back to top'],
  language: ['Idioma', 'Language'], theme: ['Tema', 'Theme'], light: ['Claro', 'Light'], dark: ['Oscuro', 'Dark'], system: ['Sistema', 'System'],
  discoverDrop: ['Descubrir el drop', 'Discover the drop'], release: ['El drop.', 'The drop.'], viewCatalog: ['Ver catálogo', 'View catalog'],
  viewPiece: ['Ver prenda', 'View piece'], storyTitle: ['Todo empezó con un sueño.', 'It all started with a dream.'], storyCopy: ['Conocé el origen de HOLY SHIRT.', 'Discover the origins of HOLY SHIRT.'],
  earlyCopy: ['Recibí novedades y acceso anticipado.', 'Get news and early access.'], email: ['Tu correo electrónico', 'Your email address'], signUp: ['Registrarme', 'Sign up'],
  earlyPending: ['El registro aún no está habilitado.', 'Sign-up is not open yet.'], verifyPaused: ['La verificación no está habilitada en esta vista.', 'Verification is not enabled in this view.'],
  imageUnavailable: ['Imagen no disponible', 'Image unavailable'], conceptPhoto: ['Fotos conceptuales para esta vista previa.', 'Concept photography for this preview.'],
  frontPhoto: ['Vista frontal', 'Front view'], backPhoto: ['Vista posterior', 'Back view'], storyPhoto: ['Modelo sentado con la remera de la colección', 'Seated model wearing the collection tee'], detailPhoto: ['Detalle del isotipo sobre la remera', 'Close-up of the emblem on the tee'],
  releaseEmpty: ['No hay prendas para mostrar en este drop.', 'There are no pieces to show in this drop.'],
  filters: ['Filtros de catálogo', 'Catalog filters'], sort: ['Ordenar por', 'Sort by'], newest: ['Más recientes', 'Newest'], ascending: ['Menor precio', 'Lowest price'], descending: ['Mayor precio', 'Highest price'],
  category: ['Categoría', 'Category'], collection: ['Colección', 'Collection'], all: ['Todas', 'All'], material: ['Material', 'Material'],
  loadingCatalog: ['Cargando prendas…', 'Loading pieces…'], catalogError: ['No pudimos cargar el catálogo. Inténtalo de nuevo más tarde.', 'We could not load the catalog. Try again later.'],
  catalogEmpty: ['No hay prendas disponibles con estos filtros.', 'No pieces match these filters.'], madeForYou: ['Hecho para ser tuyo', 'Made to be yours'],
  product: ['Prenda Holy Shirt', 'Holy Shirt garment'], piece: ['Pieza', 'Piece'], pieceName: ['Pieza Holy Shirt', 'Holy Shirt piece'],
  afterPurchase: ['Después de la compra', 'After purchase'], oneCode: ['Tu prenda, a un código de distancia', 'Your piece is one code away'],
  verifyFirst: ['Verificá', 'Verify'], verifySecond: ['su origen.', 'its origin.'],
  verifyStory: ['Cada pieza tiene su propia historia.', 'Every piece has its own story.'],
  verifyIntro: ['Comprobá la autenticidad de tu pieza.', 'Check the authenticity of your piece.'],
  certificate: ['Certificado digital', 'Digital certificate'], verify: ['Verificar autenticidad', 'Verify authenticity'],
  verifyCopy: ['Ingresa los datos de tu certificado para consultar la edición y los detalles de tu prenda.', 'Enter your certificate details to look up the edition and details of your piece.'],
  certificateCode: ['Código de certificado', 'Certificate code'], codeExample: ['Ingresá tu código', 'Enter your code'], pin: ['PIN (si corresponde)', 'PIN (if applicable)'], pinHint: ['Ingresá tu PIN', 'Enter your PIN'],
  checking: ['Verificando certificado…', 'Checking certificate…'], verifyError: ['No se pudo verificar el certificado.', 'The certificate could not be verified.'],
  verifyNotFound: ['No encontramos el certificado o el PIN no coincide.', 'The certificate was not found or the PIN does not match.'],
  certificateResult: ['Certificado', 'Certificate'], verified: ['Verificado', 'Verified'], active: ['Activo', 'Active'], revoked: ['Revocado', 'Revoked'], code: ['Código', 'Code'], size: ['Talla', 'Size'], owner: ['Propietario', 'Owner'], acquired: ['Adquirida', 'Purchased'],
  back: ['Volver al catálogo', 'Back to catalog'], loadingProduct: ['Cargando prenda…', 'Loading piece…'], productUnavailable: ['Esta pieza no está disponible.', 'This piece is not available.'],
  productError: ['No se pudo cargar la información de la prenda.', 'The piece details could not be loaded.'], viewCollection: ['Ver colección', 'View collection'], verifyPiece: ['Verificar autenticidad de una pieza', 'Verify a piece’s authenticity'],
} as const

export type Message = keyof typeof copy
export function message(locale: Locale, key: Message) { return copy[key][locale === 'en' ? 1 : 0] }

export function formatPrice(price: number | string, currency: string, locale: Locale, showCurrencyCode = false) {
  const amount = Number(price)
  if (!Number.isFinite(amount)) return ''
  const tag = localeTags[locale]
  try {
    const value = new Intl.NumberFormat(tag, { style: 'currency', currency, ...(showCurrencyCode ? { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, currencyDisplay: 'narrowSymbol' } : {}) }).format(amount)
    return showCurrencyCode ? `${value} ${currency.toUpperCase()}` : value
  }
  catch { return `${amount.toLocaleString(tag)} ${currency}` }
}
