import { createBrowserClient } from '@supabase/ssr'
import type { Database } from './database.types'

export function createClient() {
  return createBrowserClient<Database>(
    "https://evzdnnoryffsjpvtacio.supabase.co",
    "sb_publishable_L1apkQ2zKPOinuFgpUrKtw_YKP1lyWh"
  )
}
DEBUG: hardcode Supabase URL and key
