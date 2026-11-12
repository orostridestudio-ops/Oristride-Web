#!/usr/bin/env node
/**
 * Dựng logo Orostride Studio từ code (vector, nét ở mọi cỡ) và xuất mọi bản cần dùng:
 *
 *   npm run build -w @launcher/branding      → thư mục branding/ ở gốc repo
 *   npm run build -w @launcher/branding -- --mark river --out <thư mục>   (thử phương án khác)
 *
 * - Núi + đường mòn: path vẽ tay (toạ độ theo bản phác 1256×1256).
 * - Chữ "Orostride" / "STUDIO": đường viền chữ lấy từ font Poppins (SIL Open Font License,
 *   dùng thương mại được) → không phụ thuộc font trên máy người xem.
 * - Đường mòn là phần khoét rỗng (fill-rule evenodd) → logo đặt trên nền nào cũng đúng.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import opentype from 'opentype.js'
import { Resvg } from '@resvg/resvg-js'
import pngToIco from 'png-to-ico'

const require = createRequire(import.meta.url)
const { values: args } = parseArgs({
  options: { mark: { type: 'string' }, out: { type: 'string' }, color: { type: 'string' }, icon: { type: 'string' } }
})
/** Kiểu icon phần mềm: 'facet' = ngọn núi khối đứng tự do (nền trong suốt), 'tile' = ô vuông bo góc. */
const ICON_STYLE = (args.icon ?? 'facet') as 'facet' | 'tile'
/**
 * Biểu tượng đang dùng: 'o' = núi với chữ O khoét giữa, 'summit' = đường vượt đỉnh,
 * 'river' = đường mòn uốn lượn (bản phác đầu).
 */
const MARK = (args.mark ?? 'o') as 'o' | 'summit' | 'river'
const OUT = resolve(args.out ?? resolve(import.meta.dirname, '../../../branding'))
mkdirSync(OUT, { recursive: true })

/**
 * Màu chính của logo: đỏ son (Hoả sinh Thổ — hợp mệnh Thổ của chủ studio). Đổi bằng --color.
 * Tên biến giữ là NAVY vì là màu nền của icon / màu chữ, có từ bản đầu.
 */
export const NAVY = args.color ?? '#A8322A'
export const WHITE = '#FFFFFF'

// ---------- Núi + đường mòn (hệ toạ độ 1256×1256 của bản phác) ----------

/** Ba đỉnh: vai trái · đỉnh chính · vai phải. */
const MOUNTAIN = 'M108 775 L358 476 L401 524 L628 229 L852 529 L894 484 L1137 775 Z'

/** Đường mòn uốn lượn từ chân núi lên gần đỉnh: mép trái đi lên, mép phải đi xuống. */
const ROAD = [
  'M536 775',
  'C604 775 652 757 650 724',
  'C648 688 556 660 515 632',
  'C478 606 494 574 560 551',
  'C612 532 666 520 668 498',
  'C670 478 626 466 604 448',
  'C584 431 592 410 616 396',
  'C630 388 645 383 662 378',
  'C640 393 617 413 626 434',
  'C637 455 688 468 708 486',
  'C730 507 713 528 672 543',
  'C618 563 572 573 578 594',
  'C584 615 668 640 740 680',
  'C786 706 800 738 789 775',
  'Z'
].join(' ')

/** Khung bao biểu tượng (bản 'summit' cao hơn vì mũi tên vượt lên trên đỉnh). */
const MARK_BOX = MARK === 'summit' ? { x: 108, y: 190, w: 1029, h: 585 } : { x: 108, y: 229, w: 1029, h: 546 }

// ---------- Đường vượt đỉnh ----------
// Đường mòn uốn mềm leo núi, hẹp dần khi lên cao (phối cảnh), ra khỏi núi ngay dưới đỉnh,
// tách khỏi sườn bằng một khe nhỏ rồi kết thúc bằng mũi tên: luôn tiến về phía trước.

const GAP = 16
const W_BOTTOM = 46
const W_TOP = 20
/** Điểm điều khiển, từ dưới chân núi (dưới mép đáy để cắt hở) lên tới chỗ đặt mũi tên. */
const TRAIL: [number, number][] = [
  [614, 800],
  [694, 714],
  [586, 628],
  [668, 546],
  [618, 466],
  [660, 390],
  [702, 322],
  [772, 250]
]
const ARROW_LEN = 66
const ARROW_HALF = 38

