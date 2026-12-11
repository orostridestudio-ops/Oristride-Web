import DOMPurify from 'dompurify'
import { esc } from './ui'

// Link trong nội dung mở tab mới; ảnh tải lười.
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    node.setAttribute('target', '_blank')
    node.setAttribute('rel', 'noopener noreferrer')
  }
  if (node.tagName === 'IMG') node.setAttribute('loading', 'lazy')
})

/** Cùng danh sách thẻ được phép như phần xem trước của CMS (apps/admin/src/lib/article.ts). */
export function sanitizeRich(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['h2', 'h3', 'p', 'br', 'strong', 'em', 'u', 's', 'a', 'ul', 'ol', 'li', 'blockquote', 'hr', 'img'],
    ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'target', 'rel', 'loading'],
    ALLOWED_URI_REGEXP: /^https?:\/\//i
  })
}

/** Mô tả game: HTML có định dạng từ CMS, hoặc chữ thường (dữ liệu cũ) → đoạn văn. */
export function richOrText(value: string): string {
  if (/<(p|h[23]|ul|ol|blockquote|strong|em|br)[\s>/]/i.test(value)) return sanitizeRich(value)
  return value
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('')
}
