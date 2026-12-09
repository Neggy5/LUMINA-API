// emailverify.js — email-verified key creation for LUMINA
// Flow: POST /keys/email → 6-digit code emailed → POST /keys/create with email+code (+Turnstile) → key issued & bound to that email
// Reuses Resend (RESEND_API_KEY). Codes: 15-min expiry, max 5 sends/hour/email, 1 key per email per hour.
import crypto from 'crypto';
import fs from 'fs';

const CODES_FILE = '/var/lib/pterodactyl/volumes/nexusapi/emailcodes.json';
function loadCodes() { try { return JSON.parse(fs.readFileSync(CODES_FILE, 'utf8')) } catch { return {} } }
function saveCodes(c) { fs.writeFileSync(CODES_FILE, JSON.stringify(c)) }

export function mountEmailVerify(app, BASE, KEYS, saveKeys) {
  // ── step 1: request verification code ──
  app.post('/keys/email', async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return res.status(400).json({ ok: false, error: 'Valid email required' })
    const now = Date.now()
    const codes = loadCodes()
    // per-email send cap: 5/hour
    const sent = (codes['__sends_' + email] || []).filter(t => now - t < 3600e3)
    if (sent.length >= 5) return res.status(429).json({ ok: false, error: 'Too many codes requested — try again later' })
    sent.push(now); codes['__sends_' + email] = sent
    // one key per email per hour
    const lastKey = codes['__key_' + email]
    if (lastKey && now - lastKey < 3600e3) return res.status(429).json({ ok: false, error: 'A key was already created with this email recently. Max 1 key/hour per email.' })
    const code = String(crypto.randomInt(100000, 999999))
    codes[email] = { code, exp: now + 15 * 60e3, tries: 0 }
    saveCodes(codes)
    // send email via Resend
    let via = 'none'
    try {
      if (process.env.RESEND_API_KEY) {
        const r = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            from: process.env.SMTP_FROM || 'LUMINA <onboarding@resend.dev>',
            to: [email],
            subject: `LUMINA key verification: ${code}`,
            html: `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:30px;background:#07080f;color:#f2f4fc;border-radius:16px"><h2 style="color:#2ee6a8">🔑 Your LUMINA verification code</h2><p style="color:#9aa3bd;font-size:14px">Enter this code to create your free API key:</p><p style="font-size:34px;font-weight:800;letter-spacing:8px;color:#38bdf8;margin:18px 0">${code}</p><p style="color:#9aa3bd;font-size:12px">Expires in 15 minutes. Didn't request it? Ignore this email.</p></div>`,
          }),
        })
        via = r.ok ? 'resend' : 'resend-error'
      }
    } catch { via = 'error' }
    if (via !== 'resend') {
      if (via === 'resend-error') return res.status(400).json({ ok: false, error: "Email not sent. Resend's test sender (onboarding@resend.dev) can only email the account owner's address until the zukoxmd.my.id domain is verified at resend.com/domains. Add the 3 DNS records and this works for everyone." })
      return res.status(502).json({ ok: false, error: 'Failed to send verification email — try again' })
    }
    res.json({ ok: true, message: 'Verification code sent to ' + email + ' — check your inbox (and spam). Code expires in 15 minutes.', email })
  })

  // ── step 2: create key with email + code + turnstile (wrapped by kgGuard externally) ──
  app.post('/keys/create/verified', async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase()
    const code = String(req.body?.code || '').trim()
    const name = String(req.body?.name || '').replace(/[<>&"']/g, '').trim().slice(0, 40) || email.split('@')[0]
    if (!email || !code) return res.status(400).json({ ok: false, error: 'email and code required' })
    const codes = loadCodes()
    const rec = codes[email]
    if (!rec || Date.now() > rec.exp) { delete codes[email]; saveCodes(codes); return res.status(403).json({ ok: false, error: 'Code expired or not found — request a new one' }) }
    rec.tries++
    if (rec.tries > 5) { delete codes[email]; saveCodes(codes); return res.status(429).json({ ok: false, error: 'Too many wrong attempts — request a new code' }) }
    if (rec.code !== code) { saveCodes(codes); return res.status(403).json({ ok: false, error: 'Wrong code' }) }
    // success — consume code
    delete codes[email]
    codes['__key_' + email] = Date.now()
    saveCodes(codes)
    const key = 'lumina_' + crypto.randomBytes(16).toString('hex')
    KEYS[key] = { name, plan: 'free', calls: 0, created: Date.now(), email, verified: true }
    saveKeys()
    res.json({ ok: true, message: 'Email verified — key created!', name, email, api_key: key, docs: BASE + '/docs' })
  })

  // ── page: email flow UI ──
  app.get('/keys/verify', (req, res) => {
    res.type('html').send(`<!DOCTYPE html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>LUMINA — Verified key</title>
<style>body{background:#07080f;color:#f2f4fc;font-family:system-ui,sans-serif;display:flex;justify-content:center;padding:60px 20px;min-height:100vh}.c{max-width:440px;width:100%;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);border-radius:18px;padding:34px}h1{color:#2ee6a8;font-size:20px}input{width:100%;box-sizing:border-box;background:rgba(10,12,22,.8);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:12px;color:#f2f4fc;font-size:14px;margin:8px 0}button{width:100%;background:linear-gradient(135deg,#8b5cf6,#38bdf8);border:0;border-radius:10px;padding:12px;color:#fff;font-weight:700;cursor:pointer;margin-top:8px}p{color:#9aa3bd;font-size:13px}code{color:#a5f3c8;word-break:break-all;font-size:13px;display:block;background:rgba(10,12,22,.9);padding:12px;border-radius:10px;margin:10px 0}</style></head>
<body><div class=c><h1>📧 Email-verified key</h1>
<div id=step1>
<p>Step 1 — we email you a 6-digit code (with Turnstile already passed):</p>
<input id=email type=email placeholder="you@example.com"><button onclick="reqCode()">Send code</button>
</div>
<div id=step2 style=display:none>
<p>Step 2 — enter the code from your email:</p>
<input id=code placeholder="123456" maxlength=6 inputmode=numeric><button onclick="makeKey()">Create my key →</button>
</div>
<div id=out></div>
<p style=margin-top:14px><a href="/keys" style="color:#38bdf8">← back</a></p></div>
<script>
async function post(url, body){const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:r.status,data:await r.json().catch(()=>({}))}}
async function reqCode(){
 const email=document.getElementById('email').value.trim();
 const t=document.querySelector('input[name=cf-turnstile-response]');
 const {status,data}=await post('/keys/email',{email, 'cf-turnstile-response': t?t.value:''});
 const out=document.getElementById('out'); out.innerHTML='<p>'+(data.error||data.message)+'</p>';
 if(data.ok){document.getElementById('step1').style.display='none';document.getElementById('step2').style.display='block'}
}
async function makeKey(){
 const email=document.getElementById('email').value.trim(), code=document.getElementById('code').value.trim();
 const t=document.querySelector('input[name=cf-turnstile-response]');
 const {status,data}=await post('/keys/create/verified',{email,code,name:'', 'cf-turnstile-response': t?t.value:''});
 const out=document.getElementById('out');
 if(data.ok){out.innerHTML='<p style=color:#2ee6a8>✅ Key created!</p><code>'+data.api_key+'</code><p><a href="/docs" style="color:#38bdf8">Go to docs →</a></p>';document.getElementById('step2').style.display='none'}
 else out.innerHTML='<p style=color:#ff6b6b>'+(data.error||'failed')+'</p>';
}
</script></body></html>`)
  })
}