type Pt = [number, number]

/** Đường cong Catmull-Rom đi qua mọi điểm điều khiển → dãy điểm dày. */
function catmullRom(pts: Pt[], steps = 40): Pt[] {
  const out: Pt[] = []
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]!
    const p1 = pts[i]!
    const p2 = pts[i + 1]!
    const p3 = pts[Math.min(pts.length - 1, i + 2)]!
    for (let k = 0; k < steps; k++) {
      const t = k / steps
      const t2 = t * t
      const t3 = t2 * t
      const c = (a: number, b: number, d: number, e: number): number =>
        0.5 * (2 * b + (-a + d) * t + (2 * a - 5 * b + 4 * d - e) * t2 + (-a + 3 * b - 3 * d + e) * t3)
      out.push([c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])])
    }
  }
  out.push(pts[pts.length - 1]!)
  return out
}

const SUMMIT = (() => {
  const pts = catmullRom(TRAIL)
  const lens = [0]
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]))
  const total = lens[lens.length - 1]!
  // Mỗi đoạn nhỏ là một nét tròn đầu với độ dày giảm dần → đường thuôn mượt.
  const lines = (stroke: string): string =>
    pts
      .slice(1)
      .map((p, i) => {
        const a = pts[i]!
        const w = W_BOTTOM + (W_TOP - W_BOTTOM) * (lens[i + 1]! / total)
        return `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${p[0].toFixed(1)}" y2="${p[1].toFixed(1)}" stroke="${stroke}" stroke-width="${w.toFixed(1)}" stroke-linecap="round"/>`
      })
      .join('')
  const end = pts[pts.length - 1]!
  const prev = pts[pts.length - 6]!
  const l = Math.hypot(end[0] - prev[0], end[1] - prev[1])
  const u: Pt = [(end[0] - prev[0]) / l, (end[1] - prev[1]) / l]
  const n: Pt = [-u[1], u[0]]
  const tip: Pt = [end[0] + u[0] * ARROW_LEN, end[1] + u[1] * ARROW_LEN]
  const back: Pt = [end[0] - u[0] * 4, end[1] - u[1] * 4]
  const arrow = [tip, [back[0] + n[0] * ARROW_HALF, back[1] + n[1] * ARROW_HALF], [back[0] - n[0] * ARROW_HALF, back[1] - n[1] * ARROW_HALF]]
    .map(([x, y]) => `${x!.toFixed(1)},${y!.toFixed(1)}`)
    .join(' ')
  return { lines, arrow }
})()

/** Hình biểu tượng (trong hệ toạ độ 1256) — `id` để các mask trong cùng một file không trùng tên. */
function markBody(fill: string, id: string, simple = false): string {
  if (MARK === 'o') return `<path fill="${fill}" fill-rule="evenodd" d="${MOUNTAIN} ${O_GLYPH()}"/>`
  if (MARK === 'river') return `<path fill="${fill}" fill-rule="evenodd" d="${MOUNTAIN} ${ROAD}"/>`
  const area = 'maskUnits="userSpaceOnUse" x="0" y="0" width="1256" height="1256"'
  return (
    `<defs>` +
    `<mask id="${id}-in" ${area}><rect width="1256" height="1256" fill="#fff"/>${SUMMIT.lines('#000')}</mask>` +
    // Phần nằm ngoài núi: bỏ vùng núi nở rộng thêm GAP (tạo khe) và mọi thứ dưới chân núi.
    `<mask id="${id}-out" ${area}><rect width="1256" height="1256" fill="#fff"/><path d="${MOUNTAIN}" fill="#000" stroke="#000" stroke-width="${GAP * 2}" stroke-linejoin="round"/><rect y="700" width="1256" height="556" fill="#000"/></mask>` +
    `</defs>` +
    // Bản đơn giản (icon ≤ 32px): núi đặc, chỉ giữ mũi tên — đường mòn nhỏ quá trông như vết nứt.
    `<path d="${MOUNTAIN}" fill="${fill}"${simple ? '' : ` mask="url(#${id}-in)"`}/>` +
    `<g mask="url(#${id}-out)">${SUMMIT.lines(fill)}<polygon points="${SUMMIT.arrow}" fill="${fill}" stroke="${fill}" stroke-width="8" stroke-linejoin="round"/></g>`
  )
}

