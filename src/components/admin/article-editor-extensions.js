import { Extension, Mark, Node, mergeAttributes } from '@tiptap/core'

const LINE_SPACING_VALUES = new Set(['1', '1.15', '1.5', '1.75', '2'])
const HIGHLIGHT_COLORS = new Set(['yellow', 'green', 'blue', 'pink'])

export const ArticleParagraphFormatting = Extension.create({
  name: 'articleParagraphFormatting',

  addGlobalAttributes() {
    return [{
      types: ['paragraph', 'heading'],
      attributes: {
        lineSpacing: {
          default: null,
          parseHTML: (element) => {
            const value = element.getAttribute('data-line-spacing')
            return LINE_SPACING_VALUES.has(value) ? value : null
          },
          renderHTML: ({ lineSpacing }) => LINE_SPACING_VALUES.has(lineSpacing)
            ? { 'data-line-spacing': lineSpacing }
            : {},
        },
        indentLevel: {
          default: 0,
          parseHTML: (element) => {
            const value = Number(element.getAttribute('data-indent'))
            return Number.isInteger(value) && value >= 1 && value <= 4 ? value : 0
          },
          renderHTML: ({ indentLevel }) => Number.isInteger(indentLevel) && indentLevel >= 1 && indentLevel <= 4
            ? { 'data-indent': String(indentLevel) }
            : {},
        },
      },
    }]
  },
})

export const ArticleImage = Node.create({
  name: 'articleImage',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      src: { default: null },
      alt: { default: '' },
      title: { default: null },
    }
  },

  parseHTML() {
    return [{ tag: 'img[src]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['img', mergeAttributes(HTMLAttributes)]
  },
})

export const ArticleTextHighlight = Mark.create({
  name: 'articleTextHighlight',

  addAttributes() {
    return {
      color: {
        default: 'yellow',
        parseHTML: (element) => {
          const value = element.getAttribute('data-highlight')
          return HIGHLIGHT_COLORS.has(value) ? value : 'yellow'
        },
        renderHTML: ({ color }) => HIGHLIGHT_COLORS.has(color)
          ? { 'data-highlight': color }
          : { 'data-highlight': 'yellow' },
      },
    }
  },

  parseHTML() {
    return [...HIGHLIGHT_COLORS].map((color) => ({
      tag: `mark[data-highlight="${color}"]`,
      attrs: { color },
    }))
  },

  renderHTML({ HTMLAttributes }) {
    return ['mark', mergeAttributes(HTMLAttributes), 0]
  },
})
