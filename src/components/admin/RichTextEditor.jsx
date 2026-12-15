'use client'

import { useEffect, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Link from '@tiptap/extension-link'
import Underline from '@tiptap/extension-underline'
import TextAlign from '@tiptap/extension-text-align'
import Superscript from '@tiptap/extension-superscript'
import Subscript from '@tiptap/extension-subscript'
import { Table } from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableHeader from '@tiptap/extension-table-header'
import TableCell from '@tiptap/extension-table-cell'
import { articleWordCount, sanitizeArticleHtml } from '../../lib/article-html'
import { ArticleImage, ArticleParagraphFormatting, ArticleTextHighlight } from './article-editor-extensions'

function ToolButton({ active = false, disabled = false, icon, label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg transition ${
        active ? 'bg-midnight-navy text-white' : 'text-slate-500 hover:bg-white hover:text-midnight-navy'
      } disabled:pointer-events-none disabled:opacity-35`}
    >
      <span className="material-symbols-outlined text-[18px]">{icon}</span>
    </button>
  )
}

function Divider() {
  return <span className="mx-1 h-6 w-px shrink-0 bg-slate-200" aria-hidden="true" />
}

function HighlightButton({ color, active, onClick }) {
  const swatch = {
    yellow: 'bg-amber-300',
    green: 'bg-emerald-300',
    blue: 'bg-sky-300',
    pink: 'bg-pink-300',
  }[color]
  const label = `${color[0].toUpperCase()}${color.slice(1)} highlight`

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg transition ${active ? 'bg-midnight-navy/10 ring-1 ring-midnight-navy/25' : 'text-slate-500 hover:bg-white'}`}
    >
      <span className={`h-4 w-4 rounded-sm border border-black/10 ${swatch}`} />
    </button>
  )
}

