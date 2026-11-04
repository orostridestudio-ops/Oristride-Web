import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import { join } from 'node:path'
import { app, BrowserWindow, safeStorage, shell } from 'electron'
import { createClient, type Session, type SupabaseClient, type SupportedStorage, type User } from '@supabase/supabase-js'
import { IPC, type ActionResult, type AuthUser, type SignUpResult } from '@shared/ipc'
import { OAUTH_CALLBACK_PORTS, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config'

/**
 * Đăng nhập người chơi bằng Supabase Auth, chạy hoàn toàn ở main process:
 * - Phiên (access/refresh token) được mã hoá bằng safeStorage (DPAPI trên Windows) rồi lưu
 *   ở userData/session.bin. Renderer chỉ nhận thông tin hiển thị (AuthUser), không thấy token.
 * - Google: mở trình duyệt mặc định (Google chặn đăng nhập trong cửa sổ nhúng) theo luồng PKCE,
 *   nhận mã trả về qua server tạm ở http://127.0.0.1:<cổng>/auth/callback.
 */

// ---------- Lưu phiên đã mã hoá ----------

const sessionFile = (): string => join(app.getPath('userData'), 'session.bin')

/** Toàn bộ dữ liệu supabase-js muốn lưu (phiên + PKCE verifier), giữ trong RAM và ghi ra đĩa khi đổi. */
let store: Record<string, string> | null = null

async function loadStore(): Promise<Record<string, string>> {
  if (store) return store
  try {
    const raw = await readFile(sessionFile())
    const json = safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(raw) : raw.toString('utf8')
    store = JSON.parse(json) as Record<string, string>
  } catch {
    store = {}
  }
  return store
}

async function persistStore(): Promise<void> {
  const data = JSON.stringify(store ?? {})
  await mkdir(app.getPath('userData'), { recursive: true })
  if (Object.keys(store ?? {}).length === 0) {
    await rm(sessionFile(), { force: true })
    return
  }
  // Nếu máy không hỗ trợ mã hoá (hiếm trên Windows), vẫn lưu để không bắt đăng nhập lại liên tục.
  const payload = safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(data) : Buffer.from(data, 'utf8')
  await writeFile(sessionFile(), payload)
}

const encryptedStorage: SupportedStorage = {
  async getItem(key) {
    return (await loadStore())[key] ?? null
  },
  async setItem(key, value) {
    ;(await loadStore())[key] = value
    await persistStore()
  },
  async removeItem(key) {
    delete (await loadStore())[key]
    await persistStore()
  }
}

// ---------- Client ----------

let client: SupabaseClient | null = null

/** Client Supabase dùng chung (đọc dữ liệu bằng quyền của người chơi đang đăng nhập, hoặc anon). */
export function supabase(): SupabaseClient {
  client ??= createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      storage: encryptedStorage,
      storageKey: 'oro-auth',
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false
    }
  })
  return client
}

function toAuthUser(user: User | null | undefined): AuthUser | null {
  if (!user) return null
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>
  const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
  const email = user.email ?? ''
  return {
    id: user.id,
    email,
    displayName: str(meta.display_name) ?? str(meta.full_name) ?? str(meta.name) ?? (email.split('@')[0] || 'Player'),
    avatarUrl: str(meta.avatar_url) ?? str(meta.picture),
    provider: str(user.app_metadata?.provider) ?? 'email'
  }
}

function broadcastUser(user: AuthUser | null): void {
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send(IPC.authUserChanged, user)
}

let listening = false
/** Người chơi renderer đang hiển thị (id) — chỉ gửi lại khi thật sự đổi. */
let lastBroadcastId: string | null | undefined

function ensureListener(): void {
  if (listening) return
  listening = true
  supabase().auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') {
      lastBroadcastId = null
      broadcastUser(null)
      return
    }
    // TOKEN_REFRESHED / INITIAL_SESSION: phiên vừa khôi phục được (ví dụ lượt làm mới đầu tiên
    // lúc khởi động bị lỗi mạng, lượt tự làm mới sau đó thành công) → báo cho giao diện.
    const user = toAuthUser(session?.user)
    if (user && (event === 'SIGNED_IN' || event === 'USER_UPDATED' || user.id !== lastBroadcastId)) {
      lastBroadcastId = user.id
      broadcastUser(user)
    }
  })
}

/** Người chơi trong phiên đã lưu trên máy (không cần mạng). */
async function storedUser(): Promise<AuthUser | null> {
  const raw = (await loadStore())['oro-auth']
  if (!raw) return null
  try {
    return toAuthUser((JSON.parse(raw) as { user?: User }).user)
  } catch {
    return null
  }
}