// ---------- Chữ ----------

function font(weight: number): opentype.Font {
  const file = require.resolve(`@fontsource/poppins/files/poppins-latin-${weight}-normal.woff`)
  const buf = readFileSync(file)
  return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
}

/**
 * Một dòng chữ thành path, canh giữa theo cx, chiều rộng đúng `width`, đỉnh chữ tại `top`.
 * Trả về path và cạnh dưới (để đặt dòng tiếp theo).
 */
function textPath(f: opentype.Font, text: string, cx: number, top: number, width: number, tracking = 0): { d: string; bottom: number } {
  // Dựng ở cỡ 1000 rồi co giãn cho vừa chiều rộng mong muốn.
  const size = 1000
  const glyphs: { path: opentype.Path; x: number }[] = []
  let x = 0
  for (const ch of text) {
    const g = f.charToGlyph(ch)
    glyphs.push({ path: g.getPath(x, 0, size), x })
    x += (g.advanceWidth ?? 0) * (size / f.unitsPerEm) + tracking * size
  }
  const all = new opentype.Path()
  for (const g of glyphs) all.extend(g.path)
  const bb = all.getBoundingBox()
  const scale = width / (bb.x2 - bb.x1)
  const dx = cx - ((bb.x1 + bb.x2) / 2) * scale
  const baseline = top - bb.y1 * scale
  const cmds = all.commands.map((c) => {
    const m = { ...c } as Record<string, unknown>
    for (const k of ['x', 'x1', 'x2']) if (typeof m[k] === 'number') m[k] = (m[k] as number) * scale + dx
    for (const k of ['y', 'y1', 'y2']) if (typeof m[k] === 'number') m[k] = (m[k] as number) * scale + baseline
    return m as unknown as opentype.PathCommand
  })
  const p = new opentype.Path()
  p.commands = cmds
  return { d: p.toPathData(2), bottom: baseline + bb.y2 * scale }
}

const heavy = font(800)
/**
 * Chữ O của chính font logo, khoét giữa thân núi — đặt thấp (gần chân núi) như mặt trời mọc
 * giữa thung lũng; đặt cao gần đỉnh thì dễ bị liên tưởng tới "con mắt trên kim tự tháp".
 */
const O_GLYPH = (): string => textPath(heavy, 'O', 628, 548, 190).d
const bold = font(700)
const CX = 622.5
// Như bản phác: chữ cách chân núi ~47, "STUDIO" cách chữ chính ~22.
const word = textPath(heavy, 'Orostride', CX, 822, 895, -0.012)
const studio = textPath(bold, 'STUDIO', CX, word.bottom + 24, 458, 0.42)
const WORD = word.d
const STUDIO = studio.d
const LOGO_BOTTOM = studio.bottom

// ---------- Ghép SVG ----------

const svg = (vb: string, body: string, w?: number, h?: number): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"${w ? ` width="${w}" height="${h}"` : ''}>${body}</svg>\n`


// ---------- Icon khối (facet) ----------
// Ba ngọn núi đứng tự do, mỗi ngọn chia mặt sáng (trái) / mặt tối (phải) như có nắng chiếu từ bên trái,
// tuyết trắng trên đỉnh chính, chữ O trắng giữa thân núi. Nền trong suốt — giống icon Unity, Brave.

/** Mỗi mặt núi chuyển màu nhẹ từ đỉnh (sáng) xuống chân (đậm) — tạo chiều sâu. */
const FACET_GRADIENTS: Record<string, [string, string]> = {
  ml: ['#EF5C49', '#D0402E'],
  md: ['#BC372A', '#8E261C'],
  sl: ['#C6432F', '#A2342A'],
  sd: ['#8A271A', '#681B13']
}

type Palette = 'color' | 'white'