export default function RichTextEditor({ value, bodyFormat = 'html', onChange }) {
  const imageInputRef = useRef(null)
  const [uploadingImage, setUploadingImage] = useState(false)
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] } }),
      Link.configure({ openOnClick: false, autolink: true, defaultProtocol: 'https' }),
      Underline,
      TextAlign.configure({ types: ['heading', 'paragraph'], alignments: ['left', 'center', 'right', 'justify'] }),
      Superscript,
      Subscript,
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      ArticleParagraphFormatting,
      ArticleImage,
      ArticleTextHighlight,
    ],
    content: sanitizeArticleHtml(value, { plain: bodyFormat === 'plain' }),
    editorProps: {
      attributes: {
        id: 'publication-body',
        class: 'tgn-rich-editor min-h-[460px] px-5 py-5 text-[16px] leading-7 text-slate-800 outline-none',
        'aria-label': 'Publication body',
      },
      transformPastedHTML: (html) => sanitizeArticleHtml(html),
    },
    onUpdate: ({ editor: currentEditor }) => onChange(sanitizeArticleHtml(currentEditor.getHTML())),
  })

  useEffect(() => {
    if (!editor) return
    const cleanedValue = sanitizeArticleHtml(value, { plain: bodyFormat === 'plain' })
    if (cleanedValue !== sanitizeArticleHtml(editor.getHTML())) {
      editor.commands.setContent(cleanedValue, { emitUpdate: false })
    }
  }, [bodyFormat, editor, value])

  if (!editor) return <div className="min-h-[520px] animate-pulse bg-slate-50" aria-label="Loading writing editor" />

  const setLink = () => {
    const previousUrl = editor.getAttributes('link').href || ''
    const url = window.prompt('Enter the link address', previousUrl)
    if (url === null) return
    if (!url.trim()) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run()
      return
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run()
  }

  const insertArticleImage = async (event) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (!file) return

    const suggestedAlt = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim()
    const alt = window.prompt('Add a short image description for readers. Leave blank if the image is decorative.', suggestedAlt)
    if (alt === null) return

    setUploadingImage(true)
    try {
      const form = new FormData()
      form.set('file', file)
      form.set('bucket', 'publication-media')
      form.set('purpose', 'article-body')
      const response = await fetch('/api/admin/upload', { method: 'POST', body: form })
      const result = await response.json()
      if (!response.ok) {
        window.alert(result.error || 'Image upload failed')
        return
      }
      editor.chain().focus().insertContent({
        type: 'articleImage',
        attrs: { src: result.path, alt: alt.trim() },
      }).run()
    } catch {
      window.alert('Unable to upload this image. Please try again.')
    } finally {
      setUploadingImage(false)
    }
  }

  const activeBlock = editor.isActive('heading') ? 'heading' : 'paragraph'
  const activeBlockAttributes = editor.getAttributes(activeBlock)
  const currentLineSpacing = activeBlockAttributes.lineSpacing || '1.75'
  const currentIndent = Number(activeBlockAttributes.indentLevel) || 0
  const updateBlock = (attributes) => editor.chain().focus().updateAttributes(activeBlock, attributes).run()
  const canIndent = editor.isActive('paragraph') || editor.isActive('heading')

  const tools = [
    { icon: 'format_bold', label: 'Bold', active: editor.isActive('bold'), run: () => editor.chain().focus().toggleBold().run() },
    { icon: 'format_italic', label: 'Italic', active: editor.isActive('italic'), run: () => editor.chain().focus().toggleItalic().run() },
    { icon: 'format_underlined', label: 'Underline', active: editor.isActive('underline'), run: () => editor.chain().focus().toggleUnderline().run() },
    { icon: 'strikethrough_s', label: 'Strikethrough', active: editor.isActive('strike'), run: () => editor.chain().focus().toggleStrike().run() },
    { icon: 'superscript', label: 'Superscript', active: editor.isActive('superscript'), run: () => editor.chain().focus().toggleSuperscript().run() },
    { icon: 'subscript', label: 'Subscript', active: editor.isActive('subscript'), run: () => editor.chain().focus().toggleSubscript().run() },
  ]

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 focus-within:border-midnight-navy/40 focus-within:ring-2 focus-within:ring-midnight-navy/10">
        <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-100 bg-slate-50/80 px-3 py-2" role="toolbar" aria-label="Writing tools">
        <ToolButton icon="undo" label="Undo" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()} />
        <ToolButton icon="redo" label="Redo" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()} />
        <Divider />
        <ToolButton icon="notes" label="Paragraph" active={editor.isActive('paragraph')} onClick={() => editor.chain().focus().setParagraph().run()} />
        <ToolButton icon="format_h2" label="Heading 2" active={editor.isActive('heading', { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} />
        <ToolButton icon="format_h3" label="Heading 3" active={editor.isActive('heading', { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} />
        <Divider />
        {tools.map((tool) => <ToolButton key={tool.label} {...tool} onClick={tool.run} />)}
        <Divider />
        <ToolButton icon="format_list_bulleted" label="Bulleted list" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()} />
        <ToolButton icon="format_list_numbered" label="Numbered list" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()} />
        <ToolButton icon="format_quote" label="Blockquote" active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()} />
        <ToolButton icon="link" label="Add or edit link" active={editor.isActive('link')} onClick={setLink} />
        <ToolButton icon="horizontal_rule" label="Horizontal rule" onClick={() => editor.chain().focus().setHorizontalRule().run()} />
        <Divider />
        <label className="sr-only" htmlFor="article-line-spacing">Line spacing</label>
        <select
          id="article-line-spacing"
          aria-label="Line spacing"
          title="Line spacing"
          value={currentLineSpacing}
          onChange={(event) => updateBlock({ lineSpacing: event.target.value })}
          className="h-9 shrink-0 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-600 outline-none focus:border-midnight-navy/40"
        >
          <option value="1">Single spacing</option>
          <option value="1.15">1.15 spacing</option>
          <option value="1.5">1.5 spacing</option>
          <option value="1.75">1.75 spacing</option>
          <option value="2">Double spacing</option>
        </select>
        <ToolButton icon="format_indent_decrease" label="Decrease indent" disabled={!canIndent || currentIndent === 0} onClick={() => updateBlock({ indentLevel: Math.max(0, currentIndent - 1) })} />
        <ToolButton icon="format_indent_increase" label="Increase indent" disabled={!canIndent || currentIndent >= 4} onClick={() => updateBlock({ indentLevel: Math.min(4, currentIndent + 1) })} />
        <Divider />
        {[
          ['format_align_left', 'Align left', 'left'],
          ['format_align_center', 'Align center', 'center'],
          ['format_align_right', 'Align right', 'right'],
          ['format_align_justify', 'Justify', 'justify'],
        ].map(([icon, label, alignment]) => (
          <ToolButton key={alignment} icon={icon} label={label} active={editor.isActive({ textAlign: alignment })} onClick={() => editor.chain().focus().setTextAlign(alignment).run()} />
        ))}
        <Divider />
        {['yellow', 'green', 'blue', 'pink'].map((color) => (
          <HighlightButton key={color} color={color} active={editor.isActive('articleTextHighlight', { color })} onClick={() => editor.chain().focus().toggleMark('articleTextHighlight', { color }).run()} />
        ))}
        <Divider />
        <ToolButton icon="image" label={uploadingImage ? 'Uploading image' : 'Insert image'} disabled={uploadingImage} onClick={() => imageInputRef.current?.click()} />
        <input ref={imageInputRef} type="file" accept="image/*" onChange={insertArticleImage} className="sr-only" tabIndex={-1} aria-label="Choose an image for the article body" />
        <ToolButton icon="table" label="Insert table" onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} />
        <ToolButton icon="format_clear" label="Clear formatting" onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()} />
      </div>
      <EditorContent editor={editor} />
      <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-2 text-right text-xs text-slate-400">
        {articleWordCount(editor.getHTML()).toLocaleString()} words
      </div>
    </div>
  )
}
