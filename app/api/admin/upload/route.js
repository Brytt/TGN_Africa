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
  const maximumSize = 50 * 1024 * 1024
  if (file.size <= 0 || file.size > maximumSize) return failure('Image must be smaller than 50 MB.', 413)

  const isArticleCover = bucket === 'publication-media' && form.get('purpose') === 'article-cover'
  let uploadBody
  try {
    const input = Buffer.from(await file.arrayBuffer())
    const image = sharp(input, { limitInputPixels: 100_000_000 }).rotate()
    const metadata = await image.metadata()
    if (!metadata.format || !metadata.width || !metadata.height) {
      return failure('This file could not be read as a valid image.', 422)
    }
    const resized = isArticleCover
      ? image.resize(1600, 900, { fit: 'cover', position: 'centre' })
      : image.resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
    uploadBody = await resized.webp({ quality: 86 }).toBuffer()
  } catch {
    return failure('This image format is not supported or the file is damaged. Please choose another image.', 422)
  }

  // Make a plain ArrayBuffer for fetch/Supabase; native image libraries may
  // return buffers backed by shared memory that fetch refuses as a body.
  const uploadBytes = new Uint8Array(uploadBody.byteLength)
  uploadBytes.set(uploadBody)
  const path = `${auth.user.id}/${crypto.randomUUID()}.webp`
  const { error } = await auth.supabase.storage.from(bucket).upload(path, uploadBytes.buffer, { contentType: 'image/webp', upsert: false })
  if (error) return failure(error)
  const { data } = auth.supabase.storage.from(bucket).getPublicUrl(path)
  return NextResponse.json({ path: data.publicUrl })
}
