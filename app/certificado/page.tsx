import type { Metadata } from 'next'
import { CertificatePage } from '@/components/certificate-page'

export const metadata: Metadata = {
  title: 'Autenticidad | HOLY SHIRT',
  description: 'Conocé el sistema de certificados digitales de HOLY SHIRT.',
}

export default function Page() {
  return <CertificatePage />
}
