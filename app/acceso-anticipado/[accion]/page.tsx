import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { earlyAccessV3Preview, earlyAccessV3Purpose } from '@/lib/early-access-v3-preview'
import { earlyAccessV3Production } from '@/lib/early-access-v3-production'
import { EarlyAccessLinkAction } from '@/components/early-access-link-action'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
 title: 'Acceso anticipado — Holy Shirt',
 referrer: 'no-referrer',
 robots: { index: false, follow: false },
}

export default async function Page({ params }: { params: Promise<{ accion: string }> }) {
 const { accion } = await params
 const purpose = earlyAccessV3Purpose(accion)
 if (!purpose || (!earlyAccessV3Preview() && !earlyAccessV3Production())) notFound()
 return <EarlyAccessLinkAction action={purpose === 'confirm' ? 'confirmar' : 'baja'} />
}