/** Màu từng mặt núi. 'color' = đỏ son có chuyển màu; 'white' = trắng / xám cho nền tối, chữ O khoét rỗng. */
function facetColors(id: string, palette: Palette) {
  if (palette === 'white') {
    return { mainLight: '#FFFFFF', mainDark: '#E2E2E8', sideLight: '#CDCDD5', sideDark: '#AFAFBA', snow: '#FFFFFF', snowShade: '#F2F2F5' }
  }
  return {
    mainLight: `url(#${id}-ml)`,
    mainDark: `url(#${id}-md)`,
    sideLight: `url(#${id}-sl)`,
    sideDark: `url(#${id}-sd)`,
    // Tuyết trắng ánh hồng: trên nền trắng vẫn thấy rõ đỉnh núi, trên nền tối vẫn như tuyết.
    snow: '#FAEAE7',
    snowShade: '#E8C6C1'
  }
}

/** Khung bao hình núi khối trong hệ toạ độ 1024. */
const FACET_BOX = { x: 40, y: 110, w: 950, h: 790 }

/** Ngọn núi tam giác (đỉnh, chân trái, chân phải) tách 2 mặt theo đường thẳng đứng qua đỉnh. */
function facetPeak(apex: [number, number], left: number, right: number, base: number, light: string, dark: string): string {
  const [ax, ay] = apex
  return (
    `<polygon points="${ax},${ay} ${left},${base} ${ax},${base}" fill="${light}"/>` +
    `<polygon points="${ax},${ay} ${ax},${base} ${right},${base}" fill="${dark}"/>`
  )
}

/**
 * Hình núi khối, dựng trong khung 1024×1024: dốc và cao, lấp gần kín khung vuông như icon Unity / Brave.
 * Dùng cho icon, logo kèm chữ, hình núi riêng và ảnh đại diện. simple = bản cho cỡ ≤ 32px.
 */
/** Mũi tên hướng lên (icon launcher): khởi chạy, cập nhật, leo lên đỉnh. Toạ độ 1024, tâm (512, 665). */
const ARROW_UP = '512,548 610,650 552,650 552,782 472,782 472,650 414,650'

function facetMark(id: string, simple = false, palette: Palette = 'color', symbol: 'o' | 'arrow' = 'o'): string {
  const C = facetColors(id, palette)
  const base = 900
  // Hai vai núi vẽ trước (chỉ lộ phần đỉnh hai bên), ngọn chính đè lên.
  const left = facetPeak([250, 470], 40, 470, base, C.sideLight, C.sideDark)
  const right = facetPeak([790, 500], 560, 990, base, C.sideLight, C.sideDark)
  const main = facetPeak([512, 110], 90, 934, base, C.mainLight, C.mainDark)
  // Tuyết: chóp đỉnh chính, mép dưới lởm chởm; nửa phải hơi tối cho khớp mặt khuất nắng.
  const snowPts = simple ? '512,110 404,310 620,310' : '512,110 404,310 446,350 482,318 520,368 560,326 620,310'
  const grads =
    palette === 'color'
      ? Object.entries(FACET_GRADIENTS)
          .map(
            ([k, [top, bottom]]) =>
              `<linearGradient id="${id}-${k}" x1="0" y1="110" x2="0" y2="900" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`
          )
          .join('')
      : ''
  const snow =
    `<polygon points="${snowPts}" fill="${C.snow}"/>` +
    `<polygon points="${snowPts}" fill="${C.snowShade}" clip-path="url(#${id}-shade)"/>`
  // Chữ O: bản nhỏ phóng to ~24% quanh tâm cho rõ ở 16–32px.
  // Dựng chữ O một lần rồi biến đổi — dựng lại cùng glyph nhiều lần, opentype.js trả về toạ độ NaN.
  const O = iconO()
  const k = simple ? 1.24 : 1
  const oTransform = `translate(512 ${O.cy}) scale(${k}) translate(-512 ${-O.cy})`
  const defs = `<defs>${grads}<clipPath id="${id}-shade"><rect x="512" y="0" width="512" height="1024"/></clipPath>`
  if (palette === 'white') {
    // Núi trắng: chữ O khoét rỗng để lộ nền (trên nền đỏ của ảnh đại diện, chữ O thành màu đỏ).
    const area = 'maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"'
    return (
      defs +
      `<mask id="${id}-o" ${area}><rect width="1024" height="1024" fill="#fff"/><path fill="#000" fill-rule="evenodd" transform="${oTransform}" d="${O.d}"/></mask></defs>` +
      `<g mask="url(#${id}-o)">${left + right + main + snow}</g>`
    )
  }
  if (symbol === 'arrow') {
    // Bản nhỏ phóng to mũi tên ~30% cho rõ ở 16–32px.
    const ak = simple ? 1.3 : 1
    const arrow = `<polygon points="${ARROW_UP}" transform="translate(512 665) scale(${ak}) translate(-512 -665)" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="20" stroke-linejoin="round"/>`
    return defs + '</defs>' + left + right + main + snow + arrow
  }
  return defs + '</defs>' + left + right + main + snow + `<path fill="#FFFFFF" fill-rule="evenodd" transform="${oTransform}" d="${O.d}"/>`
}

