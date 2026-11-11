import './style.css'
import { show, supabase, takeEmailToken } from './supabase'

/** Trang mở ra khi bấm link xác nhận trong email đăng ký. */
async function main(): Promise<void> {
  const token = takeEmailToken()
  if (!token) return show('error', 'Open this page from the confirmation link in your email.')
  const { error } = await supabase.auth.verifyOtp({ token_hash: token.tokenHash, type: token.type })
  if (error) {
    return show(
      'error',
      /expired|invalid/i.test(error.message)
        ? 'This link has expired or was already used. If you already confirmed your email, just sign in to Orostride Launcher.'
        : `We couldn't confirm your email: ${error.message}`
    )
  }
  await supabase.auth.signOut({ scope: 'local' })
  show('done')
}

void main()
