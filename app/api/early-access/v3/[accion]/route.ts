import type { NextRequest } from 'next/server'
import { earlyAccessV3Preview, earlyAccessV3Purpose, earlyAccessV3SignupPreview } from '@/lib/early-access-v3-preview'
import { earlyAccessV3OperatorCookie, earlyAccessV3Production, earlyAccessV3SignupProduction } from '@/lib/early-access-v3-production'
import { Pool } from 'pg'
import { brevoConfirmationMailer, createV3Handler, createV3Service, parseV3, postgresPreviewSubscriberRepository, postgresProductionSubscriberRepository, postgresSubscriberRepository } from '@/lib/early-access-v3'
import { createTurnstileVerifier } from '@/lib/early-access-turnstile-draft'

export const runtime = 'nodejs'

const stagingRef = 'pvjxpuasinftvhscxtrl'
const previewRole = 'hs_early_access_v3_preview'
const verifyTurnstile = createTurnstileVerifier()
let pool: Pool | undefined

function databasePool({ host, user, password, ca }: { host: string; user: string; password: string; ca: string }) {
 if (pool) return pool
 pool = new Pool({
  host, user, password, database: 'postgres', port: 5432,
  ssl: { ca, rejectUnauthorized: true },
  connectionTimeoutMillis: 2500, statement_timeout: 3000, query_timeout: 4000,
  max: 2, idleTimeoutMillis: 5000,
 })
 pool.on('error', () => console.warn('Early Access V3 idle database connection closed'))
 return pool
}

function stagingPool() {
 const host = process.env.HS_EARLY_ACCESS_V3_STAGING_DB_HOST
 const user = process.env.HS_EARLY_ACCESS_V3_STAGING_DB_USER
 const password = process.env.HS_EARLY_ACCESS_V3_STAGING_DB_PASSWORD
 const ca = process.env.HS_EARLY_ACCESS_V3_STAGING_DB_CA
 const direct = host === 'db.' + stagingRef + '.supabase.co' && user === previewRole
 const pooled = !!host && /^aws-[0-9]+-sa-east-1\.pooler\.supabase\.com$/.test(host) && user === previewRole + '.' + stagingRef
 if ((!direct && !pooled) || !host || !user || !password || !ca) return null
 return databasePool({ host, user, password, ca })
}

function closed(status: 404 | 503) {
 return new Response(null, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ accion: string }> }) {
 const { accion } = await params
 const purpose = earlyAccessV3Purpose(accion)
 if (!purpose && accion !== 'registro') return closed(404)

 const production = earlyAccessV3Production()
 if (production) {
  const operatorAccess = request.cookies.get(earlyAccessV3OperatorCookie)?.value
  const signup = purpose ? null : earlyAccessV3SignupProduction(process.env, operatorAccess)
  if (!purpose && !signup) return closed(404)
  const repository = postgresProductionSubscriberRepository(databasePool(production.database))
  if (signup) {
   const service = createV3Service(repository, brevoConfirmationMailer(signup.mailKey, fetch, signup.origin))
   const { testEmail } = signup
   const handler = createV3Handler({
    ...service,
    register: input => testEmail && parseV3(input)?.email !== testEmail
     ? Promise.resolve(false) : service.register(input),
   }, signup.origin,
    token => verifyTurnstile({ secret: signup.secret, hostname: new URL(signup.origin).hostname }, token),
    { requireAdult: true })
   return handler(request, 'register')
  }
  if (purpose) return createV3Handler({ async register() { return false }, consume: repository.consume }, production.origin)(request, purpose)
 }

 const preview = earlyAccessV3Preview()
 if (!preview) return closed(404)
 const database = stagingPool()
 if (!database) return closed(503)
 const repository = postgresSubscriberRepository(database)

 if (purpose) {
  const handler = createV3Handler({ async register() { return false }, consume: repository.consume }, preview.origin)
  return handler(request, purpose)
 }

 const secret = process.env.HS_EARLY_ACCESS_V3_TURNSTILE_SECRET
 const key = process.env.HS_EARLY_ACCESS_V3_BREVO_KEY
 const testEmail = process.env.HS_EARLY_ACCESS_V3_TEST_EMAIL
 const allowlisted = parseV3({
  email: testEmail, locale: 'es', consent: true, consentVersion: 'holy-shirt-news-email-v3',
 })
 if (!earlyAccessV3SignupPreview() || !secret || !key || !allowlisted) return closed(503)
 const service = createV3Service(
  postgresPreviewSubscriberRepository(database, allowlisted.email),
  brevoConfirmationMailer(key, fetch, preview.origin),
 )
 const handler = createV3Handler(service, preview.origin,
  token => verifyTurnstile({ secret, hostname: new URL(preview.origin).hostname }, token))
 return handler(request, 'register')
}