/** Logo đầy đủ: núi khối phía trên chữ "Orostride / STUDIO", nền trong suốt. */
const logo = (palette: Palette, textFill = palette === 'white' ? WHITE : NAVY): string => {
  const ms = 620 / FACET_BOX.w // núi rộng 620 (chữ rộng 895), cách chữ ~50
  const markTop = 822 - 50 - FACET_BOX.h * ms
  const tx = CX - (FACET_BOX.x + FACET_BOX.w / 2) * ms
  const ty = markTop - FACET_BOX.y * ms
  const pad = 40
  const x0 = CX - 895 / 2 - pad
  const vb = `${x0.toFixed(1)} ${(markTop - pad).toFixed(1)} ${895 + pad * 2} ${(LOGO_BOTTOM - markTop + pad * 2).toFixed(1)}`
  return svg(
    vb,
    `<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${ms.toFixed(5)})">${facetMark('lg', false, palette)}</g>` +
      `<path fill="${textFill}" d="${WORD}"/><path fill="${textFill}" d="${STUDIO}"/>`
  )
}

/** Chỉ hình núi khối, nền trong suốt. */
const mark = (palette: Palette): string => {
  const pad = 24
  const b = FACET_BOX
  return svg(`${b.x - pad} ${b.y - pad} ${b.w + pad * 2} ${b.h + pad * 2}`, facetMark('mk', false, palette))
}

let iconOCache: { d: string; cy: number } | null = null
/** Chữ O trắng của icon (dựng một lần). */
function iconO(): { d: string; cy: number } {
  if (!iconOCache) {
    const t = textPath(heavy, 'O', 512, 560, 210)
    iconOCache = { d: t.d, cy: (560 + t.bottom) / 2 }
  }
  return iconOCache
}

/**
 * Ảnh đại diện mạng xã hội / icon kiểu ô vuông: nền đỏ son, núi khối trắng (chữ O lộ màu đỏ).
 * Núi chiếm ~66% để vẫn nằm gọn khi mạng xã hội cắt ảnh thành hình tròn.
 */
const iconTile = (simple = false): string => {
  const S = 1024
  const b = FACET_BOX
  const scale = (S * 0.66) / b.w
  const tx = (S - b.w * scale) / 2 - b.x * scale
  const ty = (S - b.h * scale) / 2 - b.y * scale - S * 0.02
  return svg(
    `0 0 ${S} ${S}`,
    `<rect width="${S}" height="${S}" rx="${S * 0.22}" fill="${NAVY}"/><g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${scale.toFixed(5)})">${facetMark('tl', simple, 'white')}</g>`
  )
}

/** Icon phần mềm (file .exe, thanh tác vụ, Desktop, khay hệ thống, logo trong launcher). */
const icon = (simple = false): string => {
  if (ICON_STYLE === 'tile') return iconTile(simple)
  return svg('0 0 1024 1024', facetMark('f', simple))
}

/**
 * Icon riêng của Orostride Launcher: ô tối bo góc (cùng họ với icon Orostride Engine), núi đỏ son
 * với mũi tên trắng hướng lên thay cho chữ O của logo studio — để không trùng với icon studio / engine.
 */
// tile: màu ô nền — tối cho file .exe và giao diện tối, trắng cho giao diện sáng của launcher.
const launcherIcon = (simple = false, tile = '#17171D'): string => {
  const S = 1024
  const scale = 0.86
  const tx = (S - FACET_BOX.w * scale) / 2 - FACET_BOX.x * scale
  const ty = (S - FACET_BOX.h * scale) / 2 - FACET_BOX.y * scale - S * 0.012
  return svg(
    `0 0 ${S} ${S}`,
    `<rect width="${S}" height="${S}" rx="${S * 0.22}" fill="${tile}"/><g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${scale})">${facetMark('ln', simple, 'color', 'arrow')}</g>`
  )
}


