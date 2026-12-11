import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { getSupabasePublicConfig } from './config'
/* global process */

let publicClient

export function createPublicClient() {
  if (!publicClient) {
    const { url, publishableKey } = getSupabasePublicConfig()
    publicClient = createClient(
      url,
      publishableKey,
      { auth: { autoRefreshToken: false, persistSession: false } },
    )
  }
  return publicClient
}