/** Lỗi Supabase → câu tiếng Việt cho người chơi. */
function friendly(err: { code?: string; message?: string; status?: number } | null | undefined): string {
  const code = err?.code ?? ''
  const msg = err?.message ?? ''
  const map: Record<string, string> = {
    invalid_credentials: 'Incorrect email or password.',
    email_not_confirmed: 'Email not confirmed. Check your inbox and click the confirmation link.',
    user_already_exists: 'This email is already registered. Please sign in.',
    email_exists: 'This email is already registered. Please sign in.',
    weak_password: 'Password is too weak (at least 6 characters).',
    over_email_send_rate_limit: 'Too many emails sent. Please try again in a few minutes.',
    over_request_rate_limit: 'Too many attempts. Please try again in a few minutes.',
    email_address_invalid: 'Invalid email address.',
    signup_disabled: 'New sign-ups are currently closed.',
    validation_failed: 'Invalid details.'
  }
  if (/provider is not enabled/i.test(msg)) return 'Google sign-in is not enabled on the server.'
  if (map[code]) return map[code]
  if (/fetch failed|network/i.test(msg)) return 'Can\'t reach the account server. Check your connection and try again.'
  return msg || 'Something went wrong. Please try again.'
}

// ---------- API cho IPC ----------

/** Các lượt hỏi "ai đang đăng nhập" chạy cùng lúc dùng chung một kết quả. */
let currentUserInFlight: Promise<AuthUser | null> | null = null

export function getCurrentUser(): Promise<AuthUser | null> {
  currentUserInFlight ??= resolveCurrentUser().finally(() => (currentUserInFlight = null))
  return currentUserInFlight
}

async function sessionUser(): Promise<AuthUser | null> {
  // getSession đọc phiên đã lưu và tự làm mới token nếu đã hết hạn.
  const { data, error } = await supabase().auth.getSession()
  if (error) console.warn('[auth] getSession:', error.name, error.message)
  return toAuthUser(data.session?.user)
}

async function resolveCurrentUser(): Promise<AuthUser | null> {
  ensureListener()
  let user = await sessionUser()
  // Lúc khởi động, nếu token đang được làm mới thì getSession có thể tạm trả null dù phiên vẫn còn
  // trên máy → chờ một chút rồi hỏi lại, để người chơi không thấy màn đăng nhập nháy lên.
  if (!user && (await storedUser())) {
    await new Promise((r) => setTimeout(r, 1500))
    user = await sessionUser()
  }
  if (user) {
    lastBroadcastId = user.id
    return user
  }
  // Làm mới thất bại vì mạng (mất mạng, máy chủ chậm lúc khởi động) nhưng phiên vẫn còn trên máy:
  // vẫn cho vào launcher (chơi được game đã cài). supabase-js tự thử làm mới lại sau đó.
  // Nếu refresh token bị thu hồi thật, supabase-js xoá phiên khỏi bộ lưu → storedUser() trả null.
  const offline = await storedUser()
  if (offline) {
    console.warn('[auth] using stored session; will refresh the token when online')
    lastBroadcastId = offline.id
  }
  return offline
}

export async function signIn(email: string, password: string): Promise<ActionResult> {
  ensureListener()
  const { error } = await supabase().auth.signInWithPassword({ email: email.trim(), password })
  return error ? { ok: false, error: friendly(error) } : { ok: true }
}

export async function signUp(email: string, password: string, displayName: string): Promise<SignUpResult> {
  ensureListener()
  const { data, error } = await supabase().auth.signUp({
    email: email.trim(),
    password,
    options: { data: { display_name: displayName.trim() || undefined } }
  })
  if (error) return { ok: false, error: friendly(error) }
  // Bật "Confirm email" thì Supabase không trả session cho tới khi người chơi bấm link xác nhận.
  return { ok: true, needsEmailConfirmation: !data.session }
}

export async function resetPassword(email: string): Promise<ActionResult> {
  const { error } = await supabase().auth.resetPasswordForEmail(email.trim())
  return error ? { ok: false, error: friendly(error) } : { ok: true }
}

export async function signOut(): Promise<void> {
  // scope 'local': chỉ đăng xuất máy này. Lỗi mạng cũng không sao — phiên trên máy vẫn bị xoá.
  await supabase().auth.signOut({ scope: 'local' }).catch(() => undefined)
  broadcastUser(null)
}

