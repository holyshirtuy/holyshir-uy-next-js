import type { Locale } from './site-language'

type Environment = Readonly<Record<string, string | undefined>>

// Independent of catalog availability, photos, and sales flags: post-sale support
// must not disappear when a drop closes. Explicit owner activation is required.
export function consumerContact(env: Environment, locale: Locale): string | null {
 if (env.HS_CONSUMER_CONTACT_ENABLED !== '1') return null
 const number = env.HS_MANUAL_WHATSAPP_NUMBER ?? ''
 if (number !== number.trim() || !/^\+?[1-9]\d{7,14}$/.test(number)) return null
 const message = locale === 'es' ? 'Hola, quiero ejercer mi derecho de retracto respecto de una compra en HOLY SHIRT.' :
  'Hi, I would like to exercise my right to withdraw from a HOLY SHIRT purchase.'
 return 'https://wa.me/' + number.replace(/^\+/, '') + '?text=' + encodeURIComponent(message)
}
