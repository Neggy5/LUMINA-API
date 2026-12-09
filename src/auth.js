// LUMINA API v3 — accounts + login (email/password + OAuth-ready)
import crypto from 'crypto'
import fs from 'fs'
import { buildDocsHTML } from './docs.js'

const ACCOUNTS_FILE = '/var/lib/pterodactyl/volumes/nexusapi/accounts.json'
const SESSIONS = new Map()
let ACCOUNTS = {}
try { ACCOUNTS = JSON.parse(fs.readFileSync(ACCOUNTS_FILE, 'utf8')) } catch {}
const saveAccounts = () => fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify(ACCOUNTS, null, 2))

const hash = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex')
const cookie = (req) => (req.headers.cookie || '').split(';').map(s => s.trim().split('=').map(decodeURIComponent)).find(p => p[0] === 'lumina_session')?.[1]

export function mountAuth(app, BASE, KEYS, saveKeys, luminaAI) {
  const html = (body) => `<!DOCTYPE html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>LUMINA — Login</title>
<style>
@keyframes drift{0%{transform:translate(0,0) scale(1)}50%{transform:translate(40px,-30px) scale(1.08)}100%{transform:translate(0,0) scale(1)}}
@keyframes pulse{0%,100%{opacity:.7}50%{opacity:1}}
:root{--bg:#07080f;--card:rgba(255,255,255,.04);--line:rgba(255,255,255,.09);--text:#f2f4fc;--muted:#9aa3bd}
*{margin:0;padding:0;box-sizing:border-box}
body{background:var(--bg);color:var(--text);font-family:ui-sans-serif,system-ui,'Segoe UI',Roboto,sans-serif;display:flex;flex-direction:column;align-items:center;padding:60px 20px;min-height:100vh;position:relative;overflow-x:hidden}
.sky{position:fixed;inset:0;z-index:0;overflow:hidden;pointer-events:none}.orb{position:absolute;border-radius:50%;filter:blur(100px);opacity:.4;animation:drift 16s ease-in-out infinite}
.o1{width:480px;height:480px;background:radial-gradient(circle,#8b5cf6,transparent 70%);top:-160px;left:-80px}.o2{width:420px;height:420px;background:radial-gradient(circle,#ff7a59,transparent 70%);top:-100px;right:-80px;animation-delay:-6s}
.logo{display:flex;align-items:center;gap:10px;font-weight:800;font-size:20px;z-index:1;margin-bottom:24px}
.logo .sun{width:30px;height:30px;border-radius:50%;background:conic-gradient(from 210deg,#ffb454,#ff7a59,#8b5cf6,#38bdf8,#ffb454);box-shadow:0 0 22px rgba(255,180,84,.55);animation:pulse 4s infinite}
.card{position:relative;z-index:1;max-width:440px;width:100%;background:var(--card);border:1px solid var(--line);border-radius:20px;padding:34px;backdrop-filter:blur(14px);box-shadow:0 24px 80px rgba(0,0,0,.45)}
h1{font-size:22px;font-weight:800;margin-bottom:4px}
p{color:var(--muted);font-size:13.5px;margin-bottom:18px}
input{width:100%;padding:13px;border-radius:12px;border:1px solid var(--line);background:rgba(10,12,22,.9);color:#fff;font-size:14.5px;margin:7px 0;box-sizing:border-box;outline:none;transition:border-color .2s}
input:focus{border-color:rgba(255,180,84,.5)}
button{width:100%;padding:13px;border:0;border-radius:12px;background:linear-gradient(90deg,#ffb454,#ff7a59);color:#141414;font-weight:700;font-size:15px;cursor:pointer;margin-top:12px;transition:transform .15s}
button:hover{transform:translateY(-2px)}
.div{display:flex;align-items:center;gap:12px;color:var(--muted);font-size:12px;margin:18px 0}.div::before,.div::after{content:'';flex:1;height:1px;background:var(--line)}
.oa{display:flex;flex-direction:column;gap:10px}
.oa a{flex:1;display:flex;align-items:center;justify-content:center;gap:10px;padding:12px 16px;border-radius:12px;border:1px solid transparent;color:#fff;font-size:14px;font-weight:600;text-decoration:none;transition:all .2s;width:100%}
.oa a:hover{transform:translateY(-2px);filter:brightness(1.12)}
.oa .gh{background:#24292f;border-color:#3a4149}
.oa .gh:hover{background:#2f363d}
.oa .gg{background:#ffffff;color:#1f1f1f;border-color:#dadce0}
.oa .gg:hover{background:#f8f9fa}
.oa .tg{background:#229ED9}
.oa .tg:hover{background:#1d8cbe}
.oa .ml{background:linear-gradient(90deg,#a78bfa,#f472b6);color:#fff}
.oa .ml:hover{filter:brightness(1.08)}
.oa svg{flex-shrink:0}
.oa .divider-note{font-size:11.5px;color:var(--muted);text-align:center}
.alt{margin-top:18px;text-align:center;font-size:13px;color:var(--muted)}.alt a{color:#38bdf8;text-decoration:none}
.msg{padding:11px;border-radius:10px;font-size:13px;margin-bottom:10px}
.err{background:rgba(255,80,80,.12);color:#ff8f8f;border:1px solid rgba(255,80,80,.3)}
.good{background:rgba(46,230,168,.1);color:#2ee6a8;border:1px solid rgba(46,230,168,.3)}
code{background:rgba(10,12,22,.9);border:1px solid var(--line);padding:12px;border-radius:10px;display:block;word-break:break-all;font-size:13px;color:#a5f3c8;margin:12px 0;font-family:ui-monospace,monospace}
</style></head><body><div class=sky><div class="orb o1"></div><div class="orb o2"></div></div>
<div class=logo><span class=sun></span>LUMINA</div><div class=card>` + body + `</div></body></html>`

  const loginPage = (msg, err) => html(`
  <h1>Welcome back 👋</h1><p>Login to manage your API keys and see your usage.</p>
  ${msg ? `<div class="msg ${err ? 'err' : 'good'}">${msg}</div>` : ''}
  <form method=POST action="/login"><input name=email type=email placeholder="Email" required><input name=password type=password placeholder="Password" required minlength=6><button>Login →</button></form>
  <div class=div>or continue with</div>
  <div class=oa>
    <a class=gh href="/auth/github"><svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>Continue with GitHub</a>
    <a class=tg href="/auth/telegram"><svg width="18" height="18" viewBox="0 0 24 24" fill="#fff"><path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z"/></svg>Continue with Telegram</a>
    <a class=gg href="/auth/google"><svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"/><path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"/><path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"/><path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"/></svg>Continue with Google</a>
    <a class=ml href="/magic">✨ Continue with Email Magic Link</a>
  </div>
  <div class=alt>No account? <a href="/signup">Sign up free</a> · <a href="/">← Home</a></div>`)

  const signupPage = (msg, err) => html(`
  <h1>Create your account 🚀</h1><p>Free forever — 200 requests/day, 50+100 endpoints, no credit card.</p>
  ${msg ? `<div class="msg ${err ? 'err' : 'good'}">${msg}</div>` : ''}
  <form method=POST action="/signup"><input name=email type=email placeholder="Email" required><input name=password type=password placeholder="Password (min 6 chars)" required minlength=6><button>Create account →</button></form>
  <div class=div>or continue with</div>
  <div class=oa><a class=gh href="/auth/github"><svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>Continue with GitHub</a><a class=tg href="/auth/telegram"><svg width="18" height="18" viewBox="0 0 24 24" fill="#fff"><path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z"/></svg>Continue with Telegram</a><a class=gg href="/auth/google"><svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"/><path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"/><path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"/><path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"/></svg>Continue with Google</a><a class=ml href="/magic">✨ Continue with Email Magic Link</a></div>
  <div class=alt>Already registered? <a href="/login">Login</a> · <a href="/">← Home</a></div>`)

  const dashPage = (email, key, plan, calls, used, limit) => html(`
  <h1>Your dashboard ✨</h1><p>Logged in as <b>${email}</b></p>
  <div class="msg good">Plan: <b>${plan}</b> · Total calls: <b>${calls}</b> · Today: <b>${used}/${limit === 'unlimited' ? '∞' : limit}</b></div>
  <p>Your API key (keep it secret):</p><code>${key || 'no key yet — click below'}</code>
  ${key ? '' : `<form method=POST action="/dashboard/key"><button>Generate my free API key →</button></form>`}
  <div class=oa style=margin-top:14px><a href="/docs">📖 Docs</a><a href="/keys">+ New key</a><a href="/logout">Logout</a></div>
  <div class=alt><a href="/">← Home</a></div>`)

  // OAuth config (env or placeholder until user registers apps)
  const GH = { id: process.env.GITHUB_CLIENT_ID, secret: process.env.GITHUB_CLIENT_SECRET }
  const GO = { id: process.env.GOOGLE_CLIENT_ID, secret: process.env.GOOGLE_CLIENT_SECRET }

  const issueSession = (res, email) => {
    const sid = crypto.randomBytes(24).toString('hex')
    SESSIONS.set(sid, { email, exp: Date.now() + 30 * 864e5 })
    res.setHeader('Set-Cookie', 'lumina_session=' + sid + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000')
  }
  const ensureAccount = (email, via) => { if (!ACCOUNTS[email]) { const salt = crypto.randomBytes(16).toString('hex'); ACCOUNTS[email] = { salt, hash: hash(crypto.randomBytes(12).toString('hex'), salt), created: Date.now(), via }; saveAccounts() } }
  const currentUser = (req) => { const s = cookie(req) && SESSIONS.get(cookie(req)); if (!s || s.exp < Date.now()) return null; return s.email }
  const accountKey = (email) => Object.entries(KEYS).find(([k, v]) => v.owner === email)?.[0]

  // ---- pages ----
  app.get('/login', (req, res) => { const e = currentUser(req); if (e) return res.redirect('/dashboard'); res.type('html').send(loginPage()) })
  app.get('/signup', (req, res) => res.type('html').send(signupPage()))
  app.get('/logout', (req, res) => { const c = cookie(req); if (c) SESSIONS.delete(c); res.setHeader('Set-Cookie', 'lumina_session=; Path=/; Max-Age=0'); res.redirect('/login') })

  app.post('/signup', (req, res) => {
    const email = String(req.body?.email || '').toLowerCase().trim().slice(0, 80)
    const pw = String(req.body?.password || '')
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.type('html').send(signupPage('Enter a valid email address.', true))
    if (pw.length < 6) return res.type('html').send(signupPage('Password must be at least 6 characters.', true))
    if (ACCOUNTS[email]) return res.type('html').send(signupPage('That email is already registered — login instead.', true))
    const salt = crypto.randomBytes(16).toString('hex')
    ACCOUNTS[email] = { salt, hash: hash(pw, salt), created: Date.now() }
    saveAccounts()
    issueSession(res, email)
    res.redirect('/dashboard')
  })

  app.post('/login', (req, res) => {
    const email = String(req.body?.email || '').toLowerCase().trim()
    const a = ACCOUNTS[email]
    if (!a || hash(String(req.body?.password || ''), a.salt) !== a.hash) return res.type('html').send(loginPage('Wrong email or password.', true))
    issueSession(res, email)
    res.redirect('/dashboard')
  })

  // ---- dashboard ----
  app.get('/dashboard', (req, res) => {
    const email = currentUser(req)
    if (!email) return res.redirect('/login')
    const k = accountKey(email)
    const entry = k ? KEYS[k] : null
    const today = new Date().toISOString().slice(0, 10)
    const used = entry ? (entry.day === today ? entry.dayCalls : 0) : 0
    res.type('html').send(dashPage(email, k || null, entry?.plan || 'free', entry?.calls || 0, used, entry?.plan === 'master' ? 'unlimited' : 200))
  })
  app.post('/dashboard/key', (req, res) => {
    const email = currentUser(req)
    if (!email) return res.redirect('/login')
    if (accountKey(email)) return res.redirect('/dashboard')
    const key = 'lumina_' + crypto.randomBytes(16).toString('hex')
    KEYS[key] = { name: email.split('@')[0], plan: 'free', calls: 0, created: Date.now(), owner: email }
    saveKeys()
    res.redirect('/dashboard')
  })

  // ---- OAuth (works once client IDs are set; otherwise shows setup note) ----
  const oauthStart = (provider) => (req, res) => {
    if (provider === 'github' && GH.id) return res.redirect('https://github.com/login/oauth/authorize?client_id=' + GH.id + '&redirect_uri=' + encodeURIComponent(BASE + '/auth/github/callback') + '&scope=user:email')
    if (provider === 'google' && GO.id) return res.redirect('https://accounts.google.com/o/oauth2/v2/auth?client_id=' + GO.id + '&redirect_uri=' + encodeURIComponent(BASE + '/auth/google/callback') + '&response_type=code&scope=openid%20email%20profile')
    res.type('html').send(html(`<h1>${provider === 'github' ? '🐙 GitHub' : '🔎 Google'} login</h1><div class="msg err">${provider === 'github' ? 'GitHub' : 'Google'} OAuth is not configured yet.</div><p>To enable it, register an OAuth app and set the client ID/secret as environment variables:</p><code>${provider === 'github' ? 'GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET' : 'GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET'}</code><p>Callback URL: <b>${BASE}/auth/${provider}/callback</b></p><div class=alt><a href="/login">← Back to login</a></div>`))
  }
  app.get('/auth/github', oauthStart('github'))
  app.get('/auth/google', oauthStart('google'))

  app.get('/auth/github/callback', async (req, res) => {
    try {
      const code = req.query.code
      const tr = await fetch('https://github.com/login/oauth/access_token', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ client_id: GH.id, client_secret: GH.secret, code }) })
      const tj = await tr.json()
      const ur = await fetch('https://api.github.com/user/emails', { headers: { Authorization: 'Bearer ' + tj.access_token, 'User-Agent': 'LUMINA-API' } })
      const uj = await ur.json()
      const email = (uj.find(e => e.primary) || uj[0])?.email
      if (!email) throw new Error('no email from GitHub')
      if (!ACCOUNTS[email]) { const salt = crypto.randomBytes(16).toString('hex'); ACCOUNTS[email] = { salt, hash: hash(crypto.randomBytes(12).toString('hex'), salt), created: Date.now(), via: 'github' }; saveAccounts() }
      issueSession(res, email)
      res.redirect('/dashboard')
    } catch (e) { res.type('html').send(loginPage('GitHub login failed: ' + String(e.message).slice(0, 80), true)) }
  })
  app.get('/auth/google/callback', async (req, res) => {
    try {
      const code = req.query.code
      const tr = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: GO.id, client_secret: GO.secret, code, grant_type: 'authorization_code', redirect_uri: BASE + '/auth/google/callback' }) })
      const tj = await tr.json()
      const ur = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', { headers: { Authorization: 'Bearer ' + tj.access_token } })
      const uj = await ur.json()
      const email = uj.email
      if (!email) throw new Error('no email from Google')
      if (!ACCOUNTS[email]) { const salt = crypto.randomBytes(16).toString('hex'); ACCOUNTS[email] = { salt, hash: hash(crypto.randomBytes(12).toString('hex'), salt), created: Date.now(), via: 'google' }; saveAccounts() }
      issueSession(res, email)
      res.redirect('/dashboard')
    } catch (e) { res.type('html').send(loginPage('Google login failed: ' + String(e.message).slice(0, 80), true)) }
  })

  // ---- magic-link request page ----
  app.get('/magic', (req, res) => {
    res.type('html').send(html(`
    <h1>✉️ Login with magic link</h1><p>Enter your email — we'll send a one-click login link, valid 15 minutes. No password needed.</p>
    <form method=POST action="/magic"><input name=email type=email placeholder="Email" required><button>Send my login link →</button></form>
    <div class=alt><a href="/login">← Other login methods</a></div>`))
  })

  return { issueSession, ensureAccount, currentUser, accountKey }
}

// magic.js consumes { issueSession, ensureAccount } — attached by index.js via mountAuth return
