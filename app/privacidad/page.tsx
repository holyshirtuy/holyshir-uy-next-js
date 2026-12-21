import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import { earlyAccessV3ProductionPrivacy } from '@/lib/early-access-v3-production'
import { localeCookie } from '@/lib/site-language'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Privacidad / Privacy — HOLY SHIRT' }

export default async function PrivacyPage() {
  const notice = earlyAccessV3ProductionPrivacy()
  if (!notice) notFound()
  const locale = (await cookies()).get(localeCookie)?.value === 'en' ? 'en' : 'es'

  return <main className="editorial-container py-12 md:py-20">
    <article className="mx-auto max-w-2xl space-y-10" lang={locale}>
      <header className="space-y-3">
        <p className="section-kicker" lang="en">HOLY SHIRT / EARLY ACCESS</p>
        <h1 className="font-display text-h1 uppercase">{locale === 'es' ? 'Aviso de privacidad' : 'Privacy notice'}</h1>
      </header>
      {notice[locale].map(({ heading, body }, index) => <section className="space-y-3" key={index}>
        <h2 className="font-display text-h3">{heading}</h2>
        {body.split(/\n\s*\n/).map((paragraph, position) => <p key={position}>{paragraph}</p>)}
      </section>)}
    </article>
  </main>
}
