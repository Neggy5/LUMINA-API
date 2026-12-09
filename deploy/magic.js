// LUMINA API v3.1 — magic link (email) + Telegram login
import crypto from 'crypto'
import fs from 'fs'

const LINKS_FILE = '/var/lib/pterodactyl/volumes/nexusapi/magiclinks.json'
let LINKS = {}
try { LINKS = JSON.parse(fs.readFileSync(LINKS_FILE, 'utf8')) } catch {}
const saveLinks = () => fs.writeFileSync(LINKS_FILE, JSON.stringify(LINKS, null, 2))

// Telegram: verify Telegram Login Widget signature
function verifyTelegram(auth, botToken) {
  const secret = crypto.createHash('sha256').update(botToken).digest()
  const checkString = Object.keys(auth).filter(k => k !== 'hash').sort().map(k => k + '=' + auth[k]).join('\n')
  return crypto.createHmac('sha256', secret).update(checkString).digest('hex') === auth.hash
}

// sends magic-link email via nodemailer SMTP (env SMTP_*) or falls back to resend.com API (env RESEND_API_KEY)
async function sendMagicEmail(email, link) {
  const nm = await import('nodemailer').catch(() => null)
  if (nm && process.env.SMTP_HOST) {
    const tr = nm.createTransport({ host: process.env.SMTP_HOST, port: +(process.env.SMTP_PORT || 587), secure: process.env.SMTP_SECURE === '1', auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } })
    await tr.sendMail({ from: process.env.SMTP_FROM || 'LUMINA API <no-reply@zukoxmd.my.id>', to: email, subject: 'Your LUMINA login link ☀️', html: `<div style="font-family:sans-serif;max-width:480px;margin:auto;padding:30px;background:#07080f;color:#f2f4fc;border-radius:16px"><h2 style="color:#ffb454">☀️ LUMINA API</h2><p>Click to log in (valid 15 minutes):</p><p><a href="${link}" style="background:linear-gradient(90deg,#ffb454,#ff7a59);color:#141414;padding:12px 26px;border-radius:10px;font-weight:bold;text-decoration:none">Log in →</a></p><p style="color:#9aa3bd;font-size:12px">If you didn't request this, ignore this email.</p></div>` })
    return 'smtp'
  }
  if (process.env.RESEND_API_KEY) {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: process.env.SMTP_FROM || 'LUMINA <onboarding@resend.dev>', to: [email], subject: 'Your LUMINA login link ☀️', html: `<p>Click to log in (valid 15 minutes):</p><p><a href="${link}"><b>Log in to LUMINA →</b></a></p>` }) })
    if (!r.ok) throw new Error('email send failed: ' + (await r.text()).slice(0, 100))
    return 'resend'
  }
  throw new Error('SMTP_NOT_CONFIGURED')
}

