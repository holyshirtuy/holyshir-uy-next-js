// Keep the candidate closed on production and on unconfigured previews.
export function earlyAccessV3Preview() {
 const host = process.env.VERCEL_URL
 if (process.env.VERCEL !== '1' || process.env.VERCEL_ENV !== 'preview' ||
     process.env.HS_EARLY_ACCESS_V3_PREVIEW !== '1' ||
     process.env.HS_PRELAUNCH_MODE !== '1' ||
     !host || !/^[a-z0-9-]+\.vercel\.app$/.test(host)) return null
 return { origin: 'https://' + host }
}

export function earlyAccessV3Purpose(action: string) {
 if (action === 'confirmar') return 'confirm'
 if (action === 'baja') return 'unsubscribe'
 return null
}

// Only the public site key is passed to the browser.
export function earlyAccessV3SignupPreview() {
 const preview = earlyAccessV3Preview()
 const siteKey = process.env.HS_EARLY_ACCESS_V3_TURNSTILE_SITE_KEY
 if (!preview || !siteKey || !/^[a-zA-Z0-9_-]{10,128}$/.test(siteKey) ||
     !process.env.HS_EARLY_ACCESS_V3_TURNSTILE_SECRET ||
     !process.env.HS_EARLY_ACCESS_V3_BREVO_KEY ||
     !process.env.HS_EARLY_ACCESS_V3_TEST_EMAIL ||
     !process.env.HS_EARLY_ACCESS_V3_STAGING_DB_PASSWORD) return null
 return { ...preview, siteKey }
}
