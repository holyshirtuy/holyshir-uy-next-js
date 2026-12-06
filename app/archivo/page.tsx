import { ArchivePage } from '@/components/collection-list'
import { readArchive } from '@/lib/public-collections'

export const metadata = { title: 'Archivo | Holy Shirt' }
export const dynamic = 'force-dynamic'

export default async function Page() {
 return <ArchivePage result={await readArchive()} />
}
