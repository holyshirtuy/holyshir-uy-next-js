export type Locale = 'es' | 'en'
export type Theme = 'light' | 'dark' | 'system'

export const localeCookie = 'hs_locale'
export const themeCookie = 'hs_theme'
export const localeTags = { es: 'es-UY', en: 'en-US' } as const
export const navigation = [
  { id: 'catalog', href: '/catalogo' },
  { id: 'collectionsNav', href: '/colecciones' },
  { id: 'authenticity', href: '/certificado' },
] as const

const copy = {
  catalogTitle: ['Catálogo.', 'Catalog.'], catalogIntro: ['Descubrí las piezas de HOLY SHIRT.', 'Discover the pieces from HOLY SHIRT.'],
  tees: ['Remeras', 'T-shirts'], offeredSize: ['Talle incluido en la oferta (no confirma stock)', 'Offered size (not a stock confirmation)'], sizeLabel: ['Talle', 'Size'],
  clearFilters: ['Limpiar filtros', 'Clear filters'], result: ['Resultado', 'Result'], results: ['Resultados', 'Results'], retry: ['Reintentar', 'Try again'],
  otherDrops: ['Piezas de otros drops', 'Pieces from other drops'], archivePending: ['El archivo histórico todavía no está disponible.', 'The archive is not open yet.'],
  gallery: ['Galería del producto', 'Product gallery'], photo: ['Foto', 'Photo'], flatPhoto: ['Vista de la prenda sin modelo', 'Garment flat lay'],
  switchView: ['Cambiar vista', 'Switch view'], lifestyle: ['Lifestyle', 'Lifestyle'], productPhoto: ['Producto', 'Product'],
  editionOf: ['Edición de', 'Edition of'], pieces: ['piezas', 'pieces'], colorLabel: ['Color', 'Color'], sizeGuide: ['Guía de talles', 'Size guide'],
  drop001DeliveryTitle: ['Envío y retiro', 'Delivery and pickup'],
  drop001Delivery: ['Envíos dentro de Montevideo con cargo adicional. También podés coordinar el retiro. Los detalles y el costo de envío se confirman por WhatsApp antes de la compra.', 'Delivery within Montevideo for an additional fee. Pickup can also be arranged. Delivery details and costs are confirmed via WhatsApp before purchase.'],
  drop001Material: ['100% algodón. Corte oversize.', '100% cotton. Oversized fit.'],
  unconfirmedGuide: ['Aún no hay medidas confirmadas para esta prenda.', 'Confirmed measurements are not available for this piece yet.'],
  materialsCare: ['Materiales y cuidados', 'Materials and care'], unconfirmedCare: ['No hay información confirmada de materiales y cuidados.', 'Confirmed material and care details are not available.'],
  descriptionLabel: ['Descripción', 'Description'], purchaseWhatsApp: ['Comprar por WhatsApp', 'Buy on WhatsApp'],
  manualConsult: ['Consultar por WhatsApp', 'Ask on WhatsApp'],
  manualPreview: ['Vista previa. Las consultas todavía no están habilitadas.', 'Preview. Enquiries are not open yet.'],
  manualConfirmation: ['Disponibilidad, reserva y envío se confirman por chat. No se reserva ni se cobra desde la web.', 'Availability, reservation and shipping are confirmed in chat. No reservation or payment is made on the website.'],
  manualAvailability: ['Disponibilidad a confirmar por WhatsApp.', 'Availability to be confirmed on WhatsApp.'],
  commerceUnknown: ['No podemos confirmar disponibilidad comercial.', 'Commercial availability is not confirmed.'],
  soldOut: ['Prenda agotada.', 'This piece is sold out.'], noNumber: ['El canal de WhatsApp aún no está configurado.', 'The WhatsApp channel is not configured yet.'],
  chooseSize: ['Seleccioná un talle para continuar.', 'Select a size to continue.'], chatConfirmation: ['Confirmá disponibilidad y envío por chat.', 'Confirm availability and shipping in the chat.'],
  breadcrumbs: ['Ruta de navegación', 'Breadcrumbs'], missingProduct: ['No encontramos esta prenda.', 'We could not find this piece.'],
  collectionsNav: ['Colecciones', 'Collections'],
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
  catalogEmpty: ['No hay prendas que coincidan con estos filtros.', 'No pieces match these filters.'], madeForYou: ['Hecho para ser tuyo', 'Made to be yours'],
  product: ['Prenda Holy Shirt', 'Holy Shirt garment'], piece: ['Pieza', 'Piece'], pieceName: ['Pieza Holy Shirt', 'Holy Shirt piece'],
  afterPurchase: ['Después de la compra', 'After purchase'], oneCode: ['Tu prenda, a un código de distancia', 'Your piece is one code away'],
  verifyFirst: ['Verificá', 'Verify'], verifySecond: ['su origen.', 'its origin.'],
  verifyStory: ['Cada pieza tiene su propia historia.', 'Every piece has its own story.'],
  verifyIntro: ['Comprobá la autenticidad de tu pieza.', 'Check the authenticity of your piece.'],
  certificate: ['Certificado digital', 'Digital certificate'], verify: ['Verificar autenticidad', 'Verify authenticity'],
  verifyCopy: ['Ingresa los datos de tu certificado para consultar la edición y los detalles de tu prenda.', 'Enter your certificate details to look up the edition and details of your piece.'],
  certificateCode: ['Código de certificado', 'Certificate code'], codeExample: ['HS-001-7KMF-9X2Q-W8TR', 'HS-001-7KMF-9X2Q-W8TR'], pin: ['PIN (si corresponde)', 'PIN (if applicable)'], pinHint: ['Ingresá tu PIN', 'Enter your PIN'],
  checking: ['Verificando certificado…', 'Checking certificate…'], verifyError: ['No se pudo verificar el certificado.', 'The certificate could not be verified.'],
  verifyNotFound: ['No encontramos un certificado con esos datos.', 'We could not find a certificate with those details.'],
  verifyLimited: ['Alcanzaste el límite de intentos. Probá más tarde.', 'You reached the attempt limit. Try again later.'],
  verifyConnection: ['No pudimos conectar. Revisá tu conexión e intentá de nuevo.', 'We could not connect. Check your connection and try again.'],
  verifyUnavailable: ['El servicio no está disponible temporalmente.', 'The service is temporarily unavailable.'],
  certificateIntro: ['Comprobá el origen de tu pieza.', 'Check the origin of your piece.'],
  certificateInitial: ['El certificado digital muestra el origen y la edición original de tu pieza.', 'The digital certificate shows the origin and original edition of your piece.'],
  verifySection: ['Verificar', 'Verify'], editorialVerify: ['Verificar pieza', 'Verify piece'],
  editorialCode: ['Código del certificado', 'Certificate code'], editorialPin: ['PIN de verificación (si corresponde)', 'Verification PIN (if applicable)'],
  certificateCodeHelp: ['Usá el código único de tu certificado o acercá el teléfono a su etiqueta NFC.', 'Use your certificate’s unique code or tap its NFC tag with your phone.'],
  certificatePinHelp: ['El PIN se solicita si la pieza lo requiere.', 'A PIN is required if one is assigned to the piece.'],
  certificateVerifiedFirst: ['Certificado', 'Certificate'], certificateVerifiedSecond: ['Verificado.', 'Verified.'],
  certificateDigitalFirst: ['Certificado', 'Digital'], certificateDigitalSecond: ['Digital.', 'Certificate.'],
  certificateStatus: ['Estado', 'Status'], certificateNoResult: ['Sin resultado', 'No result'],
  certificateHelp: ['¿Necesitás ayuda?', 'Need help?'], certificateHelpCopy: ['El código figura en la carta de autenticidad. La consulta acredita el registro digital de la pieza, no la posesión física.', 'The code is on the authenticity card. Verification confirms the digital record, not physical possession.'],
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
