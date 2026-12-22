import { prelaunchMode } from '@/lib/prelaunch'
import { SiteAnalytics } from '@/components/site-analytics'
import localFont from 'next/font/local'
import { cookies } from 'next/headers'
import type { Metadata, Viewport } from 'next'
import { SitePreferences } from '@/components/site-preferences'
import { SiteFooter, SiteHeader } from '@/components/site-shell'
import { localeCookie, localeTags, themeCookie } from '@/lib/site-language'
import './globals.css'

const inter = localFont({
  src: './fonts/inter-latin.woff2',
  weight: '100 900',
  style: 'normal',
  display: 'swap',
  variable: '--hs-font-body',
})
const mono = localFont({
  src: [
    { path: './fonts/ibm-plex-mono-400-latin.woff2', weight: '400', style: 'normal' },
    { path: './fonts/ibm-plex-mono-500-latin.woff2', weight: '500', style: 'normal' },
  ],
  display: 'swap',
  variable: '--hs-font-mono',
})
const heading = localFont({
  src: './fonts/space-grotesk-latin.woff2',
  weight: '300 700',
  style: 'normal',
  display: 'swap',
  variable: '--hs-font-heading',
})

export const metadata: Metadata = {
  title: 'Holy Shirt — Prendas con identidad',
  description:
    'Descubre el catálogo Holy Shirt, explora piezas de cada colección y verifica la autenticidad de tu prenda.',
  generator: 'Next.js',
  icons: {
    icon: '/holy-shirt-favicon.png',
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = { colorScheme: 'light dark' }

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const prelaunch = prelaunchMode(process.env)
  const preferences = await cookies()
  const locale = preferences.get(localeCookie)?.value === 'en' ? 'en' : 'es'
  const savedTheme = preferences.get(themeCookie)?.value
  const theme = savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : 'system'

  return (
    <html lang={localeTags[locale]} data-theme={theme} className={`${inter.variable} ${mono.variable} ${heading.variable} bg-background`}>
      <body className="holy-shirt-site font-sans antialiased">
        <SitePreferences initialLocale={locale} initialTheme={theme}>
          <SiteHeader prelaunch={prelaunch} />
          {children}
          <SiteFooter prelaunch={prelaunch} />
        </SitePreferences>
        {!prelaunch && process.env.NODE_ENV === 'production' && <SiteAnalytics />}
      </body>
    </html>
  )
}
