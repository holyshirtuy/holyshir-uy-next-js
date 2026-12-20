import 'server-only'
import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { manualLaunchConfig } from './manual-launch'

export function readManualLaunch() {
 const launch = manualLaunchConfig(process.env)
 if (launch?.mode === 'consultation') {
  try {
   if (launch.photos.some(photo => {
    const file = join(process.cwd(), 'public', photo.slice(1))
    return !existsSync(file) || !statSync(file).isFile() || statSync(file).size <= 0
   })) return null
  } catch { return null }
 }
 return launch
}
