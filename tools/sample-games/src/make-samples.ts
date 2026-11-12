/**
 * Tạo bản build giả của 2 game mẫu, mỗi game 2 phiên bản, bố cục giống build Unity:
 *
 *   sample-games/build/<gameId>/<version>/
 *     <Game>.exe, UnityPlayer.dll, UnityCrashHandler64.exe, game-info.txt
 *     <Game>_Data/{level0, sharedassets0.assets, Managed/Assembly-CSharp.dll, …}
 *     <Game>_BurstDebugInformation_DoNotShip/   (publisher phải bỏ qua thư mục này)
 *
 * Bản thứ 2 sửa vài file, thêm 1 file và xoá 1 file so với bản đầu, để test cập nhật chỉ tải phần đổi.
 * Nội dung file sinh tất định theo "seed" nên chạy lại vẫn cho ra cùng hash.
 *
 *   npm run samples                     # chỉ tạo build
 *   npm run samples -- --publish first  # tạo build + phát hành bản đầu của mỗi game lên dev-cdn
 *   npm run samples -- --publish all    # phát hành cả 2 bản (bản sau thành latest)
 */
import { execFileSync } from 'node:child_process'
import { createCipheriv, createHash } from 'node:crypto'
import { createWriteStream, existsSync } from 'node:fs'
import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { once } from 'node:events'
import { parseArgs } from 'node:util'
import { CDN_ROOT, REPO_ROOT, SAMPLES_ROOT } from '../../publisher/src/workdir.ts'
import { LocalStorage } from '../../publisher/src/storage.ts'
import { CATALOG_GAMES_KEY, CATALOG_NEWS_KEY, buildCatalog, type GameRecord, type NewsRecord } from '../../../packages/shared/src/content.ts'

const OUT_ROOT = SAMPLES_ROOT
const CSC = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe'
const MB = 1024 * 1024

interface FileSpec {
  /** MB, có thể lẻ */
  size: number
  /** đổi seed = đổi nội dung = đổi hash */
  seed: string
}

interface VersionSpec {
  version: string
  files: Record<string, FileSpec>
}

interface GameSpec {
  id: string
  title: string
  exeName: string
  accent: string
  versions: VersionSpec[]
}

function unityLayout(exe: string, seedPrefix: string, scale: number): Record<string, FileSpec> {
  const data = `${exe}_Data`
  const f = (size: number, seed: string): FileSpec => ({ size: size * scale, seed: `${seedPrefix}:${seed}` })
  return {
    'UnityPlayer.dll': f(6, 'unityplayer'),
    'UnityCrashHandler64.exe': f(0.5, 'crashhandler'),
    [`${data}/globalgamemanagers`]: f(0.8, 'ggm'),
    [`${data}/level0`]: f(8, 'level0'),
    [`${data}/level1`]: f(12, 'level1'),
    [`${data}/sharedassets0.assets`]: f(20, 'shared0'),
    [`${data}/resources.assets`]: f(10, 'resources'),
    [`${data}/Managed/Assembly-CSharp.dll`]: f(1.5, 'asm-csharp'),
    [`${data}/Managed/UnityEngine.CoreModule.dll`]: f(2, 'coremodule'),
    [`${data}/StreamingAssets/intro.bin`]: f(6, 'intro'),
    [`${exe}_BurstDebugInformation_DoNotShip/lib_burst_generated.txt`]: f(0.1, 'burst')
  }
}

function makeGames(): GameSpec[] {
  const sky = unityLayout('SkyRaiders', 'sky', 1)
  const farm = unityLayout('MysticFarm', 'farm', 0.6)
  return [
    {
      id: 'sky-raiders',
      title: 'Sky Raiders',
      exeName: 'SkyRaiders',
      accent: '#f97316',
      versions: [
        { version: '1.0.0', files: sky },
        {
          version: '1.0.1',
          files: (() => {
            const v = { ...sky }
            v['SkyRaiders_Data/level1'] = { size: 12, seed: 'sky:level1:v101' } // màn chơi sửa
            v['SkyRaiders_Data/Managed/Assembly-CSharp.dll'] = { size: 1.6, seed: 'sky:asm:v101' } // code mới
            v['SkyRaiders_Data/level2'] = { size: 9, seed: 'sky:level2' } // màn chơi mới
            delete v['SkyRaiders_Data/StreamingAssets/intro.bin'] // bỏ video intro
            return v
          })()
        }
      ]
    },
    {
      id: 'mystic-farm',
      title: 'Mystic Farm',
      exeName: 'MysticFarm',
      accent: '#22c55e',
      versions: [
        { version: '0.3.1', files: farm },
        {
          version: '0.3.2',
          files: (() => {
            const v = { ...farm }
            v['MysticFarm_Data/sharedassets0.assets'] = { size: 13, seed: 'farm:shared0:v032' }
            v['MysticFarm_Data/Managed/Assembly-CSharp.dll'] = { size: 1, seed: 'farm:asm:v032' }
            return v
          })()
        }
      ]
    }
  ]
}

