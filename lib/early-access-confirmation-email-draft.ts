// Private draft, not imported by any route and never sends email.
// The URL endpoint and privacy policy do not exist live yet.
export type ConfirmationLocale = 'es' | 'en'
const ORIGIN = 'https://www.holyshirt.uy'
const copy = {
 es: {
  subject: 'HOLY SHIRT — Confirmá tu acceso anticipado',
  heading: 'CONFIRMÁ TU CORREO.',
  description: 'Un paso más para recibir las novedades de HOLY SHIRT, próximos drops y avisos de acceso anticipado.',
  action: 'CONFIRMAR MI CORREO',
  expiry: 'El enlace vence en 24 horas.',
  unrequested: 'Si no solicitaste el registro, ignorá este mensaje.',
  notice: 'Confirmar tu correo no implica reserva ni garantiza la disponibilidad de una prenda.',
 },
 en: {
  subject: 'HOLY SHIRT — Confirm your early access',
  heading: 'CONFIRM YOUR EMAIL.',
  description: 'One more step to receive HOLY SHIRT news, upcoming drops and early-access announcements.',
  action: 'CONFIRM MY EMAIL',
  expiry: 'This link expires in 24 hours.',
  unrequested: 'If you did not request this, ignore this email.',
  notice: 'Confirming your email does not reserve a garment or guarantee availability.',
 },
} as const
export function draftConfirmationEmail(locale: ConfirmationLocale, token: string, origin = ORIGIN) {
 if (origin !== ORIGIN && !/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin)) throw Error('Invalid link origin')
 if (locale !== 'es' && locale !== 'en') throw Error('Invalid locale')
 if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token) ||
  Buffer.from(token,'base64url').toString('base64url') !== token) throw Error('Invalid confirmation token')
 // Token in fragment; future page must use explicit POST, no GET activation,
 // no third-party scripts on landing page, no-referrer, no-store, scrub fragment.
 // Disable provider click tracking and verify this link survives actual delivery.
 const url = origin + '/acceso-anticipado/confirmar#t=' + token
 const c = copy[locale]
 const text = ['HOLY SHIRT',c.heading,c.description,url,c.expiry,c.unrequested,c.notice].join('\n\n')
 // All inserted text is fixed local copy; URL consists of fixed origin and a
 // canonical base64url token. No email or user-supplied HTML, tracking or images.
 const html = `<!doctype html><html lang="${locale}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0;background:#EEEBE5;color:#111111;font-family:Arial,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#EEEBE5"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#EEEBE5;border-top:2px solid #111111"><tr><td style="padding:32px 24px 12px;font-size:13px;font-weight:700;letter-spacing:3px">HOLY SHIRT</td></tr><tr><td style="padding:12px 24px"><h1 style="font-size:32px;line-height:1.1;margin:0;font-weight:700;letter-spacing:-1px">${c.heading}</h1><p style="font-size:16px;line-height:1.55;margin:24px 0">${c.description}</p><a href="${url}" style="display:inline-block;color:#EEEBE5;background:#111111;text-decoration:none;font-size:13px;font-weight:700;letter-spacing:1px;padding:16px 20px">${c.action}</a><p style="font-size:13px;line-height:1.5;color:#626360">${c.expiry}</p></td></tr><tr><td style="padding:20px 24px 28px;border-top:1px solid #CECCC6;font-size:13px;line-height:1.55;color:#626360">${c.unrequested}<br><br>${c.notice}</td></tr></table></td></tr></table></body></html>`
 return {subject:c.subject,text,html}
}
