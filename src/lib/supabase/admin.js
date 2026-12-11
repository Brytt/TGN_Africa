import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { getSupabaseAdminConfig } from './config'
/* global process */

export function createAdminClient() {
  const { url, secretKey } = getSupabaseAdminConfig()
  return createClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}
