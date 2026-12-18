import { CommercialCollections } from '@/components/commercial-views'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Colecciones | Holy Shirt', robots: { index: false, follow: false } }

export default function Page() {
 return <CommercialCollections />
}
