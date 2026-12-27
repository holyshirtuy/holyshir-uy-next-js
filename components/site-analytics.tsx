'use client'

import { Analytics } from '@vercel/analytics/next'

/** No analytics events from the certificate page, including links with fragments. */
export function SiteAnalytics() {
  return <Analytics beforeSend={event => {
    try {
      const url = new URL(event.url)
      if (url.pathname === '/certificado' || url.pathname.startsWith('/certificado/') || url.pathname === '/admin' || url.pathname.startsWith('/admin/')) return null
      return event
    } catch { return null }
  }} />
}
