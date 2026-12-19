import '../style.css'
import '../site/site.css'
import { getGame, listGames, listNews, releaseLabel, type Game, onDataChange } from '../site/data'
import type { GameEmbed } from '../../../../packages/shared/src/content'
import { $, accentOf, badges, titleHtml, titleSize, emptyState, errorState, esc, gameArt, gameTile, initSite, markPixelated, newsCard, observeReveal, platformIcons, safeUrl, statusLabel, storeButtons } from '../site/ui'
import { richOrText } from '../site/rich'
import { adSlot, fillAds } from '../site/ad-choices'
import { isVideoFileUrl, youtubeId } from '../../../../packages/shared/src/content'

initSite()

const id = new URLSearchParams(location.search).get('id')

type Media = { kind: 'youtube'; id: string } | { kind: 'video'; url: string } | { kind: 'image'; url: string }

/** Thư viện: trailer (YouTube / mp4) đứng đầu, sau đó ảnh chụp màn hình. */
function mediaOf(g: Game): Media[] {
  const out: Media[] = []
  const t = g.trailer_url?.trim()
  if (t) {
    const yt = youtubeId(t)
    if (yt) out.push({ kind: 'youtube', id: yt })
    else if (isVideoFileUrl(t)) out.push({ kind: 'video', url: t })
  }
  for (const u of g.screenshots.map(safeUrl)) if (u) out.push({ kind: 'image', url: u })
  return out
}

const ytThumb = (id: string): string => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
const PLAY = '<span class="play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span>'

function stageHtml(m: Media, g: Game, i: number): string {
  if (m.kind === 'youtube')
    return `<button class="media-poster" data-yt="${esc(m.id)}" aria-label="Play trailer"><img src="${ytThumb(m.id)}" alt="${esc(g.title)} trailer" />${PLAY}<span class="pill">Trailer</span></button>`
  if (m.kind === 'video') {
    const poster = safeUrl(g.banner_url ?? g.cover_url)
    return `<video controls playsinline preload="metadata" ${poster ? `poster="${esc(poster)}"` : ''} src="${esc(m.url)}"></video>`
  }
  return `<button class="media-image" data-open="${i}" aria-label="Open screenshot full size"><img class="fade-img" src="${esc(m.url)}" alt="${esc(g.title)} screenshot" /></button>`
}

function thumbHtml(m: Media, g: Game, i: number): string {
  const img =
    m.kind === 'youtube'
      ? `<img src="${ytThumb(m.id)}" alt="" loading="lazy" />`
      : m.kind === 'video'
        ? gameArt(g, 'banner')
        : `<img src="${esc(m.url)}" alt="" loading="lazy" />`
  return `<button class="thumb ${i === 0 ? 'active' : ''} ${m.kind !== 'image' ? 'is-video' : ''}" data-shot="${i}" aria-label="${m.kind === 'image' ? `Show screenshot ${i + 1}` : 'Show trailer'}">${img}${m.kind !== 'image' ? PLAY : ''}</button>`
}

/** Đầu trang game chỉ có bản tải về: ảnh lớn + nút cửa hàng. */
function downloadHero(g: Game, hasMedia: boolean, hasTrailer: boolean): string {
  return `<section class="game-hero" style="--accent:${accentOf(g)}">
    <div class="game-hero-bg">${gameArt(g, 'banner', '', true)}</div>
    <div class="wrap game-hero-inner">
      <div class="game-head">
        <a class="back" href="/">← All games</a>
        <div class="tags">${badges(g)}${g.tags.map((t) => `<a class="pill" href="/?tag=${encodeURIComponent(t)}">${esc(t)}</a>`).join('')}</div>
        <h1 class="${titleSize(g.title)}">${titleHtml(g.title)}</h1>
        ${g.tagline ? `<p class="intro">${esc(g.tagline)}</p>` : ''}
        ${platformIcons(g, true)}
        <div class="actions">
          ${storeButtons(g)}
          ${hasTrailer ? `<a class="button large ghost" href="#media">▶ Watch trailer</a>` : hasMedia ? `<a class="button large ghost" href="#media">Screenshots</a>` : ''}
          ${g.links.length < 2 ? '<a class="button large ghost" href="#about">About the game</a>' : ''}
        </div>
      </div>
      <div class="game-cover">${gameArt(g, 'cover')}</div>
    </div>
  </section>`
}

