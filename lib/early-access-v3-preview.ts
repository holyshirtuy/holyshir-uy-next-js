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
