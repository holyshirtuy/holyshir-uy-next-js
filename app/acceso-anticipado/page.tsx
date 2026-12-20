import { earlyAccessPublic } from '@/lib/early-access'
import { prelaunchMode, prelaunchWhatsApp } from '@/lib/prelaunch'
import type { Metadata } from 'next'
import { earlyAccessV3SignupPreview } from '@/lib/early-access-v3-preview'
import { EarlyAccessPage } from '@/components/early-access-form'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Acceso anticipado / Early Access — Holy Shirt',
  description: 'Novedades de los próximos drops de Holy Shirt. Conocé cómo recibir avisos de lanzamiento.',
}

export default async function Page() {
  const prelaunch = prelaunchMode(process.env)
  const photo = !prelaunch && process.env.NODE_ENV === 'development'
    ? (await import('@/components/campaign-media/interior.jpg')).default
    : undefined

  return <EarlyAccessPage photo={photo} prelaunch={prelaunch} whatsapp={prelaunchWhatsApp(process.env)} emailAccess={earlyAccessPublic(process.env)} previewSiteKey={earlyAccessV3SignupPreview()?.siteKey} />
}
