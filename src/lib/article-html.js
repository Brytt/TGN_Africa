import sanitizeHtmlLibrary from 'sanitize-html'

export const ARTICLE_TAGS = [
  'p', 'br', 'h2', 'h3', 'strong', 'b', 'em', 'i', 'u', 's', 'mark',
  'blockquote', 'ul', 'ol', 'li', 'a', 'figure', 'figcaption', 'img',
  'hr', 'sup', 'sub', 'code', 'pre', 'table', 'thead', 'tbody', 'tfoot',
  'tr', 'th', 'td',
]

export const ARTICLE_ATTRIBUTES = {
  a: ['href', 'title', 'target', 'rel'],
  img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
  mark: ['data-highlight'],
  th: ['colspan', 'rowspan', 'scope'],
  td: ['colspan', 'rowspan'],
  p: ['style', 'data-line-spacing', 'data-indent'],
  h2: ['style', 'data-line-spacing', 'data-indent'],
  h3: ['style', 'data-line-spacing', 'data-indent'],
}

const ARTICLE_LINE_SPACINGS = new Set(['1', '1.15', '1.5', '1.75', '2'])
const ARTICLE_HIGHLIGHT_COLORS = new Set(['yellow', 'green', 'blue', 'pink'])

function sanitizeParagraphAttributes(tagName, attribs) {
  const safeAttributes = { ...attribs }
  if (!ARTICLE_LINE_SPACINGS.has(safeAttributes['data-line-spacing'])) delete safeAttributes['data-line-spacing']
  const indent = Number(safeAttributes['data-indent'])
  if (!Number.isInteger(indent) || indent < 1 || indent > 4) delete safeAttributes['data-indent']
  return { tagName, attribs: safeAttributes }
}

const LEGACY_TGN_HOSTS = new Set([
  'tgnghana.org',
  'www.tgnghana.org',
  'thegospelnetwork.wordpress.com',
  'www.thegospelnetwork.wordpress.com',
  'thegospelnetworkgh.com',
  'www.thegospelnetworkgh.com',
])

const LEGACY_TGN_DOWNLOADS = new Map([
  [
    'thegospelnetwork.files.wordpress.com/2017/04/christ-our-sin-bearer_the-lamb-of-god.pdf',
    '/downloads/christ-our-sin-bearer-the-lamb-of-god.pdf',
  ],
  [
    'thegospelnetwork.wordpress.com/wp-content/uploads/2017/04/christ-our-sin-bearer_the-lamb-of-god.pdf',
    '/downloads/christ-our-sin-bearer-the-lamb-of-god.pdf',
  ],
  [
    'thegospelnetwork.files.wordpress.com/2016/12/a-child-is-born_a-son-is-given1.pdf',
    '/downloads/a-child-is-born-a-son-is-given.pdf',
  ],
  [
    'thegospelnetwork.wordpress.com/wp-content/uploads/2016/12/a-child-is-born_a-son-is-given1.pdf',
    '/downloads/a-child-is-born-a-son-is-given.pdf',
  ],
  [
    'tgnghana.org/wp-content/uploads/2026/04/christ_our_sin_bearer.pdf',
    '/downloads/christ-our-sin-bearer.pdf',
  ],
])

function cleanImportedHref(value) {
  return String(value)
    .trim()
    .replace(/^\\?&quot;/i, '')
    .replace(/\\?&quot;$/i, '')
    .replace(/^http:\/\/\\?&quot;(?=https?:\/\/)/i, '')
}

export function normalizeArticleHref(value = '') {
  const href = cleanImportedHref(value)
  if (!/^https?:\/\//i.test(href)) return href

  try {
    const url = new URL(href)
    const downloadKey = `${url.hostname.toLowerCase()}${url.pathname.toLowerCase()}`
    const localDownload = LEGACY_TGN_DOWNLOADS.get(downloadKey)
    if (localDownload) return localDownload
    if (!LEGACY_TGN_HOSTS.has(url.hostname.toLowerCase())) return href

    const segments = url.pathname.split('/').filter(Boolean)
    if (!segments.length) return '/articles'
    if (segments[0].toLowerCase() === 'wp-content') return href

    const legacySlug = [...segments].reverse().map((segment) => decodeURIComponent(segment)).find((segment) => segment !== ']') || ''
    const slug = legacySlug
      .replace(/[^a-z0-9-]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase()

    if (!slug) return '/articles'
    if (slug === 'about') return '/about'
    return `/articles/${slug}`
  } catch {
    return href
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}

export function plainTextToHtml(value = '') {
  return String(value)
    .replace(/\r\n?/g, '\n')
    .trim()
    .split(/\n{2,}/)
    .filter(Boolean)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replaceAll('\n', '<br>')}</p>`)
    .join('')
}

export function sanitizeArticleHtml(value = '', { plain = false } = {}) {
  const source = plain ? plainTextToHtml(value) : String(value)
  return sanitizeHtmlLibrary(source, {
    allowedTags: ARTICLE_TAGS,
    allowedAttributes: ARTICLE_ATTRIBUTES,
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: { img: ['http', 'https'] },
    allowProtocolRelative: false,
    disallowedTagsMode: 'discard',
    transformTags: {
      h1: 'h2',
      h4: 'h3',
      h5: 'h3',
      h6: 'h3',
      b: 'strong',
      i: 'em',
      p: sanitizeParagraphAttributes,
      h2: sanitizeParagraphAttributes,
      h3: sanitizeParagraphAttributes,
      mark: (tagName, attribs) => ({
        tagName,
        attribs: ARTICLE_HIGHLIGHT_COLORS.has(attribs['data-highlight'])
          ? { 'data-highlight': attribs['data-highlight'] }
          : {},
      }),
      a: (tagName, attribs) => {
        const href = normalizeArticleHref(attribs.href || '')
        const external = /^https?:\/\//i.test(href)
        const safeAttribs = { ...attribs }
        delete safeAttribs.target
        delete safeAttribs.rel
        return {
          tagName,
          attribs: {
            ...safeAttribs,
            href,
            ...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {}),
          },
        }
      },
      img: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, loading: attribs.loading || 'lazy' },
      }),
    },
    allowedStyles: {
      p: { 'text-align': [/^(left|center|right|justify)$/] },
      h2: { 'text-align': [/^(left|center|right|justify)$/] },
      h3: { 'text-align': [/^(left|center|right|justify)$/] },
    },
  }).trim()
}

export function articlePlainText(value = '') {
  const spacedHtml = String(value)
    .replace(/<\s*br\s*\/?\s*>/gi, ' ')
    .replace(/<\s*\/\s*(p|div|h[1-6]|blockquote|li|figcaption|pre|tr|td|th)\s*>/gi, ' ')
  return sanitizeHtmlLibrary(spacedHtml, { allowedTags: [], allowedAttributes: {} })
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function articleWordCount(value = '') {
  const text = articlePlainText(value)
  return text ? text.split(/\s+/).length : 0
}