const FULLSCREEN_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5v2H6v3zm10-5h6v5h-2V6h-4zM4 15h2v3h3v2H4zm14 0h2v5h-6v-2h4z"/></svg>'

/**
 * Đầu trang game chơi được trên web: khung chơi (iframe itch.io) giữ đúng tỉ lệ của bản nhúng, vừa màn hình,
 * dưới là tên game + nút toàn màn hình + link itch.
 */
function playerHtml(g: Game, e: GameEmbed): string {
  const itch = g.links.find((l) => /(^|\.)itch\.io\//i.test(l.url.replace(/^https:\/\//, '')))
  const itchUrl = safeUrl(itch?.url)
  return `<section class="play-stage" style="--accent:${accentOf(g)}">
    <div class="play-bg" aria-hidden="true">${gameArt(g, 'banner')}</div>
    <div class="wrap play-wrap">
      <a class="back" href="/">← All games</a>
      <div class="player" id="player" style="--w:${e.width};--h:${e.height}">
        <button class="player-start" id="player-start" type="button" data-src="${esc(e.url)}" data-title="${esc(g.title)}">
          ${gameArt(g, 'banner', '', true)}
          <span class="player-cta"><span class="play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span><span>Play ${esc(g.title.split(/:\s+|\s+[–—-]\s+/)[0])}</span></span>
        </button>
      </div>
      <div class="player-bar">
        <div class="player-name">
          <h1>${esc(g.title)}</h1>
          <div class="tags">${badges(g)}${g.tags.map((t) => `<a class="pill" href="/?tag=${encodeURIComponent(t)}">${esc(t)}</a>`).join('')}</div>
        </div>
        <div class="player-actions">
          <button class="button" type="button" id="fullscreen">${FULLSCREEN_ICON} Fullscreen</button>
          ${itchUrl ? `<a class="button ghost" href="${esc(itchUrl)}" target="_blank" rel="noopener">Open on itch.io <span class="arrow">↗</span></a>` : ''}
        </div>
      </div>
      ${g.tagline ? `<p class="player-tagline">${esc(g.tagline)}</p>` : ''}
    </div>
  </section>`
}

/**
 * Khung chơi: lúc đầu là ảnh bìa + nút Play (người chỉ xem trang không phải tải cả game);
 * bấm thì thay bằng iframe itch, game tải và chạy ngay. Nút toàn màn hình phóng cả khung (bấm khi chưa chơi thì bắt đầu luôn).
 */
function wirePlayer(): void {
  const player = $('#player')
  const start = $<HTMLButtonElement>('#player-start')
  const btn = $('#fullscreen')
  if (!player) return
  const play = (): void => {
    if (!start?.isConnected) return
    const frame = document.createElement('iframe')
    frame.src = start.dataset.src!
    frame.title = `Play ${start.dataset.title ?? ''}`
    frame.allow = 'autoplay; fullscreen *; gamepad; clipboard-write; cross-origin-isolated'
    frame.allowFullscreen = true
    start.replaceWith(frame)
    frame.focus()
  }
  start?.addEventListener('click', play)
  if (!btn) return
  if (!document.fullscreenEnabled) {
    btn.hidden = true
    return
  }
  btn.addEventListener('click', () => {
    play()
    void player.requestFullscreen().catch(() => {})
  })
}

function render(g: Game): string {
  const release = releaseLabel(g)
  const media = mediaOf(g)
  const images = media.filter((m) => m.kind === 'image')
  const hasTrailer = media[0] && media[0].kind !== 'image'
  const reqs = g.requirements
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  const about = richOrText(g.description || '') || `<p>${esc(g.tagline || 'More details coming soon.')}</p>`

  const howto = richOrText(g.how_to_play || '')
  const howtoHtml = howto ? `<h2 class="sub" id="how-to-play">How to play</h2><div class="prose rich game-about howto-body">${howto}</div>` : ''
  const top = g.embed ? playerHtml(g, g.embed) : downloadHero(g, media.length > 0, !!hasTrailer)
  // Game chơi trên web: How to play ngay dưới khung chơi (trước quảng cáo). Game tải về: đầu cột nội dung.
  return `${top}
  ${g.embed && howto ? `<section class="wrap howto">${howtoHtml}</section>` : ''}
  <div class="wrap">${adSlot('ad-game')}</div>
  <div class="wrap game-body">
    <div>
      ${g.embed ? '' : howtoHtml}
      ${
        media.length
          ? `<h2 class="sub" id="media">Media</h2>
            <div class="gallery-main" id="gallery-main">${stageHtml(media[0]!, g, 0)}<span class="pill counter">1 / ${media.length}</span></div>
            ${media.length > 1 ? `<div class="gallery-thumbs">${media.map((m, i) => thumbHtml(m, g, i)).join('')}</div>` : ''}`
          : ''
      }
      <h2 class="sub" id="about">About this game</h2>
      <div class="prose rich game-about">${about}</div>
      <div id="game-news"></div>
    </div>
    <aside class="facts">
      ${g.links.length ? `<div class="facts-links">${storeButtons(g, '', false)}</div>` : ''}
      <dl>
        ${statusLabel(g) ? `<dt>Status</dt><dd>${esc(statusLabel(g)!)}</dd>` : ''}
        <dt>Developer</dt><dd>${esc(g.developer)}</dd>
        ${release ? `<dt>${release.startsWith('Coming') ? 'Release' : 'Released'}</dt><dd>${esc(release.replace(/^(Released|Coming) /, ''))}</dd>` : '<dt>Release</dt><dd>To be announced</dd>'}
        ${g.tags.length ? `<dt>Genre</dt><dd>${g.tags.map(esc).join(', ')}</dd>` : ''}
      </dl>
      ${g.platforms.length ? `<h3>Platforms</h3>${platformIcons(g, true)}` : ''}
      ${
        reqs.length
          ? `<h3>System requirements</h3><ul class="reqs">${reqs
              .map((l) => {
                const [k, ...v] = l.split(':')
                return v.length ? `<li><span>${esc(k)}</span>${esc(v.join(':').trim())}</li>` : `<li>${esc(l)}</li>`
              })
              .join('')}</ul>`
          : ''
      }
    </aside>
  </div>
  <section class="section wrap more-games" id="more-games" hidden></section>
  ${
    images.length
      ? `<dialog class="viewer" id="viewer" aria-label="Screenshot">
          <button class="viewer-btn viewer-close" aria-label="Close">×</button>
          ${images.length > 1 ? '<button class="viewer-btn viewer-prev" aria-label="Previous">‹</button><button class="viewer-btn viewer-next" aria-label="Next">›</button>' : ''}
          <img alt="" />
        </dialog>`
      : ''
  }`
}

/**
 * Thư viện: khung lớn + dải ảnh nhỏ. Trailer YouTube chỉ tải trình phát khi bấm (nhẹ trang, ít theo dõi);
 * bấm ảnh mở xem toàn màn hình (← → để chuyển, Esc để đóng).
 */
function wireGallery(g: Game): void {
  const media = mediaOf(g)
  const stage = $('#gallery-main')
  if (!stage || !media.length) return
  const counter = stage.querySelector('.counter')!
  const thumbs = [...document.querySelectorAll<HTMLElement>('.thumb')]
  const images = media.flatMap((m) => (m.kind === 'image' ? [m.url] : []))
  const dlg = $<HTMLDialogElement>('#viewer')
  const big = dlg?.querySelector('img')
  let i = 0
  let img = 0

  const show = (n: number): void => {
    i = (n + media.length) % media.length
    stage.querySelector('.media-poster, .media-image, video, iframe')?.remove()
    stage.insertAdjacentHTML('afterbegin', stageHtml(media[i]!, g, i))
    counter.textContent = `${i + 1} / ${media.length}`
    thumbs.forEach((t, j) => t.classList.toggle('active', j === i))
  }
  const openImage = (n: number): void => {
    if (!dlg || !big || !images.length) return
    img = (n + images.length) % images.length
    big.src = images[img]!
    if (!dlg.open) dlg.showModal()
    markPixelated(big)
  }

  document.querySelector('.gallery-thumbs')?.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-shot]')
    if (b) show(Number(b.dataset.shot))
  })
  stage.addEventListener('click', (e) => {
    const t = e.target as HTMLElement
    const yt = t.closest<HTMLElement>('[data-yt]')
    if (yt) {
      yt.outerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(yt.dataset.yt!)}?autoplay=1&rel=0" title="${esc(g.title)} trailer" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`
      return
    }
    if (t.closest('[data-open]')) {
      const m = media[i]
      if (m?.kind === 'image') openImage(images.indexOf(m.url))
    }
  })
  big?.addEventListener('load', () => markPixelated(big))
  dlg?.addEventListener('click', (e) => {
    const t = e.target as HTMLElement
    if (t.closest('.viewer-prev')) openImage(img - 1)
    else if (t.closest('.viewer-next')) openImage(img + 1)
    else if (t === dlg || t.closest('.viewer-close')) dlg.close()
  })
  dlg?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') openImage(img - 1)
    if (e.key === 'ArrowRight') openImage(img + 1)
  })
}

