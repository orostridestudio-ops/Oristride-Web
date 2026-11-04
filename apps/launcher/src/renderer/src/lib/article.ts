import DOMPurify from 'dompurify'

// Mọi link trong bài mở bằng trình duyệt ngoài (main process chặn mở cửa sổ mới trong launcher).
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    node.setAttribute('target', '_blank')
    node.setAttribute('rel', 'noopener noreferrer')
  }
  if (node.tagName === 'IMG') node.setAttribute('loading', 'lazy')
})

/**
 * Lọc HTML bài viết từ CMS: chỉ giữ thẻ định dạng cơ bản, link/ảnh http(s).
 * Không có script, iframe, style, sự kiện onclick… dù nội dung bị chèn mã độc.
 * Giữ danh sách này giống apps/admin/src/lib/article.ts để phần xem trước trong CMS khớp.
 */
export function sanitizeArticle(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['h2', 'h3', 'p', 'br', 'strong', 'em', 'u', 's', 'a', 'ul', 'ol', 'li', 'blockquote', 'hr', 'img'],
    ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'target', 'rel', 'loading'],
    ALLOWED_URI_REGEXP: /^https?:\/\//i
  })
}
