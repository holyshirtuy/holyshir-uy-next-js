import { redirect } from 'next/navigation'
import { prelaunchMode } from '@/lib/prelaunch'
import type { Metadata } from 'next'
import { issuedCertificateConfig } from '@/lib/issued-certificate-config'
import { CertificatePage } from '@/components/certificate-page'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Autenticidad | HOLY SHIRT',
  description: 'Conocé el sistema de certificados digitales de HOLY SHIRT.',
}

export default function Page() {
 if (prelaunchMode(process.env)) redirect('/acceso-anticipado')
  return <CertificatePage enabled={Boolean(issuedCertificateConfig())} />
}