async function main(): Promise<void> {
  const root = $('#game')!
  const notFound = (): void => {
    document.title = 'Game not found · Orostride Studio'
    root.innerHTML = `<div class="wrap legal">${emptyState('Game not found', 'It may have been removed or the link is wrong.')}<p style="margin-top:24px"><a class="text-link" href="/">← All games</a></p></div>`
  }
  if (!id) return notFound()
  try {
    const g = await getGame(id)
    if (!g) return notFound()
    // Dữ liệu mới tải ngầm về khi đang chơi: không dựng lại trang (iframe tải lại = mất màn chơi), trừ khi đổi bản nhúng.
    const playing = $<HTMLIFrameElement>('#player iframe')
    if (playing && g.embed && playing.src === new URL(g.embed.url).href) return
    document.title = `${g.title} · Orostride Studio`
    document.querySelector('meta[name="description"]')?.setAttribute('content', g.tagline || `${g.title}, a game by Orostride Studio.`)
    root.innerHTML = render(g)
    wireGallery(g)
    wirePlayer()
    fillAds()

    const [news, all] = await Promise.all([listNews({ gameId: g.id, limit: 3 }).catch(() => []), listGames().catch(() => [])])
    if (news.length) {
      $('#game-news')!.innerHTML =
        `<h2 class="sub">Latest news</h2><div class="news-grid compact">${news.map((n) => newsCard(n, g.title)).join('')}</div>`
    }
    // Gợi ý game khác: cùng thể loại trước.
    const others = all
      .filter((x) => x.id !== g.id)
      .sort(
        (a, b) =>
          Number(!!b.embed) - Number(!!a.embed) ||
          b.tags.filter((t) => g.tags.includes(t)).length - a.tags.filter((t) => g.tags.includes(t)).length
      )
      .slice(0, 4)
    const more = $('#more-games')
    if (others.length && more) {
      more.hidden = false
      more.innerHTML = `<div class="section-head" data-reveal><div><p class="eyebrow">Keep playing</p><h2>More <em>games.</em></h2></div><a class="text-link" href="/">All games →</a></div>
        <div class="arcade-grid">${others.map((x) => gameTile(x)).join('')}</div>`
      observeReveal()
    }
  } catch (e) {
    root.innerHTML = `<div class="wrap legal">${errorState(e)}</div>`
  }
}

void main()
// Bản tải mới khác bản đã lưu trên máy → vẽ lại trang với dữ liệu mới.
onDataChange(() => void main())
