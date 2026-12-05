export type Locale = 'es' | 'en'
export type Theme = 'light' | 'dark' | 'system'

export const localeCookie = 'hs_locale'
export const themeCookie = 'hs_theme'
export const localeTags = { es: 'es-UY', en: 'en-US' } as const
export const navigation = [
  { id: 'catalog', href: '/#catalogo' },
  { id: 'authenticity', href: '/#verificar' },
] as const

const copy = {
  home: ['Inicio', 'Home'], nav: ['Navegación principal', 'Main navigation'], menu: ['Menú', 'Menu'],
  catalog: ['Catálogo', 'Catalog'], authenticity: ['Autenticidad', 'Authenticity'], top: ['Volver arriba', 'Back to top'],
  language: ['Idioma', 'Language'], theme: ['Tema', 'Theme'], light: ['Claro', 'Light'], dark: ['Oscuro', 'Dark'], system: ['Sistema', 'System'],
  heroFirst: ['Vístete', 'Dress'], heroSecond: ['a tu manera.', 'your way.'], heroTag: ['Piezas con identidad. Hechas para ser tuyas.', 'Pieces with identity. Made to be yours.'],
  explore: ['Explorar catálogo', 'Explore catalog'], wear: ['Viste a tu manera', 'Wear it your way'], less: ['Menos ruido.', 'Less noise.'], more: ['Más identidad.', 'More identity.'],
  catalogCopy: ['Descubre prendas creadas para convertirse en tus favoritas. Cada pieza tiene su propia historia.', 'Discover pieces made to become your favorites. Each piece has its own story.'],
  filters: ['Filtros de catálogo', 'Catalog filters'], sort: ['Ordenar por', 'Sort by'], newest: ['Más recientes', 'Newest'], ascending: ['Menor precio', 'Lowest price'], descending: ['Mayor precio', 'Highest price'],
  category: ['Categoría', 'Category'], collection: ['Colección', 'Collection'], all: ['Todas', 'All'], material: ['Material', 'Material'],
  loadingCatalog: ['Cargando prendas…', 'Loading pieces…'], catalogError: ['No pudimos cargar el catálogo. Inténtalo de nuevo más tarde.', 'We could not load the catalog. Try again later.'],
  catalogEmpty: ['No hay prendas disponibles con estos filtros.', 'No pieces match these filters.'], madeForYou: ['Hecho para ser tuyo', 'Made to be yours'],
  product: ['Prenda Holy Shirt', 'Holy Shirt garment'], piece: ['Pieza', 'Piece'], pieceName: ['Pieza Holy Shirt', 'Holy Shirt piece'],
  afterPurchase: ['Después de la compra', 'After purchase'], oneCode: ['Tu prenda, a un código de distancia', 'Your piece is one code away'],
  verifyFirst: ['Verifica', 'Verify'], verifySecond: ['su origen.', 'its origin.'],
  verifyIntro: ['Confirma la autenticidad de tu pieza con el código y PIN que recibiste con tu compra.', 'Confirm your piece’s authenticity using the code and PIN you received with your purchase.'],
  certificate: ['Certificado digital', 'Digital certificate'], verify: ['Verificar autenticidad', 'Verify authenticity'],
  verifyCopy: ['Ingresa los datos de tu certificado para consultar la edición y los detalles de tu prenda.', 'Enter your certificate details to look up the edition and details of your piece.'],
  certificateCode: ['Código del certificado', 'Certificate code'], codeExample: ['Ej. HS-2048', 'E.g. HS-2048'], pin: ['PIN de verificación', 'Verification PIN'], pinHint: ['Ingresa tu PIN', 'Enter your PIN'],
  checking: ['Verificando certificado…', 'Checking certificate…'], verifyError: ['No se pudo verificar el certificado.', 'The certificate could not be verified.'],
  verifyNotFound: ['No encontramos el certificado o el PIN no coincide.', 'The certificate was not found or the PIN does not match.'],
  certificateResult: ['Certificado', 'Certificate'], verified: ['Verificado', 'Verified'], active: ['Activo', 'Active'], revoked: ['Revocado', 'Revoked'], code: ['Código', 'Code'], size: ['Talla', 'Size'], owner: ['Propietario', 'Owner'], acquired: ['Adquirida', 'Purchased'],
  back: ['Volver al catálogo', 'Back to catalog'], loadingProduct: ['Cargando prenda…', 'Loading piece…'], productUnavailable: ['Esta pieza no está disponible.', 'This piece is not available.'],
  productError: ['No se pudo cargar la información de la prenda.', 'The piece details could not be loaded.'], viewCollection: ['Ver colección', 'View collection'], verifyPiece: ['Verificar autenticidad de una pieza', 'Verify a piece’s authenticity'],
} as const

export type Message = keyof typeof copy
export function message(locale: Locale, key: Message) { return copy[key][locale === 'en' ? 1 : 0] }

export function formatPrice(price: number | string, currency: string, locale: Locale) {
  const amount = Number(price)
  if (!Number.isFinite(amount)) return String(price)
  const tag = localeTags[locale]
  try { return new Intl.NumberFormat(tag, { style: 'currency', currency }).format(amount) }
  catch { return `${currency} ${amount.toLocaleString(tag)}` }
}
