import type { Metadata } from 'next'
import { ConsumerWithdrawal } from '@/components/consumer-terms'
import { consumerContact } from '@/lib/consumer-contact'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
 title: 'Botón de arrepentimiento — Holy Shirt',
 robots: { index: false, follow: false },
}

export default function Page() {
 return <ConsumerWithdrawal links={{ es: consumerContact(process.env, 'es'), en: consumerContact(process.env, 'en') }} />
}
