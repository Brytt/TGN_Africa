import { NextResponse } from 'next/server'
import { failure, requireStaff } from '../../../../src/lib/http'

async function countEvents(supabase, table, eventType, from, to) {
  return supabase
    .from(table)
    .select('id', { count: 'exact', head: true })
    .eq('event_type', eventType)
    .gte('created_at', from)
    .lte('created_at', to)
}

export async function GET(request) {
  const auth = await requireStaff(['admin', 'editor'])
  if (auth.error) return auth.error

  const params = new URL(request.url).searchParams
  const from = new Date(params.get('from') || '')
  const to = new Date(params.get('to') || '')
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to) {
    return failure('A valid reporting date range is required.')
  }

  const results = await Promise.all([
    countEvents(auth.supabase, 'analytics_events', 'page_view', from.toISOString(), to.toISOString()),
    countEvents(auth.supabase, 'sermon_analytics_events', 'page_view', from.toISOString(), to.toISOString()),
    countEvents(auth.supabase, 'sermon_analytics_events', 'listen', from.toISOString(), to.toISOString()),
    countEvents(auth.supabase, 'sermon_analytics_events', 'watch', from.toISOString(), to.toISOString()),
  ])
  const failed = results.find((result) => result.error)
  if (failed) return failure(failed.error, 500)

  return NextResponse.json({
    publicationViews: results[0].count || 0,
    sermonViews: results[1].count || 0,
    sermonListens: results[2].count || 0,
    sermonWatches: results[3].count || 0,
  })
}
