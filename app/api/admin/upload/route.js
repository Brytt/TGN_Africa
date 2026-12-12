import { NextResponse } from 'next/server'
import sharp from 'sharp'
import { failure, requireStaff } from '../../../../src/lib/http'

export async function POST(request) {
  const auth = await requireStaff()
  if (auth.error) return auth.error
  const form = await request.formData()
  const file = form.get('file')
  const bucket = form.get('bucket')
  if (!(file instanceof File)) return failure('File is required')
  if (!['author-avatars', 'publication-media'].includes(bucket)) return failure('Invalid storage bucket')
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return failure('Only JPG, PNG, and WebP images are supported')
  const maximumSize = bucket === 'author-avatars' ? 5 * 1024 * 1024 : 10 * 1024 * 1024
  if (file.size <= 0 || file.size > maximumSize) return failure(`Image must be smaller than ${bucket === 'author-avatars' ? '5 MB' : '10 MB'}.`, 413)
  let uploadBody = file
  let contentType = file.type
  let extension = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  if (bucket === 'publication-media' && form.get('purpose') === 'article-cover') {
    try {
      uploadBody = await sharp(Buffer.from(await file.arrayBuffer()))
        .rotate()
        .resize(1600, 900, { fit: 'cover', position: 'centre' })
        .webp({ quality: 86 })
        .toBuffer()
    } catch {
      return failure('This image could not be processed. Please try another JPG, PNG, or WebP image.', 422)
    }
    contentType = 'image/webp'
    extension = 'webp'
  }
  const path = `${auth.user.id}/${crypto.randomUUID()}.${extension}`
  const { error } = await auth.supabase.storage.from(bucket).upload(path, uploadBody, { contentType, upsert: false })
  if (error) return failure(error)
  const { data } = auth.supabase.storage.from(bucket).getPublicUrl(path)
  return NextResponse.json({ path: data.publicUrl })
}
