export const DEFAULT_PUBLICATION_IMAGE = '/images/publications/default-article.jpg'

const LEGACY_PUBLICATION_FALLBACKS = new Set([
  '/images/publications/featured-study.jpg',
  '/images/publications/fallbacks/scripture-dawn.jpg',
  '/images/publications/fallbacks/congregational-worship.jpg',
  '/images/publications/fallbacks/pastoral-teaching.jpg',
  '/images/publications/fallbacks/prayer-at-sunrise.jpg',
  '/images/publications/fallbacks/bible-study-fellowship.jpg',
  '/images/publications/fallbacks/communion-table.jpg',
])

export function getPublicationImage(image) {
  const path = typeof image === 'string' ? image.trim() : ''
  const pointsToUnavailableStorage = path.includes('eiltvtbrbtfhegrvlgdb.supabase.co')
  return !path || pointsToUnavailableStorage || LEGACY_PUBLICATION_FALLBACKS.has(path)
    ? DEFAULT_PUBLICATION_IMAGE
    : path
}
