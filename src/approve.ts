// The page behind the button in the sign-in e-mail. It never signs in itself: it hands the e-mail's token to the
// waiting app (see supabase/migrations/*_pending_logins.sql), which then signs itself in.
import { SUPABASE_URL, SUPABASE_KEY } from './supabase'

const params = new URLSearchParams(location.search)
const request = params.get('r')
const token = params.get('th')
const el = (id: string) => document.getElementById(id)!
const show = (id: string) => ['ready', 'done', 'error'].forEach(s => (el(s).hidden = s !== id))

if (!request || !token) show('error')

el('confirm').addEventListener('click', async () => {
  const button = el('confirm') as HTMLButtonElement
  button.disabled = true
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/login_link_approve`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ request, token }),
    })
    if ((await res.json()) !== true) throw new Error('expired')
    // Same device: the app's waiting sign-in is in this browser's storage. On Android this page can even have
    // replaced the app in its own window, so open the app, which finishes the sign-in
    if (localStorage.getItem('pendingSignIn')?.includes(request!)) return location.replace(import.meta.env.BASE_URL)
    show('done')
    // Only works when a script opened this tab; otherwise the "Gelukt" screen stays
    window.close()
  } catch (err) {
    if (err instanceof TypeError) el('why').textContent = 'Geen verbinding. Controleer je internet en probeer het opnieuw.'
    show('error')
  }
})
