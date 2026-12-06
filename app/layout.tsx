import { Analytics } from '@vercel/analytics/next'
import { Inter, IBM_Plex_Mono, Space_Grotesk } from 'next/font/google'
import { cookies } from 'next/headers'
import type { Metadata, Viewport } from 'next'
import { SitePreferences } from '@/components/site-preferences'
import { SiteFooter, SiteHeader } from '@/components/site-shell'
import { localeCookie, localeTags, themeCookie } from '@/lib/site-language'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--hs-font-body' })
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--hs-font-mono' })
const heading = Space_Grotesk({ subsets: ['latin'], variable: '--hs-font-heading' })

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
  const preferences = await cookies()
  const locale = preferences.get(localeCookie)?.value === 'en' ? 'en' : 'es'
  const savedTheme = preferences.get(themeCookie)?.value
  const theme = savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : 'system'

  return (
    <html lang={localeTags[locale]} data-theme={theme} className={`${inter.variable} ${mono.variable} ${heading.variable} bg-background`}>
      <body className="holy-shirt-site font-sans antialiased">
        <SitePreferences initialLocale={locale} initialTheme={theme}>
          <SiteHeader />
          {children}
          <SiteFooter />
        </SitePreferences>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