/** Sinh dữ liệu giả tất định: AES-256-CTR mã hoá toàn số 0 với khoá lấy từ seed (rất nhanh). */
async function writeDeterministic(path: string, bytes: number, seed: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true })
  const key = createHash('sha256').update(seed).digest()
  const iv = createHash('md5').update(seed).digest()
  const cipher = createCipheriv('aes-256-ctr', key, iv)
  const out = createWriteStream(path)
  const zero = Buffer.alloc(MB)
  let left = bytes
  while (left > 0) {
    const n = Math.min(left, zero.length)
    if (!out.write(cipher.update(zero.subarray(0, n)))) await once(out, 'drain')
    left -= n
  }
  out.end()
  await once(out, 'finish')
}

function compileExe(game: GameSpec, cacheDir: string): string {
  const exePath = join(cacheDir, `${game.exeName}.exe`)
  if (existsSync(exePath)) return exePath
  if (!existsSync(CSC)) throw new Error(`Không tìm thấy trình biên dịch C#: ${CSC}`)
  execFileSync(
    CSC,
    [
      '/nologo',
      '/target:winexe',
      '/optimize+',
      '/codepage:65001', // file nguồn là UTF-8 (có tiếng Việt)
      `/out:${exePath}`,
      '/r:System.Windows.Forms.dll',
      '/r:System.Drawing.dll',
      resolve(import.meta.dirname, 'FakeGame.cs')
    ],
    { stdio: 'inherit' }
  )
  return exePath
}

async function main(): Promise<void> {
  const { values: a } = parseArgs({
    options: { publish: { type: 'string' }, clean: { type: 'boolean', default: false } }
  })
  if (a.publish && a.publish !== 'first' && a.publish !== 'all') {
    throw new Error('--publish phải là "first" hoặc "all"')
  }
  if (a.clean) await rm(OUT_ROOT, { recursive: true, force: true })

  const cacheDir = join(OUT_ROOT, '.exe-cache')
  await mkdir(cacheDir, { recursive: true })

  for (const game of makeGames()) {
    // Biên dịch 1 lần mỗi game và dùng chung cho mọi phiên bản → exe giống hệt nhau giữa các bản,
    // để test việc publisher/launcher dùng lại file không đổi.
    const exe = compileExe(game, cacheDir)

    for (const v of game.versions) {
      const dir = join(OUT_ROOT, game.id, v.version)
      await rm(dir, { recursive: true, force: true })
      await mkdir(dir, { recursive: true })
      await copyFile(exe, join(dir, `${game.exeName}.exe`))
      await writeFile(join(dir, 'game-info.txt'), `title=${game.title}\nversion=${v.version}\naccent=${game.accent}\n`)
      let total = 0
      for (const [rel, spec] of Object.entries(v.files)) {
        const bytes = Math.round(spec.size * MB)
        total += bytes
        await writeDeterministic(join(dir, rel), bytes, spec.seed)
      }
      console.log(`✔ ${game.id} ${v.version} → ${dir} (${(total / MB).toFixed(0)} MB)`)
    }
  }

  if (a.publish) {
    const cli = resolve(REPO_ROOT, 'tools/publisher/src/cli.ts')
    for (const game of makeGames()) {
      const versions = a.publish === 'first' ? game.versions.slice(0, 1) : game.versions
      for (const v of versions) {
        execFileSync(
          process.execPath,
          [cli, '--game', game.id, '--version', v.version, '--dir', join(OUT_ROOT, game.id, v.version), '--force'],
          { stdio: 'inherit' }
        )
      }
    }
    await writeSampleCatalog()
  }
}

/** catalog/games.json + news.json trên dev-cdn (trên mạng thì CMS sinh ra): để launcher bản dev có game mà hiện. */
async function writeSampleCatalog(): Promise<void> {
  const now = new Date().toISOString()
  const games: GameRecord[] = makeGames().map((g, i) => ({
    id: g.id,
    title: g.title,
    tagline: `Sample game for testing the launcher (${g.versions.map((v) => v.version).join(' → ')}).`,
    description: 'A fake Unity-style build made by tools/sample-games. It opens a small window showing its version.',
    developer: 'Orostride Studio',
    accent: g.accent,
    cover_url: null,
    banner_url: null,
    icon_url: null,
    tags: i === 0 ? ['Action', 'Sample'] : ['Casual', 'Sample'],
    featured: i === 0,
    sort_order: i,
    published: true,
    screenshots: [],
    release_date: null,
    requirements: 'OS: Windows 10 or 11',
    updated_at: now
  }))
  const news: NewsRecord[] = [
    {
      id: '00000000-0000-4000-8000-000000000001',
      game_id: games[0]?.id ?? null,
      title: 'Sample news post',
      summary: 'This post comes from tools/sample-games.',
      body_html: '<p>Hello from the sample catalog.</p>',
      image_url: null,
      url: null,
      published: true,
      published_at: now,
      updated_at: now
    }
  ]
  const built = buildCatalog(games, news)
  const storage = new LocalStorage(CDN_ROOT)
  await storage.putJson(CATALOG_GAMES_KEY, { generatedAt: now, items: built.games })
  await storage.putJson(CATALOG_NEWS_KEY, { generatedAt: now, items: built.news })
  console.log(`✔ catalog → ${CDN_ROOT} (${built.games.length} game)`)
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
