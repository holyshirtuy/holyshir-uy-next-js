import { earlyAccessConfig } from '@/lib/early-access'
import { handleEarlyAccess } from '@/lib/early-access-server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function POST(request: Request) {
 return handleEarlyAccess(request, earlyAccessConfig(process.env))
}
