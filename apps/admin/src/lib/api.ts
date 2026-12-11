/** Gọi API của Worker CMS (/api/*, xem worker/index.ts); đăng nhập do Cloudflare Access kiểm tra. */

/*
 * Đăng nhập do Cloudflare Access lo: cookie của Access tự đi kèm mọi request cùng origin, không cần header.
 * Phiên Access hết hạn → Access chuyển hướng request sang trang đăng nhập (khác origin).
 */
const SIGNED_OUT = 'Could not reach the CMS server. If you have been away for a while, your sign-in may have expired: reload the page.'

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await withRetry(async () => {
    let r: Response
    try {
      r = await fetch(`/api/${path}`, {
        ...init,
        redirect: 'manual',
        headers: { 'content-type': 'application/json', ...init.headers }
      })
    } catch (err) {
      if ((err as Error).name === 'AbortError') throw err
      throw new Error(SIGNED_OUT)
    }
    if (r.type === 'opaqueredirect') throw new Error('Your sign-in expired. Reload the page to sign in again.')
    if (r.status >= 500) {
      const body = (await r.json().catch(() => ({}))) as { error?: string }
      throw new Error(body.error ?? `Server error ${r.status}`)
    }
    return r
  }, init.signal ?? undefined)
  const body = (await res.json().catch(() => ({}))) as T & { error?: string }
  if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`)
  return body
}

async function withRetry<T>(fn: () => Promise<T>, signal?: AbortSignal, tries = 4): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn()
    } catch (err) {
      if (signal?.aborted || i >= tries - 1 || (err as Error).name === 'AbortError') throw err
      await new Promise((r) => setTimeout(r, 1000 * 2 ** i))
    }
  }
}

export function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`
  const u = ['KB', 'MB', 'GB', 'TB']
  let v = n / 1024
  let i = 0
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024
    i++
  }
  return `${v.toFixed(v >= 100 ? 0 : 1)} ${u[i]}`
}