export function mountMagic(app, BASE, KEYS, saveKeys, issueSession, saveAccounts, ensureAccount) {
  // ---- magic link: request ----
  app.post('/magic', (req, res) => {
    const email = String(req.body?.email || '').toLowerCase().trim().slice(0, 80)
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.type('html').send(`<h1>Invalid email</h1><p><a href="/login">← back</a></p>`)
    const token = crypto.randomBytes(24).toString('hex')
    LINKS[token] = { email, exp: Date.now() + 15 * 60_000 }
    // keep file small
    for (const [k, v] of Object.entries(LINKS)) if (v.exp < Date.now()) delete LINKS[k]
    saveLinks()
    const link = BASE + '/magic/' + token
    sendMagicEmail(email, link).then(via => {
      res.type('html').send(`<!DOCTYPE html><html><head><meta charset=utf-8><title>Check your email</title><style>body{background:#07080f;color:#f2f4fc;font-family:system-ui,sans-serif;display:flex;justify-content:center;padding:80px 20px}.c{max-width:460px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);border-radius:18px;padding:34px;backdrop-filter:blur(14px)}h1{color:#2ee6a8;font-size:21px}p{color:#9aa3bd;font-size:14px}code{color:#38bdf8;font-size:12px;word-break:break-all}</style></head><body><div class=c><h1>📬 Link sent!</h1><p>We emailed a magic login link to <b>${email}</b> (via ${via}). It expires in 15 minutes.</p><p style="font-size:12px">Dev shortcut: <code>${link}</code></p><p><a href="/login" style="color:#38bdf8">← back to login</a></p></div></body></html>`)
    }).catch(e => {
      const setup = e.message === 'SMTP_NOT_CONFIGURED'
      res.type('html').send(`<!DOCTYPE html><html><head><meta charset=utf-8><title>Magic link</title><style>body{background:#07080f;color:#f2f4fc;font-family:system-ui,sans-serif;display:flex;justify-content:center;padding:80px 20px}.c{max-width:500px;background:rgba(255,255,255,.04);border:1px solid rgba(255,180,84,.3);border-radius:18px;padding:34px}h1{color:#ffb454;font-size:20px}p{color:#9aa3bd;font-size:14px}code{display:block;background:rgba(10,12,22,.9);padding:12px;border-radius:10px;font-size:12.5px;color:#a5f3c8;word-break:break-all;margin:10px 0}a{color:#38bdf8}</style></head><body><div class=c><h1>✉️ ${setup ? 'Email sending not configured yet' : 'Could not send email'}</h1>${setup ? `<p>Magic links need an email sender. Set <b>one</b> of these in /etc/lumina/oauth.env then restart:</p><code>RESEND_API_KEY=re_...   # resend.com — free 100 emails/day, no domain needed<br>SMTP_HOST=smtp.gmail.com<br>SMTP_PORT=465<br>SMTP_SECURE=1<br>SMTP_USER=you@gmail.com<br>SMTP_PASS=app-password<br>SMTP_FROM=you@gmail.com</code><p>Meanwhile, dev bypass link:</p><code>${link}</code>` : `<p>${String(e.message).slice(0, 150)}</p><p>Dev bypass link:</p><code>${link}</code>`}</p><p><a href="/login">← back</a></p></div></body></html>`)
    })
  })

  // ---- magic link: consume ----
  app.get('/magic/:token', (req, res) => {
    const l = LINKS[req.params.token]
    if (!l || l.exp < Date.now()) return res.status(410).type('html').send(`<h1 style="color:#f2f4fc;font-family:sans-serif">🔗 Link expired or already used</h1><p><a href="/login" style="color:#38bdf8">Request a new one</a></p>`)
    delete LINKS[req.params.token]; saveLinks()
    ensureAccount(l.email, 'magic')
    issueSession(res, l.email)
    res.redirect('/dashboard')
  })

  // ---- Telegram login widget ----
  const BOT = process.env.TELEGRAM_BOT_TOKEN
  app.get('/auth/telegram', (req, res) => {
    if (!BOT) return res.type('html').send(`<h1 style="color:#f2f4fc;font-family:sans-serif">Telegram login not configured — set TELEGRAM_BOT_TOKEN + TELEGRAM_BOT_NAME</h1><p><a href="/login" style="color:#38bdf8">← back</a></p>`)
    const botName = process.env.TELEGRAM_BOT_NAME || 'LUMINA'
    res.type('html').send(`<!DOCTYPE html><html><head><meta charset=utf-8><title>Telegram Login</title>
<script src="https://telegram.org/js/telegram-widget.js?22" data-telegram-login="${botName}" data-size=large data-auth-url="${BASE}/auth/telegram/callback" data-request-access=write></script>
<style>body{background:#07080f;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;color:#f2f4fc;font-family:sans-serif}p{color:#9aa3bd}</style></head>
<body><h2>☀️ Login with Telegram</h2><div id=widget></div><script>document.currentScript.remove()</script></body></html>`)
  })
  app.get('/auth/telegram/callback', (req, res) => {
    if (!BOT) return res.redirect('/login')
    const a = { ...req.query }
    if (!a.id || !verifyTelegram(a, BOT)) return res.status(401).type('html').send('<h1 style="color:#f2f4fc;font-family:sans-serif">❌ Telegram verification failed</h1><p><a href="/login" style="color:#38bdf8">back</a></p>')
    if (Date.now() / 1000 - a.auth_date > 86400) return res.redirect('/login')
    const email = 'tg' + a.id + '@telegram.lumina'
    ensureAccount(email, 'telegram:' + (a.username || a.first_name))
    issueSession(res, email)
    res.redirect('/dashboard')
  })
}
