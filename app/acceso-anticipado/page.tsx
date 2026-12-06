import type { Metadata } from 'next'
import { EarlyAccessPage } from '@/components/early-access-form'

export const metadata: Metadata = {
  title: 'Acceso anticipado / Early Access — Holy Shirt',
  description: 'Novedades de los próximos drops de Holy Shirt. El registro aún no está habilitado.',
}

export default async function Page() {
  const photo = process.env.NODE_ENV === 'development'
    ? (await import('@/components/campaign-media/interior.jpg')).default
    : undefined

  return <EarlyAccessPage photo={photo} />
}
