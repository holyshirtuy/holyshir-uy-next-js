'use client'

import Link from 'next/link'
import type { Locale } from '@/lib/site-language'
import { useSitePreferences } from './site-preferences'

const terms = {
 es: [
  ['Precio y disponibilidad', 'DROP 001: $1.290 UYU por prenda, precio final. Edición limitada de 15 piezas, sin reposición. Confirmamos disponibilidad por talle y el importe total antes del pago.'],
  ['Reserva y pago', 'La reserva confirmada tiene una duración de 24 horas. Acordamos el vencimiento por WhatsApp. Aceptamos transferencia bancaria o un link de Mercado Pago. La venta se confirma al verificar el pago.'],
  ['Envíos y retiros', 'Retiro gratuito coordinado en Montevideo. Envíos dentro de Montevideo a cargo del comprador: informamos el costo según la zona y acordamos la entrega antes del pago.'],
  ['Cambios y problemas con tu pedido', 'Contactanos con la referencia del pedido. La disponibilidad limitada no afecta tus derechos legales, incluidas las garantías y el retracto que correspondan.'],
 ],
 en: [
  ['Price and availability', 'DROP 001: UYU 1,290 per piece, final price. Limited edition of 15 pieces, no restock. We confirm size availability and the total amount before payment.'],
  ['Reservation and payment', 'Confirmed reservations last 24 hours. We agree the expiry via WhatsApp. We accept bank transfers or a Mercado Pago payment link. A sale is confirmed when payment is verified.'],
  ['Shipping and collection', 'Free arranged pickup in Montevideo. Shipping within Montevideo is paid by the buyer: we disclose the cost by area and agree delivery before payment.'],
  ['Exchanges and order issues', 'Contact us with your order reference. Limited availability does not affect your statutory rights, including applicable warranties and withdrawal.'],
 ],
} as const

export function ConsumerTerms() {
 const { locale } = useSitePreferences()
 const es = locale === 'es'
 return <main className="editorial-container consumer-page">
  <div className="consumer-copy">
   <h1>{es ? 'Condiciones de compra' : 'Purchase terms'}</h1>
   {terms[locale].map(([title, body]) => <section key={title}><h2>{title}</h2><p>{body}</p></section>)}
   <section>
    <h2>{es ? 'Derecho de retracto' : 'Right of withdrawal'}</h2>
    <p>{es ? 'Si compraste a distancia, podés ejercer tu derecho dentro del plazo legal aplicable.' : 'If you purchased remotely, you can exercise your right within the applicable statutory period.'}</p>
    <Link className="consumer-inline-link" href="/arrepentimiento" lang="es" prefetch={false}>Botón de arrepentimiento</Link>
   </section>
  </div>
 </main>
}

export function ConsumerWithdrawal({ links }: { links: Record<Locale, string | null> }) {
 const { locale } = useSitePreferences()
 const es = locale === 'es'
 const link = links[locale]
 return <main className="editorial-container consumer-page">
  <div className="consumer-copy">
   <h1 lang="es">Botón de arrepentimiento</h1>
   <section>
    <h2>{es ? 'Compras a distancia' : 'Remote purchases'}</h2>
    <p>{es ? 'Podés desistir de una compra a distancia dentro del plazo legal aplicable, desde la contratación o entrega, a tu elección. El régimen vigente en diciembre de 2026 prevé cinco días hábiles; la modificación prevista desde el 1/1/2027 contempla diez días corridos. En caso de duda sobre la transición, se revisará tu caso sin limitar tus derechos.' : 'You may withdraw from a remote purchase within the applicable statutory period, starting on the contract or delivery date, at your choice. The rules in force in December 2026 provide five business days; the amendment scheduled for 1 January 2027 provides ten calendar days. If the transition is unclear, we will review your case without limiting your rights.'}</p>
    <p>{es ? 'La prenda puede examinarse y debe devolverse sin uso, en el estado de recepción. Corresponde reintegrar lo pagado sin demora, conforme a la normativa.' : 'You may examine the garment and must return it unused, in the condition received. Payments must be refunded without delay in accordance with the law.'}</p>
   </section>
   <section>
    <h2>{es ? 'Solicitar el retracto' : 'Request withdrawal'}</h2>
    {link ? <><p>{es ? 'Enviá tu solicitud por WhatsApp, indicá la referencia del pedido si la tenés y conservá el registro del mensaje. No envíes datos bancarios ni de tarjetas. Te confirmaremos la recepción y coordinaremos la devolución y el reintegro.' : 'Send your request via WhatsApp, include the order reference if available and keep a record of the message. Do not send bank or card details. We will acknowledge receipt and arrange the return and refund.'}</p>
    <a className="consumer-action" href={link} rel="noreferrer">{es ? 'Solicitar por WhatsApp' : 'Request via WhatsApp'}</a></> :
    <p role="status">{es ? 'El canal web de solicitudes aún no está habilitado. Esto no limita el ejercicio del derecho por otros medios fehacientes.' : 'The online request channel is not enabled yet. This does not limit your right to use other verifiable means.'}</p>}
   </section>
   <Link className="consumer-inline-link" href="/condiciones-de-compra" prefetch={false}>{es ? 'Condiciones de compra' : 'Purchase terms'}</Link>
  </div>
 </main>
}
