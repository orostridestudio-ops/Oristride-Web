import DOMPurify from 'dompurify'

/** Lọc HTML bài viết giống hệt launcher, để phần xem trước khớp với những gì người chơi thấy. */
export function sanitizeArticle(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['h2', 'h3', 'p', 'br', 'strong', 'em', 'u', 's', 'a', 'ul', 'ol', 'li', 'blockquote', 'hr', 'img'],
    ALLOWED_ATTR: ['href', 'src', 'alt', 'title'],
    ALLOWED_URI_REGEXP: /^https?:\/\//i
  })
}
