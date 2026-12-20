import type { Metadata } from 'next'
import { ConsumerTerms } from '@/components/consumer-terms'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
 title: 'Condiciones de compra — Holy Shirt',
 robots: { index: false, follow: false },
}

export default function Page() { return <ConsumerTerms /> }
