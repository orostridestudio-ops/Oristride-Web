import '../style.css'
import '../site/site.css'
import DOMPurify from 'dompurify'
import { formatDate, getGame, getNews } from '../site/data'
import { $, emptyState, errorState, esc, initSite, safeUrl } from '../site/ui'

initSite()

// Link trong bài mở tab mới; ảnh tải lười.
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    node.setAttribute('target', '_blank')
    node.setAttribute('rel', 'noopener noreferrer')
  }
  if (node.tagName === 'IMG') node.setAttribute('loading', 'lazy')
})

/** Cùng danh sách thẻ được phép như launcher (apps/launcher/src/renderer/src/lib/article.ts) và CMS. */
function sanitizeArticle(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['h2', 'h3', 'p', 'br', 'strong', 'em', 'u', 's', 'a', 'ul', 'ol', 'li', 'blockquote', 'hr', 'img'],
    ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'target', 'rel', 'loading'],
    ALLOWED_URI_REGEXP: /^https?:\/\//i
  })
}

const id = location.pathname.match(/^\/news\/([0-9a-f-]{36})/)?.[1]

async function main(): Promise<void> {
  const root = $('#article')!
  const notFound = (): void => {
    document.title = 'Article not found · Orostride Studio'
    root.innerHTML = `${emptyState('Article not found', 'It may have been removed or the link is wrong.')}<p><a class="text-link" href="/news/">← All news</a></p>`
  }
  if (!id) return notFound()
  try {
    const n = await getNews(id)
    if (!n) return notFound()
    const game = n.game_id ? await getGame(n.game_id).catch(() => null) : null
    document.title = `${n.title} · Orostride Studio`
    document.querySelector('meta[name="description"]')?.setAttribute('content', n.summary || n.title)

    const img = safeUrl(n.image_url)
    const link = safeUrl(n.url)
    const body = sanitizeArticle(n.body_html)
    root.innerHTML = `<article class="article">
      <a class="text-link back" href="/news/">← All news</a>
      <p class="eyebrow">${game ? `<a href="/games/${esc(game.id)}">${esc(game.title)}</a>` : 'Studio'} · <time datetime="${esc(n.published_at)}">${formatDate(n.published_at)}</time></p>
      <h1>${esc(n.title)}</h1>
      ${n.summary ? `<p class="intro">${esc(n.summary)}</p>` : ''}
      ${img ? `<img class="article-img fade-img" src="${esc(img)}" alt="" />` : ''}
      ${body ? `<div class="prose rich">${body}</div>` : ''}
      ${link ? `<p><a class="button primary" href="${esc(link)}" target="_blank" rel="noopener">Read the full post →</a></p>` : ''}
    </article>`
  } catch (e) {
    root.innerHTML = errorState(e)
  }
}

void main()