// ---------- Xuất ----------

const files: Record<string, string> = {
  'orostride-logo.svg': logo('color'),
  'orostride-logo-white.svg': logo('white'),
  'orostride-mark.svg': mark('color'),
  'orostride-mark-white.svg': mark('white'),
  // Icon studio (núi có chữ O): CMS, ảnh đại diện. Icon launcher (núi có mũi tên): file .exe, khay…
  'orostride-studio-icon.svg': icon(),
  'orostride-studio-icon-small.svg': icon(true),
  'orostride-studio-icon-tile.svg': iconTile(),
  'orostride-launcher-icon.svg': launcherIcon(),
  'orostride-launcher-icon-small.svg': launcherIcon(true),
  'orostride-launcher-icon-light.svg': launcherIcon(false, '#FFFFFF'),
  'orostride-launcher-icon-small-light.svg': launcherIcon(true, '#FFFFFF')
}
for (const [name, content] of Object.entries(files)) writeFileSync(join(OUT, name), content)

const png = (svgText: string, width: number, background?: string): Buffer =>
  new Resvg(svgText, { fitTo: { mode: 'width', value: width }, background }).render().asPng()

mkdirSync(join(OUT, 'png'), { recursive: true })
writeFileSync(join(OUT, 'png/orostride-logo-2048.png'), png(files['orostride-logo.svg']!, 2048))
writeFileSync(join(OUT, 'png/orostride-logo-white-2048.png'), png(files['orostride-logo-white.svg']!, 2048))
writeFileSync(join(OUT, 'png/orostride-logo-on-white-1200.png'), png(files['orostride-logo.svg']!, 1200, WHITE))
writeFileSync(join(OUT, 'png/orostride-mark-1024.png'), png(files['orostride-mark.svg']!, 1024))
writeFileSync(join(OUT, 'png/orostride-mark-white-1024.png'), png(files['orostride-mark-white.svg']!, 1024))
const iconSizes = [16, 24, 32, 48, 64, 128, 256, 512, 1024]
const iconFor = (s: number): string => files[s <= 32 ? 'orostride-studio-icon-small.svg' : 'orostride-studio-icon.svg']!
for (const s of iconSizes) writeFileSync(join(OUT, `png/orostride-studio-icon-${s}.png`), png(iconFor(s), s))
writeFileSync(join(OUT, 'png/orostride-avatar-1024.png'), png(files['orostride-studio-icon-tile.svg']!, 1024)) // ảnh đại diện mạng xã hội

/**
 * Ảnh chia sẻ mạng xã hội (Ko-fi, Facebook, Discord, thẻ og:image của website): nền tối có ánh đỏ,
 * logo núi khối màu đỏ + chữ trắng ở giữa. 2:1 cho Ko-fi / Twitter, 1200×630 cho Facebook / website.
 */
function social(w: number, h: number): string {
  const lg = logo('color', WHITE)
  const vb = /viewBox="([^"]+)"/.exec(lg)![1]!
  const inner = lg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
  const [, , vw, vh] = vb.split(' ').map(Number) as [number, number, number, number]
  const lh = h * 0.78
  const lw = (lh * vw) / vh
  return svg(
    `0 0 ${w} ${h}`,
    `<defs><radialGradient id="glow" cx="50%" cy="38%" r="65%"><stop offset="0" stop-color="#D64535" stop-opacity=".28"/><stop offset="1" stop-color="#D64535" stop-opacity="0"/></radialGradient></defs>` +
      `<rect width="${w}" height="${h}" fill="#0c0c10"/><rect width="${w}" height="${h}" fill="url(#glow)"/>` +
      `<svg x="${((w - lw) / 2).toFixed(1)}" y="${((h - lh) / 2).toFixed(1)}" width="${lw.toFixed(1)}" height="${lh.toFixed(1)}" viewBox="${vb}">${inner}</svg>`
  )
}
files['orostride-social.svg'] = social(1200, 600)
writeFileSync(join(OUT, 'orostride-social.svg'), files['orostride-social.svg'])
writeFileSync(join(OUT, 'png/orostride-social-1200x600.png'), png(files['orostride-social.svg'], 1200))
writeFileSync(join(OUT, 'png/orostride-social-1200x630.png'), png(social(1200, 630), 1200))
// Ảnh bìa trang Ko-fi (ngang, dài 3:1).
writeFileSync(join(OUT, 'png/orostride-kofi-cover-1500x500.png'), png(social(1500, 500), 1500))

