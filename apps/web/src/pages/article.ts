import '../style.css'
import '../site/site.css'
import { formatDate, getGame, getNews, listGames, listNews, onDataChange } from '../site/data'
import { sanitizeRich } from '../site/rich'
import { $, emptyState, errorState, esc, gameUrl, initSite, newsCard, observeReveal, safeUrl } from '../site/ui'
import { adSlot, fillAds } from '../site/ad-choices'

initSite()

const id = new URLSearchParams(location.search).get('id')

/** Thời gian đọc ước tính (khoảng 220 từ / phút). */
function readingTime(html: string): string {
  const words = html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length
  return `${Math.max(1, Math.round(words / 220))} min read`
}

async function main(): Promise<void> {
  const root = $('#article')!
  const notFound = (): void => {
    document.title = 'Article not found · Orostride Studio'
    root.innerHTML = `<div class="wrap legal">${emptyState('Article not found', 'It may have been removed or the link is wrong.')}<p style="margin-top:24px"><a class="text-link" href="/news/">← All news</a></p></div>`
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
    const body = sanitizeRich(n.body_html)
    root.innerHTML = `<header class="article-hero ${img ? '' : 'no-img'}">
        ${img ? `<div class="article-hero-bg"><img class="fade-img" src="${esc(img)}" alt="" fetchpriority="high" /></div>` : ''}
        <div class="wrap article-head">
          <a class="back" href="/news/">← All news</a>
          <p class="eyebrow"><span class="signal"></span> ${game ? `<a href="${gameUrl(game.id)}">${esc(game.title)}</a>` : 'Studio'} · <time datetime="${esc(n.published_at)}">${formatDate(n.published_at)}</time></p>
          <h1>${esc(n.title)}</h1>
          ${n.summary ? `<p class="intro">${esc(n.summary)}</p>` : ''}
        </div>
      </header>
      <article class="wrap article">
        <div class="article-tools">
          <span>By Orostride Studio${body ? ` · ${readingTime(body)}` : ''}</span>
          <button class="button small" id="share" type="button">Copy link</button>
        </div>
        ${body ? `<div class="prose rich">${body}</div>` : ''}
        ${link ? `<p><a class="button primary" href="${esc(link)}" target="_blank" rel="noopener">Read the full post <span class="arrow">→</span></a></p>` : ''}
        ${game ? `<p style="margin-top:32px"><a class="text-link" href="${gameUrl(game.id)}">More about ${esc(game.title)} →</a></p>` : ''}
      </article>
      <section class="section wrap" id="more-news" hidden></section>`

    // Quảng cáo giữa bài: sau đoạn thứ 3 (bài ngắn hơn thì cuối bài). Không có nội dung thì không đặt.
    const prose = root.querySelector('.prose')
    if (prose?.textContent?.trim()) {
      // Đặt sau một đoạn văn (không ngay sau tiêu đề), và chỉ khi sau đó còn nội dung.
      const paras = [...prose.querySelectorAll(':scope > p')].filter((p) => p.textContent?.trim())
      const at = paras[2]
      if (at?.nextElementSibling) at.insertAdjacentHTML('afterend', adSlot('ad-inline'))
      else prose.insertAdjacentHTML('afterend', adSlot('ad-inline'))
      fillAds()
    }
    const share = $<HTMLButtonElement>('#share')
    share?.addEventListener('click', async () => {
      try {
        if (navigator.share) await navigator.share({ title: n.title, url: location.href })
        else {
          await navigator.clipboard.writeText(location.href)
          share.textContent = 'Link copied ✓'
          setTimeout(() => (share.textContent = 'Copy link'), 2000)
        }
      } catch {
        /* người dùng huỷ chia sẻ */
      }
    })

    // Bài khác (mới nhất, bỏ bài đang đọc).
    const [others, games] = await Promise.all([listNews({ limit: 4 }).catch(() => []), listGames().catch(() => [])])
    const titles = new Map(games.map((g) => [g.id, g.title]))
    const rest = others.filter((x) => x.id !== n.id).slice(0, 3)
    const more = $('#more-news')
    if (rest.length && more) {
      more.hidden = false
      more.innerHTML = `<div class="section-head" data-reveal><div><p class="eyebrow">Keep reading</p><h2>More <em>news.</em></h2></div><a class="text-link" href="/news/">All news →</a></div>
        <div class="news-grid">${rest.map((x) => newsCard(x, x.game_id ? titles.get(x.game_id) : undefined)).join('')}</div>`
      observeReveal()
    }
  } catch (e) {
    root.innerHTML = `<div class="wrap legal">${errorState(e)}</div>`
  }
}

void main()
// Bản tải mới khác bản đã lưu trên máy → vẽ lại trang với dữ liệu mới.
onDataChange(() => void main())