/** Access token còn hạn để truyền cho game (tự làm mới nếu cần), hoặc null nếu chưa đăng nhập. */
export async function getAccessToken(): Promise<string | null> {
  const { data } = await supabase().auth.getSession()
  let session: Session | null = data.session
  if (session && (session.expires_at ?? 0) * 1000 - Date.now() < 5 * 60_000) {
    session = (await supabase().auth.refreshSession()).data.session
  }
  return session?.access_token ?? null
}

// ---------- Google (trình duyệt + server tạm) ----------

let pendingGoogle: { server: Server; finish: (r: ActionResult) => void } | null = null

const PAGE = (title: string, body: string, ok: boolean): string => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${title}</title><style>body{margin:0;height:100vh;display:grid;place-items:center;background:#0b0d12;color:#e8eaf0;
font-family:'Segoe UI',system-ui,sans-serif}.c{text-align:center;max-width:420px;padding:32px}.i{font-size:48px;color:${ok ? '#22c55e' : '#f87171'}}
h1{font-size:22px;margin:12px 0 8px}p{color:#8a91a5;line-height:1.5}</style></head>
<body><div class="c"><div class="i">${ok ? '✔' : '✖'}</div><h1>${title}</h1><p>${body}</p></div></body></html>`

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

async function listenOnFirstFreePort(server: Server): Promise<number> {
  for (const port of OAUTH_CALLBACK_PORTS) {
    const ok = await new Promise<boolean>((resolve) => {
      server.once('error', () => resolve(false))
      server.listen(port, '127.0.0.1', () => resolve(true))
    })
    if (ok) return port
  }
  throw new Error('All sign-in callback ports are busy. Close some apps and try again.')
}

export async function cancelGoogleSignIn(): Promise<void> {
  pendingGoogle?.finish({ ok: false, error: 'Google sign-in was cancelled.' })
}

export async function signInWithGoogle(win: BrowserWindow | null): Promise<ActionResult> {
  ensureListener()
  await cancelGoogleSignIn()

  return new Promise<ActionResult>((resolve) => {
    let timer: NodeJS.Timeout | undefined
    let settled = false
    const server = createServer()

    const finish = (r: ActionResult): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      server.close()
      server.closeAllConnections?.()
      pendingGoogle = null
      if (r.ok && win) {
        if (win.isMinimized()) win.restore()
        win.focus()
      }
      resolve(r)
    }
    pendingGoogle = { server, finish }

    server.on('request', (req, res) => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1')
      if (url.pathname !== '/auth/callback') {
        res.writeHead(404).end()
        return
      }
      const send = (status: number, html: string): void => {
        res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(html)
      }
      const oauthError = url.searchParams.get('error_description') ?? url.searchParams.get('error')
      const code = url.searchParams.get('code')
      if (oauthError || !code) {
        const msg = oauthError ?? 'No sign-in code was received.'
        send(400, PAGE('Sign-in failed', escapeHtml(msg), false))
        finish({ ok: false, error: `Google sign-in failed: ${msg}` })
        return
      }
      void supabase()
        .auth.exchangeCodeForSession(code)
        .then(({ error }) => {
          if (error) {
            send(400, PAGE('Sign-in failed', escapeHtml(friendly(error)), false))
            finish({ ok: false, error: friendly(error) })
          } else {
            send(200, PAGE('You\'re signed in', 'You can close this tab and return to Orostride Launcher.', true))
            finish({ ok: true })
          }
        })
    })

    void (async () => {
      try {
        const port = await listenOnFirstFreePort(server)
        const { data, error } = await supabase().auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: `http://127.0.0.1:${port}/auth/callback`,
            skipBrowserRedirect: true,
            queryParams: { prompt: 'select_account' }
          }
        })
        if (error || !data.url) throw error ?? new Error('Couldn\'t create the Google sign-in link.')
        // Kiểm tra sớm: nếu Google chưa được bật, /authorize trả lỗi ngay thay vì để người chơi chờ.
        const probe = await fetch(data.url, { redirect: 'manual' })
        if (probe.status >= 400) {
          const body = (await probe.json().catch(() => ({}))) as { msg?: string; message?: string; error_code?: string }
          throw { code: body.error_code, message: body.msg ?? body.message ?? `HTTP ${probe.status}` }
        }
        await shell.openExternal(data.url)
        timer = setTimeout(() => finish({ ok: false, error: 'Google sign-in timed out (5 minutes).' }), 5 * 60_000)
      } catch (err) {
        finish({ ok: false, error: friendly(err as { code?: string; message?: string }) })
      }
    })()
  })
}
