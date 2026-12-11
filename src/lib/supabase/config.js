/* global process */

export function getSupabasePublicConfig() {
  // Prefer the canonical server variable names. The NEXT_PUBLIC aliases are
  // retained for deployments that still provide the older names.
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  if (!url) throw new Error('SUPABASE_URL is not configured')
  if (!publishableKey) throw new Error('SUPABASE_PUBLISHABLE_KEY is not configured')

  return { url, publishableKey }
}

export function getSupabaseAdminConfig() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  const secretKey = process.env.SUPABASE_SECRET_KEY

  if (!url) throw new Error('SUPABASE_URL is not configured')
  if (!secretKey) throw new Error('SUPABASE_SECRET_KEY is not configured')

  return { url, secretKey }
}
