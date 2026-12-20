type Environment = Readonly<Record<string, string | undefined>>

// Campaign-only mode. Independent of commercial and contact flags.
export function prelaunchMode(env: Environment): boolean {
 return env.HS_PRELAUNCH_MODE === '1'
}

// Optional manual waitlist. This does not submit or persist anything on the site.
export function prelaunchWhatsApp(env: Environment): { es: string; en: string } | null {
 if (!prelaunchMode(env) || env.HS_EARLY_ACCESS_MODE !== 'whatsapp') return null
 const number = env.HS_MANUAL_WHATSAPP_NUMBER ?? ''
 if (number !== number.trim() || !/^\+?[1-9]\d{7,14}$/.test(number)) return null
 const base = 'https://wa.me/' + number.replace(/^\+/, '') + '?text='
 return {
  es: base + encodeURIComponent('Hola, quiero recibir por WhatsApp novedades y avisos de acceso anticipado del DROP 001 de HOLY SHIRT.'),
  en: base + encodeURIComponent('Hi, I would like to receive HOLY SHIRT DROP 001 updates and early-access announcements via WhatsApp.'),
 }
}