const ico = await pngToIco([16, 24, 32, 48, 64, 128, 256].map((s) => png(iconFor(s), s)))
writeFileSync(join(OUT, 'orostride-studio.ico'), ico)

// Icon riêng của launcher.
const launcherFor = (s: number): string => files[s <= 32 ? 'orostride-launcher-icon-small.svg' : 'orostride-launcher-icon.svg']!
for (const s of iconSizes) writeFileSync(join(OUT, `png/orostride-launcher-icon-${s}.png`), png(launcherFor(s), s))
const launcherIco = await pngToIco([16, 24, 32, 48, 64, 128, 256].map((s) => png(launcherFor(s), s)))
writeFileSync(join(OUT, 'orostride-launcher.ico'), launcherIco)

console.log(`✔ Đã xuất logo vào ${OUT}`)

// ---------- Chép vào các app (chỉ khi xuất bản chính thức vào branding/) ----------
if (!args.out) {
  const ROOT = resolve(import.meta.dirname, '../../..')
  const copies: [string, Buffer | string][] = [
    // Launcher dùng icon riêng (ô tối + mũi tên): file .exe + bộ cài (electron-builder ưu tiên icon.ico).
    ['apps/launcher/build/icon.ico', launcherIco],
    ['apps/launcher/build/icon.png', png(launcherFor(512), 512)],
    // Icon cửa sổ / thông báo và khay hệ thống (main process đọc từ resources/).
    ['apps/launcher/resources/icon.png', png(launcherFor(256), 256)],
    ['apps/launcher/resources/tray.png', png(launcherFor(32), 32)],
    // Logo trong giao diện launcher (icon launcher) và CMS (icon studio).
    ['apps/launcher/src/renderer/src/assets/orostride-launcher-icon.svg', files['orostride-launcher-icon.svg']!],
    ['apps/launcher/src/renderer/src/assets/orostride-launcher-icon-small.svg', files['orostride-launcher-icon-small.svg']!],
    ['apps/launcher/src/renderer/src/assets/orostride-launcher-icon-light.svg', files['orostride-launcher-icon-light.svg']!],
    ['apps/launcher/src/renderer/src/assets/orostride-launcher-icon-small-light.svg', files['orostride-launcher-icon-small-light.svg']!],
    ['apps/admin/src/assets/orostride-studio-icon.svg', files['orostride-studio-icon.svg']!],
    ['apps/admin/public/favicon.svg', files['orostride-studio-icon-small.svg']!],
    // orostride.com (trang tài khoản): favicon, logo trên trang, logo PNG cho email (email không hiện SVG).
    ['apps/web/public/favicon.svg', files['orostride-studio-icon-small.svg']!],
    ['apps/web/public/brand/orostride-logo-white.svg', files['orostride-logo-white.svg']!],
    ['apps/web/public/brand/orostride-logo.svg', files['orostride-logo.svg']!],
    ['apps/web/public/brand/orostride-logo-white-480.png', png(files['orostride-logo-white.svg']!, 480)],
    // Website: icon studio (hero), núi (header), icon launcher (mục tải), ảnh chia sẻ mạng xã hội (og:image).
    ['apps/web/public/brand/orostride-studio-icon.svg', files['orostride-studio-icon.svg']!],
    ['apps/web/public/brand/orostride-mark.svg', files['orostride-mark.svg']!],
    ['apps/web/public/brand/orostride-launcher-icon.svg', files['orostride-launcher-icon.svg']!],
    ['apps/web/public/brand/orostride-social-1200x630.png', readFileSync(join(OUT, 'png/orostride-social-1200x630.png'))]
  ]
  for (const [rel, data] of copies) {
    const dest = join(ROOT, rel)
    mkdirSync(resolve(dest, '..'), { recursive: true })
    writeFileSync(dest, data)
  }
  console.log(`✔ Đã chép icon vào launcher và CMS (${copies.length} file)`)
}
