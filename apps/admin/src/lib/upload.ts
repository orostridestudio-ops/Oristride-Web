import { supabase } from './supabase'

const MAX_BYTES = 10 * 1024 * 1024
const ALLOWED = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']

/**
 * Upload ảnh vào bucket `media` (công khai) và trả về link xem ảnh.
 * Tên file ngẫu nhiên để không bao giờ ghi đè ảnh cũ (link cũ trong bài viết vẫn sống).
 */
export async function uploadImage(file: File, folder: string): Promise<string> {
  if (!ALLOWED.includes(file.type)) throw new Error('Only PNG, JPG, WEBP or GIF images are allowed.')
  if (file.size > MAX_BYTES) throw new Error('Image is larger than 10 MB. Compress it first (e.g. squoosh.app).')
  const ext = file.type.split('/')[1]!.replace('jpeg', 'jpg')
  const now = new Date()
  const path = `${folder}/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from('media').upload(path, file, {
    contentType: file.type,
    cacheControl: '31536000',
    upsert: false
  })
  if (error) {
    if (/row-level security|unauthorized|403/i.test(error.message)) throw new Error('Your account is not allowed to upload images.')
    throw new Error(error.message)
  }
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl
}
