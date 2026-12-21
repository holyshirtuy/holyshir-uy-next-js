const previewBranch = 'codex/holyshirt-integracion'
const previewHost = 'holyshir-uy-next-js-git-codex-holyshirt-integracion-holy-shirt.vercel.app'

// Keep links and Turnstile on the protected branch alias across deployments.
export function earlyAccessV3Preview(env: NodeJS.ProcessEnv = process.env) {
 if (env.VERCEL !== '1' || env.VERCEL_ENV !== 'preview' ||
     env.VERCEL_GIT_COMMIT_REF !== previewBranch || env.VERCEL_BRANCH_URL !== previewHost ||
     env.HS_EARLY_ACCESS_V3_PREVIEW !== '1' || env.HS_PRELAUNCH_MODE !== '1') return null
 return { origin: 'https://' + previewHost }
}

export function earlyAccessV3Purpose(action: string) {
 if (action === 'confirmar') return 'confirm'
 if (action === 'baja') return 'unsubscribe'
 return null
}

// Only the public site key is passed to the browser.
export function earlyAccessV3SignupPreview(env: NodeJS.ProcessEnv = process.env) {
 const preview = earlyAccessV3Preview(env)
 const siteKey = env.HS_EARLY_ACCESS_V3_TURNSTILE_SITE_KEY
 if (!preview || !siteKey || !/^[a-zA-Z0-9_-]{10,128}$/.test(siteKey) ||
     !env.HS_EARLY_ACCESS_V3_TURNSTILE_SECRET ||
     !env.HS_EARLY_ACCESS_V3_BREVO_KEY ||
     !env.HS_EARLY_ACCESS_V3_TEST_EMAIL ||
     !env.HS_EARLY_ACCESS_V3_STAGING_DB_PASSWORD ||
     !env.HS_EARLY_ACCESS_V3_STAGING_DB_CA) return null
 return { ...preview, siteKey }
}
