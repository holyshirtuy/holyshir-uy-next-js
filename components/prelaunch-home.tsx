'use client'

import { useSitePreferences } from './site-preferences'
import { EarlyAccessForm } from './early-access-form'

export function PrelaunchHome({ whatsapp = null, emailAccess = null, v3SiteKey, privacyHref }: { whatsapp?: Record<'es' | 'en', string> | null; emailAccess?: { contactHref: string } | null; v3SiteKey?: string; privacyHref?: string }) {
 const { locale } = useSitePreferences()
 const es = locale === 'es'
 return <main className="prelaunch-home">
  <section className="prelaunch-hero editorial-container" aria-labelledby="prelaunch-title">
   <div className="prelaunch-editorial">
    <p className="section-kicker font-mono" lang="en">HOLY SHIRT / FIRST RELEASE</p>
    <h1 id="prelaunch-title" lang="en">DROP 001.</h1>
    <p className="prelaunch-slogan" lang="en">THE PIECE YOU DIDN’T KNOW YOU NEEDED.</p>
    <p className="prelaunch-edition font-mono" lang="en">EDITION OF 15 PIECES / NO RESTOCKS</p>
    <p>{es ? 'Próximamente.' : 'Coming soon.'}</p>
   </div>
   <div className="prelaunch-signup" id="acceso-anticipado">
    <h2 lang="en">BE THERE FIRST.</h2>
    <p>{es ? 'Recibí novedades del lanzamiento y acceso anticipado.' : 'Get launch updates and early-access announcements.'}</p>
    <EarlyAccessForm variant="compact" whatsapp={whatsapp} emailAccess={emailAccess} v3SiteKey={v3SiteKey} privacyHref={privacyHref} />
   </div>
  </section>
 </main>
}
