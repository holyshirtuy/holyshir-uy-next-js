// ES wording approved 2026-12-20; EN is a proposed equivalent.
// This is ONLY the closed-form preview. Never submit V3 before the matching
// privacy notice, API, database migration and withdrawal procedure are ready.
export const EARLY_ACCESS_CONSENT_DRAFT_VERSION = 'holy-shirt-news-email-v3' as const
export const earlyAccessConsentDraft = {
 es: {
  intro: 'Recibí antes que nadie las novedades de nuestros próximos drops.',
  checkbox: 'Acepto recibir por correo electrónico avisos de acceso anticipado, novedades de todos los drops, promociones e información de HOLY SHIRT.',
  privacy: 'La suscripción es voluntaria. Podés darte de baja en cualquier momento. Consultá nuestra Política de privacidad.',
  notice: 'El registro no implica una reserva ni garantiza la disponibilidad de una prenda.',
 },
 en: {
  intro: 'Be among the first to hear about our upcoming drops.',
  checkbox: 'I agree to receive email notifications about early access, news about all drops, promotions and information from HOLY SHIRT.',
  privacy: 'Signing up is voluntary. You can unsubscribe at any time. See our Privacy Policy.',
  notice: 'Signing up does not reserve a garment or guarantee availability.',
 },
} as const
