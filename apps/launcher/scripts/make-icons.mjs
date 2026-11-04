// Vẽ icon ứng dụng + icon khay hệ thống từ logo Orostride (logo tạm) mà không cần phần mềm đồ hoạ.
//   node apps/launcher/scripts/make-icons.mjs
// Ra: build/icon.png (512, nền tối bo góc — electron-builder tự tạo .ico từ file này)
//     resources/icon.png (256, dùng cho cửa sổ) · resources/tray.png (32, không nền)
// Khi có logo chính thức: thay các file PNG này bằng file thiết kế, không cần chạy script.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { deflateSync } from 'node:zlib'

const ROOT = join(import.meta.dirname, '..')
const GOLD = [0xf5, 0xb8, 0x3d]
const BRAND = [0xff, 0x5a, 0x36]
const BG = [0x12, 0x15, 0x1d]

// ---- hình học logo trong hệ toạ độ 24×24 (giống Logo.tsx) ----
const C = 12, R = 8.5, W = 3
const GAP = (30 * Math.PI) / 180 // cung hở ±30° bên phải
const arcEnds = [
  [C + R * Math.cos(-GAP), C + R * Math.sin(-GAP)],
  [C + R * Math.cos(GAP), C + R * Math.sin(GAP)]
]
const chevron = [[10, 8], [14.5, 12], [10, 16]]

function distSeg(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

/** Màu của điểm (x, y) trong hệ 24×24, hoặc null nếu trong suốt. */
function logoAt(x, y) {
  if (distSeg(x, y, chevron[0], chevron[1]) <= W / 2 || distSeg(x, y, chevron[1], chevron[2]) <= W / 2) return BRAND
  const d = Math.hypot(x - C, y - C)
  const a = Math.atan2(y - C, x - C)
  if (Math.abs(d - R) <= W / 2 && Math.abs(a) >= GAP) return GOLD
  for (const [ex, ey] of arcEnds) if (Math.hypot(x - ex, y - ey) <= W / 2) return GOLD
  return null
}

/** Vẽ ảnh size×size, khử răng cưa bằng lấy mẫu 4×4 mỗi pixel. */
function render(size, { background }) {
  const px = Buffer.alloc(size * size * 4)
  const S = 4
  const pad = background ? 0.17 : 0.02 // phần lề quanh logo
  const radius = size * 0.22
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let r = 0, g = 0, b = 0, a = 0
      for (let sj = 0; sj < S; sj++) {
        for (let si = 0; si < S; si++) {
          const fx = i + (si + 0.5) / S
          const fy = j + (sj + 0.5) / S
          let col = null
          // nền bo góc
          if (background) {
            const cx = Math.min(Math.max(fx, radius), size - radius)
            const cy = Math.min(Math.max(fy, radius), size - radius)
            if (Math.hypot(fx - cx, fy - cy) <= radius) col = BG
          }
          const lx = ((fx / size - pad) / (1 - 2 * pad)) * 24
          const ly = ((fy / size - pad) / (1 - 2 * pad)) * 24
          const logo = logoAt(lx, ly)
          if (logo) col = logo
          if (col) {
            r += col[0]; g += col[1]; b += col[2]; a += 1
          }
        }
      }
      const o = (j * size + i) * 4
      const n = S * S
      if (a) {
        px[o] = Math.round(r / a); px[o + 1] = Math.round(g / a); px[o + 2] = Math.round(b / a)
      }
      px[o + 3] = Math.round((a / n) * 255)
    }
  }
  return px
}

// ---- mã hoá PNG (RGBA 8-bit) ----
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
function png(size, rgba) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 6 // 8-bit RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ])
}

function save(rel, size, opts) {
  const file = join(ROOT, rel)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, png(size, render(size, opts)))
  console.log('✔', rel, `${size}×${size}`)
}

save('build/icon.png', 512, { background: true })
save('resources/icon.png', 256, { background: true })
save('resources/tray.png', 32, { background: false })
