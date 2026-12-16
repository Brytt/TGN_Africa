import AnalyticsManager from '../../src/components/admin/AnalyticsManager'
import { getAnalyticsEvents, getAuthors, getEditorialTasks, getNewsletterSubscribers, getPublications, getSermonAnalyticsEvents, getSermonAnalyticsTotals, getSermons } from '../../src/lib/data'
import { getDailyEsvPassage } from '../../src/lib/esv'

export default async function AdminPage() {
  const [publications, tasks, authors, analyticsEvents, sermonAnalyticsEvents, sermonAnalyticsTotals, sermons, subscribers, dailyScripture] = await Promise.all([
    getPublications({ admin: true, summary: true }),
    getEditorialTasks(),
    getAuthors({ admin: true }),
    getAnalyticsEvents(),
    getSermonAnalyticsEvents(),
    getSermonAnalyticsTotals(),
    getSermons({ admin: true }),
    getNewsletterSubscribers(),
    getDailyEsvPassage(),
  ])
  return <AnalyticsManager publications={publications} editorialTasks={tasks} authors={authors} analyticsEvents={analyticsEvents} sermonAnalyticsEvents={sermonAnalyticsEvents} sermonAnalyticsTotals={sermonAnalyticsTotals} sermons={sermons} subscribers={subscribers} dailyScripture={dailyScripture} />
}
