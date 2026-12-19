import './ad-choices.css'

/**
 * Quảng cáo AdSense + lựa chọn của người xem.
 * - Chỉ khách ở EU/EEA, Anh, Thụy Sĩ (luật bắt buộc hỏi trước) mới thấy thanh hỏi đồng ý dính đáy màn hình; nước khác
 *   quảng cáo hiện luôn. Nước của khách lấy từ /cdn-cgi/trace của Cloudflare; không biết được nước thì vẫn hỏi cho chắc.
 * - Ai cũng đổi được lựa chọn ở /privacy/#ad-choices (link "Ad choices" ở footer); lựa chọn đã lưu luôn thắng.
 * - Trang đặt chỗ quảng cáo bằng adSlot() trong HTML rồi gọi fillAds(). Chỉ khi người xem đã cho phép mới tải AdSense.
 * - Trang Privacy, Terms, 404 không có chỗ quảng cáo.
 */
const key = 'oro:ads:v1'
const publisher = 'ca-pub-6645279240521445'
const adUnit = '8997866967'
type Choice = 'allow' | 'decline'

/** EU + EEA (Iceland, Liechtenstein, Na Uy) + Anh + Thụy Sĩ: phải hỏi đồng ý trước khi bật quảng cáo. */
const CONSENT_COUNTRIES = new Set(
  'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH'.split(' ')
)

/**
 * Nước của khách (mã 2 chữ) hoặc null nếu không biết. Lưu trong phiên để mỗi trang không phải hỏi lại.
 * Khi chạy dev không có /cdn-cgi/trace: thử bằng ?geo=FR / ?geo=VN.
 */
async function visitorCountry(): Promise<string | null> {
  const forced = import.meta.env.DEV ? new URLSearchParams(location.search).get('geo') : null
  if (forced) return forced.toUpperCase()
  try {
    const saved = sessionStorage.getItem('oro:geo')
    if (saved) return saved
  } catch {
    /* bỏ qua */
  }
  try {
    const res = await fetch('/cdn-cgi/trace', { cache: 'no-store' })
    const loc = /^loc=([A-Z]{2})$/m.exec(await res.text())?.[1]
    if (!loc || loc === 'XX' || loc === 'T1') return null
    try {
      sessionStorage.setItem('oro:geo', loc)
    } catch {
      /* bỏ qua */
    }
    return loc
  } catch {
    return null
  }
}

/** Khách chưa chọn gì nhưng ở nước không bắt buộc hỏi → quảng cáo bật mặc định. */
let allowedByDefault = false
const effectiveChoice = (): Choice | null => readChoice() ?? (allowedByDefault ? 'allow' : null)

function readChoice(): Choice | null {
  try {
    const { choice, expires } = JSON.parse(localStorage.getItem(key) || '{}')
    if (expires > Date.now() && (choice === 'allow' || choice === 'decline')) return choice
  } catch {
    /* Trình duyệt chặn lưu trữ. */
  }
  return null
}

function saveChoice(choice: Choice): boolean {
  try {
    localStorage.setItem(key, JSON.stringify({ choice, expires: Date.now() + 180 * 86400000 }))
    return true
  } catch {
    return false
  }
}

/** Chỗ đặt quảng cáo (ẩn cho tới khi người xem cho phép và fillAds() lấp vào). */
export const adSlot = (extraClass = ''): string => `<aside class="ad-slot ${extraClass}" data-ad hidden aria-label="Advertisement"></aside>`

let scriptState: 'none' | 'loading' | 'failed' = 'none'

