import { earlyAccessV3Preview, earlyAccessV3Purpose } from '@/lib/early-access-v3-preview'
import { Pool } from 'pg'
import { createV3Handler, postgresSubscriberRepository } from '@/lib/early-access-v3'

export const runtime = 'nodejs'

let pool: Pool | undefined

function stagingPool() {
 const host = process.env.HS_EARLY_ACCESS_V3_STAGING_DB_HOST
 const user = process.env.HS_EARLY_ACCESS_V3_STAGING_DB_USER
 const password = process.env.HS_EARLY_ACCESS_V3_STAGING_DB_PASSWORD
 if (host !== 'db.pvjxpuasinftvhscxtrl.supabase.co' ||
     user !== 'hs_early_access_v3_preview' || !password) return null
 return pool ??= new Pool({
  host, user, password, database: 'postgres',
  ssl: { rejectUnauthorized: true },
  connectionTimeoutMillis: 2500, statement_timeout: 3000,
  max: 2, idleTimeoutMillis: 5000,
 })
}

export async function POST(request: Request, { params }: { params: Promise<{ accion: string }> }) {
 const preview = earlyAccessV3Preview()
 const purpose = earlyAccessV3Purpose((await params).accion)
 if (!preview || !purpose) return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } })

 const database = stagingPool()
 if (!database) return new Response(null, { status: 503, headers: { 'Cache-Control': 'no-store' } })
 const repository = postgresSubscriberRepository(database)
 const handler = createV3Handler({
  async register() { return false },
  consume: repository.consume,
 }, preview.origin)
 return handler(request, purpose)
}
