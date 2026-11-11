import './style.css'
import { show, supabase, takeEmailToken } from './supabase'

/** Trang mở ra khi bấm link "Forgot password" trong email: nhập mật khẩu mới. */
async function main(): Promise<void> {
  const token = takeEmailToken()
  if (!token) return show('error', 'Open this page from the password reset link in your email.')
  const { error } = await supabase.auth.verifyOtp({ token_hash: token.tokenHash, type: 'recovery' })
  if (error) {
    return show(
      'error',
      /expired|invalid/i.test(error.message)
        ? 'This link has expired or was already used. In Orostride Launcher, click "Forgot password?" to get a new one.'
        : `We couldn't open this reset link: ${error.message}`
    )
  }
  show('form')

  const form = document.querySelector<HTMLFormElement>('form')!
  const err = document.querySelector<HTMLElement>('.form-error')!
  const button = form.querySelector('button')!
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const data = new FormData(form)
    const password = String(data.get('password') ?? '')
    const confirm = String(data.get('confirm') ?? '')
    err.textContent = ''
    if (password.length < 6) return void (err.textContent = 'Use at least 6 characters.')
    if (password !== confirm) return void (err.textContent = "The two passwords don't match.")
    button.disabled = true
    const { error: updateError } = await supabase.auth.updateUser({ password })
    button.disabled = false
    if (updateError) return void (err.textContent = updateError.message)
    await supabase.auth.signOut({ scope: 'local' })
    show('done')
  })
}

void main()