function loadScript(): void {
  if (scriptState !== 'none') return
  scriptState = 'loading'
  const script = document.createElement('script')
  script.async = true
  script.crossOrigin = 'anonymous'
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${publisher}`
  script.onerror = () => {
    scriptState = 'failed'
    for (const s of document.querySelectorAll<HTMLElement>('[data-ad]')) s.hidden = true
  }
  document.head.append(script)
}

/** Lấp các chỗ quảng cáo chưa lấp trên trang (gọi lại sau mỗi lần vẽ nội dung mới). */
export function fillAds(): void {
  if (effectiveChoice() !== 'allow' || scriptState === 'failed') return
  const live = import.meta.env.PROD && ['orostride.com', 'www.orostride.com'].includes(location.hostname)
  for (const slot of document.querySelectorAll<HTMLElement>('[data-ad]:not([data-filled])')) {
    slot.dataset.filled = ''
    slot.hidden = false
    if (!live) {
      slot.innerHTML = '<span>Advertisement</span><div class="ad-preview">Ad preview</div>'
      continue
    }
    slot.innerHTML = `<span>Advertisement</span><ins class="adsbygoogle" style="display:block" data-ad-client="${publisher}" data-ad-slot="${adUnit}" data-ad-format="auto" data-full-width-responsive="true"></ins>`
    // Giấu ô (cao 0, vẫn đủ rộng để AdSense đo) cho tới khi Google báo có quảng cáo; không có thì ẩn hẳn.
    // Tránh cảnh ô trắng hiện ra rồi biến mất.
    slot.classList.add('ad-pending')
    const ins = slot.querySelector('ins')!
    new MutationObserver((_, obs) => {
      const st = ins.dataset.adStatus
      if (st === 'filled') slot.classList.remove('ad-pending')
      else if (st === 'unfilled') slot.hidden = true
      else return
      obs.disconnect()
    }).observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] })
    const win = window as Window & { adsbygoogle?: object[] }
    ;(win.adsbygoogle ??= []).push({})
    loadScript()
  }
}

/** Đổi lựa chọn: cho phép → lấp quảng cáo; tắt khi script đã tải → tải lại trang để gỡ hẳn AdSense. */
function apply(choice: Choice): void {
  if (choice === 'allow') return fillAds()
  if (scriptState !== 'none') return location.reload()
  for (const s of document.querySelectorAll<HTMLElement>('[data-ad]')) s.hidden = true
}

const TEXT =
  'Allow ads? Google AdSense and its partners may use cookies, device identifiers and your IP address to show and measure ads. Games and news work the same either way.'

/** Hai nút Decline / Allow ads. settings: khung cài đặt trên trang Privacy (giữ lại sau khi chọn, có dòng trạng thái). */
function controls(panel: HTMLElement, settings: boolean, onDone?: () => void): void {
  panel.innerHTML = `
    <div class="ad-text">${settings ? '<h2>Advertising choices</h2>' : ''}<p>${TEXT}${settings ? '' : ' <a href="/privacy/#ad-choices">Learn more</a>'}</p>
    ${settings ? '<p role="status"></p>' : ''}</div>
    <div class="ad-actions">
      <button type="button" class="button small" data-choice="decline">Decline</button>
      <button type="button" class="button small primary" data-choice="allow">Allow ads</button>
    </div>`
  const status = panel.querySelector<HTMLElement>('[role=status]')
  const reflect = (choice: Choice | null): void => {
    if (status) status.textContent = choice === 'allow' ? 'Ads allowed on this browser.' : choice === 'decline' ? 'Ads turned off on this browser.' : ''
    for (const b of panel.querySelectorAll<HTMLButtonElement>('button')) b.setAttribute('aria-pressed', String(b.dataset.choice === choice))
  }
  if (settings) reflect(effectiveChoice())
  panel.onclick = (e) => {
    const choice = (e.target as HTMLElement).closest('button')?.dataset.choice
    if (choice !== 'allow' && choice !== 'decline') return
    if (!saveChoice(choice)) {
      if (status) status.textContent = 'Browser storage is unavailable. Ads will stay off.'
      onDone?.()
      return
    }
    reflect(choice)
    onDone?.()
    apply(choice)
  }
}

function showBar(): void {
  if (document.querySelector('.ad-bar')) return
  const bar = document.createElement('section')
  bar.className = 'ad-bar'
  bar.setAttribute('aria-label', 'Advertising choices')
  controls(bar, false, () => bar.remove())
  document.body.append(bar)
}

/** Gọi một lần mỗi trang (từ initSite). */
export function initAds(): void {
  const settings = document.getElementById('ad-choices')
  if (settings) settings.classList.add('ad-choice')
  if (!readChoice()) {
    void visitorCountry().then((country) => {
      if (readChoice()) return
      if (country && !CONSENT_COUNTRIES.has(country)) {
        allowedByDefault = true
        fillAds()
      } else if (!settings) showBar() // Trang Privacy đã có khung cài đặt: không hiện thêm thanh đáy.
      if (settings) controls(settings, true)
    })
  }
  if (settings) controls(settings, true)
  // Đổi lựa chọn ở tab khác (ví dụ trang Privacy).
  window.addEventListener('storage', (e) => {
    if (e.key !== key) return
    const c = readChoice()
    if (c) {
      document.querySelector('.ad-bar')?.remove()
      apply(c)
    }
  })
  fillAds()
}
