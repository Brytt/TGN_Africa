import AnalyticsManager from '../../../src/components/admin/AnalyticsManager'
import { getAnalyticsEvents, getAuthors, getEditorialTasks, getNewsletterSubscribers, getPublications, getSermonAnalyticsEvents, getSermonAnalyticsTotals, getSermons } from '../../../src/lib/data'

export const metadata = {
  title: 'Analytics & Reports',
}

export default async function AdminAnalyticsPage() {
  const [publications, tasks, authors, analyticsEvents, sermonAnalyticsEvents, sermonAnalyticsTotals, sermons, subscribers] = await Promise.all([
    getPublications({ admin: true, summary: true }),
    getEditorialTasks(),
    getAuthors({ admin: true }),
    getAnalyticsEvents(),
    getSermonAnalyticsEvents(),
    getSermonAnalyticsTotals(),
    getSermons({ admin: true }),
    getNewsletterSubscribers(),
  ])
  return <AnalyticsManager publications={publications} editorialTasks={tasks} authors={authors} analyticsEvents={analyticsEvents} sermonAnalyticsEvents={sermonAnalyticsEvents} sermonAnalyticsTotals={sermonAnalyticsTotals} sermons={sermons} subscribers={subscribers} />
}
