// ☀️ LUMINA API v2 — 50 endpoints · dev keys · full docs + playground
// Security: API keys (self-serve registration), per-key rate limiting, SSRF guard, validation
import express from 'express'
import crypto from 'crypto'
import fs from 'fs'
import path from 'node:path'
import https from 'node:https'
import { execFile } from 'node:child_process'
import { buildDocsHTML } from './docs.js'
import { buildLandingHTML } from './landing.js'

const PORT = process.env.PORT || 25680
const BASE = 'https://api.zukoxmd.my.id'
const KEY_FILE = process.env.KEY_FILE || '/data/keys.json'
const app = express()
app.disable('x-powered-by')
// self-hosted file service FIRST (needs raw bodies, before json/urlencoded parsers)
import { mountFiles } from './files.js'
globalThis.__luminaGetKeys = () => KEYS
mountFiles(app)
app.use(express.json({ limit: '10kb' }))
// ── security headers ──
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('X-XSS-Protection', '1; mode=block')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  next()
})
// ── global per-IP burst limiter (all routes) — 120 req/min per IP, endpoints get their own 60/min via key anyway ──
const ipBurst = new Map()
setInterval(() => { const now = Date.now(); for (const [k, v] of ipBurst) if (now - v.ts > 120e3) ipBurst.delete(k) }, 60e3).unref()
app.use((req, res, next) => {
  const ip = String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'x'
  const now = Date.now()
  let e = ipBurst.get(ip)
  if (!e) { e = { ts: now, n: 0 }; ipBurst.set(ip, e) }
  if (now - e.ts > 60e3) { e.ts = now; e.n = 0 }
  e.n++
  if (e.n > 150) return res.status(429).json({ ok: false, error: 'Rate limited — slow down (150 req/min per IP)' })
  next()
})
app.use(express.urlencoded({ extended: false }))
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120', Accept: 'application/json' }

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'no-referrer')
  next()
})

// ---------- keys (persisted) ----------
let KEYS = {}
try { KEYS = JSON.parse(fs.readFileSync(KEY_FILE, 'utf8')) } catch {}
const saveKeys = () => { try { fs.mkdirSync(path.dirname(KEY_FILE), { recursive: true }); fs.writeFileSync(KEY_FILE, JSON.stringify(KEYS, null, 2)) } catch (e) { console.error('[LUMINA] saveKeys failed:', e.message) } }
if (!Object.keys(KEYS).length) {
  KEYS['lumina_master_9f3Kv2Xq8wR7nT5e'] = { name: 'owner', plan: 'owner', calls: 0, created: Date.now() }
  KEYS['lumina_demo_2026'] = { name: 'demo', plan: 'demo', calls: 0, created: Date.now() }
  saveKeys()
}

function httpGet(url, timeout = 25000, headers = {}, depth = 0) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { timeout, family: 4, headers: { ...UA, ...headers } }, res => {
      if (res.statusCode >= 301 && res.statusCode <= 308 && res.headers.location && depth < 4) {
        res.resume()
        const next = new URL(res.headers.location, url).toString()
        return resolve(httpGet(next, timeout, headers, depth + 1))
      }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error('HTTP ' + res.statusCode)) }
      let d = ''
      res.on('data', c => d += c)
      res.on('end', () => resolve(d))
    })
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout')) })
    req.on('error', reject)
  })
}
const J = (url, t) => httpGet(url, t).then(d => JSON.parse(d))
async function fetchBuf(url, timeout = 90000) {
  const r = await fetch(url, { headers: { 'User-Agent': UA['User-Agent'] }, signal: AbortSignal.timeout(timeout) })
  if (!r.ok) throw new Error('HTTP ' + r.status)
  return Buffer.from(await r.arrayBuffer())
}
function abs(u) { if (!u) return null; return /^https?:\/\//.test(u) ? u : 'https:' + u }
function safeUrl(input) {
  try {
    const u = new URL(input)
    if (!/^https?:$/.test(u.protocol)) return null
    if (/^(localhost|127\.|10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|169\.254\.|0\.|\[::)/.test(u.hostname)) return null
    return u.toString()
  } catch { return null }
}

// ---------- auth + rate limit ----------
const DAILY_FREE = 200
const PLAN_LIMITS = { free: 200, basic: 1000, pro: 5000, ultra: 20000, demo: 200, master: Infinity, owner: Infinity }
function auth(req, res, next) {
  const h = req.headers.authorization || ''
  const key = h.startsWith('Bearer ') ? h.slice(7) : (req.headers['x-api-key'] || req.query.key || '')
  if (!key) return res.status(401).json({ ok: false, error: 'Missing API key — get a FREE key at ' + BASE + '/keys' })
  const e = KEYS[key]
  if (!e) return res.status(403).json({ ok: false, error: 'Invalid API key — get a free one at ' + BASE + '/keys' })
  if (e.disabled) return res.status(403).json({ ok: false, error: 'This key has been disabled for abuse. Contact the owner.' })
  // daily quota (free plan: 200/day)
  const today = new Date().toISOString().slice(0, 10)
  if (e.day !== today) { e.day = today; e.dayCalls = 0 }
  const limit = PLAN_LIMITS[e.plan] ?? DAILY_FREE
  if (limit !== Infinity) {
    if (e.dayCalls >= limit) { flagAbuse(req.key, '429'); return res.status(429).json({ ok: false, error: 'Daily limit reached (' + limit + ' requests/day on the ' + e.plan + ' plan). Resets at midnight UTC — or upgrade.' }) }
    e.dayCalls = (e.dayCalls || 0) + 1
    res.setHeader('X-Daily-Limit', limit)
    res.setHeader('X-Daily-Remaining', Math.max(0, limit - e.dayCalls))
  }
  req.key = key; req.keyName = e.name; req.plan = e.plan
  e.calls++; if (e.calls % 5 === 0) saveKeys()
  next()
}
const buckets = new Map()
function rateLimit(limit, windowMs) {
  return (req, res, next) => {
    const id = req.key + '|' + req.ip
    const now = Date.now()
    let b = buckets.get(id)
    if (!b || now - b.start > windowMs) { b = { count: 0, start: now }; buckets.set(id, b) }
    b.count++
    if (b.count > limit) { flagAbuse(req.key, '429'); res.setHeader('Retry-After', Math.ceil((windowMs - (now - b.start)) / 1000)); return res.status(429).json({ ok: false, error: 'Rate limit exceeded (' + limit + '/min). Slow down.' }) }
    res.setHeader('X-RateLimit-Limit', limit)
    res.setHeader('X-RateLimit-Remaining', Math.max(0, limit - b.count))
    next()
  }
}

// ---------- upstream helpers ----------
async function luminaAI(prompt) {
  // engine 0: OUR OWN qwen (ollama on hermes-wb via Tailscale Funnel) — private, no rate limits
  try {
    const r = await fetch('https://hermes-wb.tailf2e9ef.ts.net/api/llm?q=' + encodeURIComponent(String(prompt).slice(0, 4000)), {
      headers: { 'x-api-key': process.env.MASTER_KEY || '' },
      signal: AbortSignal.timeout(120000),
    })
    if (r.ok) {
      const d = await r.json()
      const t = String(d.reply || '').trim()
      if (t && !/^\s*<!DOCTYPE|^<html/i.test(t)) return t
      throw new Error('qwen empty reply')
    }
    throw new Error('qwen engine HTTP ' + r.status)
  } catch (e) {
    console.error('[ai] qwen engine failed, falling back to pollinations:', e.message)
  }
  // engine 1: pollinations (openai-compat, keyless) via plain fetch — Railway image has no curl
  const txt = await fetch('https://text.pollinations.ai/' + encodeURIComponent(prompt), {
    headers: { 'User-Agent': UA['User-Agent'] },
    signal: AbortSignal.timeout(90000),
  }).then(async (r) => {
    if (!r.ok) throw new Error('pollinations HTTP ' + r.status)
    const t = (await r.text()).trim()
    if (!t) throw new Error('pollinations empty')
    if (/rate.?limit|budget|Service Suspended|^\s*\d{3} (Not Found|Forbidden|Bad Gateway|Internal Server Error)|^\s*<!DOCTYPE|^\s*<html/i.test(t.slice(0, 200))) throw new Error('AI upstream unavailable — try again shortly')
    return t
  })
  return txt
}
async function luminaImage(prompt) {
  const purl = (seed) => 'https://image.pollinations.ai/prompt/' + encodeURIComponent(prompt) + '?width=1024&height=1024&nologo=true&seed=' + seed
  // engine 1: pollinations — probe up to 2x; return URL even if probe is flaky (URL renders on fetch)
  for (let i = 0; i < 2; i++) {
    try {
      const code = await new Promise((resolve, reject) => {
        execFile('curl', ['-s', '-o', '/dev/null', '-w', '%{http_code} %{content_type}', '--max-time', '110', '-A', UA['User-Agent'], purl(Date.now() % 1e6)], { maxBuffer: 1e6 }, (err, out) => err ? reject(err) : resolve(String(out).trim()))
      })
      const [c, ct] = code.split(' ')
      if (c === '200' && /image/.test(ct || '')) return purl(Date.now() % 1e6)
    } catch {}
  }
  return purl(Date.now() % 1e6) // fallthrough: still return pollinations URL
  // engine 2: omegatech flux (in case it recovers) — unreachable while pollinations is up
  const j = await J('https://api.omegatech.app/api/ai/flux?prompt=' + encodeURIComponent(prompt), 90000)
  const u = j?.url || j?.data?.url || j?.result || (typeof j === 'string' ? j : '')
  if (!u) throw new Error('image generation failed')
  return u
}
async function ytSearch(query) {
  const html = await httpGet('https://www.youtube.com/results?search_query=' + encodeURIComponent(query), 20000)
  const id = html.match(/"videoId":"([\w-]{11})"/)?.[1]
  if (!id) throw new Error('no results')
  const title = html.match(/"title":\{"runs":\[\{"text":"([^"]{3,120})/)?.[1] || 'Unknown'
  return { id, title, url: 'https://youtu.be/' + id }
}
// validate a downloaded buffer is real media, not an HTML error page
function looksLikeMedia(buf) {
  if (!buf || buf.length < 10000) return false
  const h = buf.subarray(0, 16)
  if (h[0] === 0x49 && h[1] === 0x44 && h[2] === 0x33) return true            // ID3 (mp3)
  if (h[0] === 0xff && (h[1] & 0xe0) === 0xe0) return true                     // raw MPEG audio
  if (h.subarray(4, 8).toString() === 'ftyp') return true                      // mp4/m4a/mov
  if (h[0] === 0x4f && h[1] === 0x67 && h[2] === 0x67 && h[3] === 0x53) return true // OggS
  if (h[0] === 0x1a && h[1] === 0x45 && h[2] === 0xdf && h[3] === 0xa3) return true // Matroska/WebM
  if (h[0] === 0x46 && h[1] === 0x4c && h[2] === 0x41 && h[3] === 0x43) return true // FLAC
  if (h[0] === 0x52 && h[1] === 0x49 && h[2] === 0x46 && h[3] === 0x46) return true // RIFF (wav)
  return false
}

async function ytdl(ytUrl, mode) {
  // primary: sandbox yt-dlp engine (yt-dlp + cookies + Cloudflare WARP egress) via Tailscale Funnel
  try {
    const eng = 'https://hermes-wb.tailf2e9ef.ts.net/api/ytdl?url=' + encodeURIComponent(ytUrl) + '&mode=' + (mode === 'video' ? 'video' : 'audio')
    const r = await fetch(eng, { headers: { 'x-api-key': process.env.MASTER_KEY || '' }, signal: AbortSignal.timeout(280000) })
    if (r.ok) {
      const buf = Buffer.from(await r.arrayBuffer())
      if (buf.length > 10000 && looksLikeMedia(buf)) return { buffer: buf, title: 'media' }
    }
  } catch {}
  // secondary: SaveTube API (works for Vevo/main-catalog; ~60s for full audio)
  try {
    const st = await savetubeFetch(ytUrl, mode)
    if (st) return { buffer: st.buffer, title: st.title || 'media' }
  } catch {}
  // fallback 1: local yt-dlp binary — resolve direct URL bound to THIS VPS IP, then fetch it
  try {
    const url = await ytdlpDirect(ytUrl, mode)
    const r = await fetch(url, { headers: { 'User-Agent': UA['User-Agent'] }, signal: AbortSignal.timeout(240000) })
    if (r.ok) {
      const buf = Buffer.from(await r.arrayBuffer())
      if (looksLikeMedia(buf)) return { buffer: buf, title: 'media' }
    }
  } catch {}
  // fallback 2: Omegatech resolver → stream direct URL
  try {
    const j = await J('https://api.omegatech.app/api/download/youtube?action=download&url=' + encodeURIComponent(ytUrl), 60000)
    const d = j?.data || {}
    // shape v2 (2026-12): top-level downloadUrl + allMedias[] (qualities, no urls)
    // shape v1 (older): d.audio.mp3/m4a + d.videoFormats
    const mp3 = (typeof d.audio?.mp3 === 'object' ? d.audio.mp3 : null) || null
    const m4a = (typeof d.audio?.m4a === 'object' ? d.audio.m4a : null) || null
    const v2url = (typeof d.downloadUrl === 'string' && d.downloadUrl) || null
    const du = v2url
      || (mode === 'audio'
      ? (mp3?.downloadUrl || m4a?.downloadUrl || d.audio?.downloadUrl || d.video?.downloadUrl || null)
      : ([...(d.videoFormats || [])].sort((a, b) => a.height - b.height).find(v => v.height >= 360 && v.height <= 720)?.downloadUrl || d.video?.downloadUrl || mp3?.downloadUrl || null))
    if (du) {
      const r = await fetch(du, { headers: { 'User-Agent': UA['User-Agent'] }, signal: AbortSignal.timeout(240000) })
      if (r.ok) {
        const buf = Buffer.from(await r.arrayBuffer())
        if (looksLikeMedia(buf)) return { buffer: buf, title: d.title || 'media' }
      }
    }
  } catch {}
  throw new Error('All download providers failed (SaveTube, yt-dlp, Omegatech)')
}
// SaveTube API: info (AES-128-CBC encrypted) -> /download -> CDN mp3/mp4
const ST_CDN = ['cdn401.savetube.vip','cdn405.savetube.vip','cdn406.savetube.vip','cdn403.savetube.vip']
function stDecrypt(enc) {
  const key = Buffer.from('C5D58EF67A7584E4A29F6C35BBC4EB12', 'hex')
  const b = Buffer.from(String(enc).replace(/\s/g, ''), 'base64')
  const d = crypto.createDecipheriv('aes-128-cbc', key, b.subarray(0, 16))
  return JSON.parse(Buffer.concat([d.update(b.subarray(16)), d.final()]).toString())
}
async function savetubeFetch(ytUrl, mode) {
  const H = { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0', origin: 'https://ytsave.savetube.me', referer: 'https://ytsave.savetube.me/' }
  const isVideo = mode === 'video'
  const qualities = isVideo ? ['360', '240', '144'] : ['128']
  for (const cdn of ST_CDN) {
    try {
      const ir = await fetch('https://' + cdn + '/v2/info', { method: 'POST', headers: H, body: JSON.stringify({ url: ytUrl }), signal: AbortSignal.timeout(25000) })
      if (!ir.ok) continue
      const info = await ir.json()
      if (!info?.data) continue
      const j = stDecrypt(info.data)
      let du = null
      for (const q of qualities) {
        try {
          const dl = await fetch('https://' + cdn + '/download', { method: 'POST', headers: H, body: JSON.stringify({ id: j.id, key: j.key, downloadType: isVideo ? 'video' : 'audio', quality: q }), signal: AbortSignal.timeout(25000) })
          du = (await dl.json())?.data?.downloadUrl || null
        } catch {}
        if (du) break
        await new Promise(r => setTimeout(r, 4000))
      }
      if (!du) continue
      const r = await fetch(du, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(300000) })
      if (r.ok) {
        const buf = Buffer.from(await r.arrayBuffer())
        if (looksLikeMedia(buf)) return { buffer: buf, title: j.title }
      }
    } catch {}
  }
  return null
}
// resolve a direct media URL via local yt-dlp (audio→bestaudio, video→mp4)
function ytdlpDirect(pageUrl, mode) {
  const fmt = mode === 'video' ? ['-f', 'best[ext=mp4]/best'] : ['-f', 'bestaudio']
  return new Promise((resolve, reject) => {
    execFile('/home/agentuser/.local/bin/yt-dlp',
      ['--proxy', 'socks5://127.0.0.1:40000', '--cookies', '/home/agentuser/.config/yt-dlp/youtube.cookies.txt', '-g', '--no-playlist', '--no-warnings', ...fmt, String(pageUrl)],
      { timeout: 90000, maxBuffer: 1e6, env: { ...process.env, PYTHONPATH: '/home/agentuser/.local/lib/python3.12/site-packages', HOME: '/home/agentuser' } },
      (err, stdout) => {
        if (err) return reject(new Error('yt-dlp: ' + String(err.message || err).slice(0, 120)))
        const lines = String(stdout).trim().split('\n').filter(Boolean)
        if (!lines.length) return reject(new Error('yt-dlp: no url'))
        resolve(lines[lines.length - 1])
      })
  })
}
// ── yt-dlp universal fallback (local binary; covers Snapchat, IG, and anything else) ──
function ytdlpResolve(pageUrl) {
  return new Promise((resolve, reject) => {
    // yt-dlp + its python deps live in agentuser's user site-packages
    execFile('/home/agentuser/.local/bin/yt-dlp',
      ['-g', '--no-playlist', '--no-warnings', String(pageUrl)],
      { timeout: 90000, maxBuffer: 1e6, env: { ...process.env, PYTHONPATH: '/home/agentuser/.local/lib/python3.12/site-packages', HOME: '/home/agentuser' } },
      (err, stdout) => {
        if (err) return reject(new Error('yt-dlp: ' + String(err.message || err).slice(0, 120)))
        const lines = String(stdout).trim().split('\n').filter(Boolean)
        const u = lines[lines.length - 1]
        if (!u || !/^https?:\/\//.test(u)) return reject(new Error('yt-dlp: no url'))
        resolve(u)
      })
  })
}
function ytdlpBuffer(pageUrl) {
  return new Promise((resolve, reject) => {
    const out = '/tmp/aio-' + Date.now() + '.mp4'
    execFile('/home/agentuser/.local/bin/yt-dlp',
      ['-f', 'b', '--no-playlist', '--no-warnings', '--merge-output-format', 'mp4', '-o', out, String(pageUrl)],
      { timeout: 240000, maxBuffer: 1e6, env: { ...process.env, PYTHONPATH: '/home/agentuser/.local/lib/python3.12/site-packages', HOME: '/home/agentuser' } },
      (err) => {
        if (err) return reject(new Error('yt-dlp download: ' + String(err.message || err).slice(0, 120)))
        try {
          const buf = fs.readFileSync(out)
          try { fs.unlinkSync(out) } catch {}
          if (!buf.length) return reject(new Error('yt-dlp: empty file'))
          resolve(buf)
        } catch (e) { reject(new Error('yt-dlp: file missing')) }
      })
  })
}

async function resolveMedia(url) {
  // expand share links only (don't follow tiktok full links — they redirect to /about geo pages)
  if (!/snapchat\.com|snap\.chat/.test(url) && (/vt\.tiktok\.com|vm\.tiktok\.com|t\.co|youtu\.be\/[A-Za-z0-9_-]+$/.test(url) || /\/share\//.test(url))) {
    try { const r = await fetch(url, { headers: { 'User-Agent': UA['User-Agent'] }, signal: AbortSignal.timeout(15000) }); if (r.url && !/\/(about|foryou|privacy|terms)/.test(r.url)) url = r.url } catch {}
  }
  const isYT = /youtu\.be|youtube\.com/.test(url)
  const isSnap = /snapchat\.com|snap\.chat/.test(url)
  const isIG = /instagram\.com|instagr\.am/.test(url)
  const isX = /twitter\.com|x\.com/.test(url)
  const isFB = /facebook\.com|fb\.watch/.test(url)
  if (isYT) {
    const j = await J('https://api.omegatech.app/api/download/youtube?action=download&url=' + encodeURIComponent(url), 60000)
    const u = j?.data?.url || j?.data?.data?.url
    if (!u) throw new Error('no media found')
    return { url: u, title: j.data.title || 'video', type: j.data.type || 'mp4' }
  }
  if (isFB) {
    const j = await J('https://api.omegatech.app/api/download/Facebook?action=resolve&url=' + encodeURIComponent(url), 45000)
    if (j?.data?.directUrl) return { url: j.data.directUrl, title: 'Facebook video', type: 'mp4' }
  }
  if (isSnap) {
    const u = await ytdlpResolve(url)
    return { url: u, title: 'Snapchat video', type: 'mp4' }
  }
  if (isIG) {
    try {
      const u = await ytdlpResolve(url)
      return { url: u, title: 'Instagram video', type: 'mp4' }
    } catch (e) {
      // fall through to tikwm/generic below
    }
  }
  if (isX) {
    try {
    const j = await J('https://api.omegatech.app/api/download/X?action=download&url=' + encodeURIComponent(url), 45000)
    const m = j?.data?.media?.[0]
    const best = m?.best_url || m?.variants?.filter(v => v?.content_type === 'video/mp4').sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0]?.url
    if (best) return { url: best, title: (j.data.text || 'X video').slice(0, 80), type: 'mp4' }
    throw new Error('omegatech X: no media')
    } catch (xe) {
      const u = await ytdlpResolve(url)
      return { url: u, title: 'X video', type: 'mp4' }
    }
  }
  const j = await J('https://www.tikwm.com/api/?url=' + encodeURIComponent(url), 45000)
  if (j.code !== 0 || !j.data) throw new Error('unsupported or private link')
  const d = j.data
  return { url: d.play?.startsWith('//') ? 'https:' + d.play : d.play, audio: d.music, title: (d.title || 'video').slice(0, 90), type: 'mp4' }
}
async function readWeb(url) {
  try {
    const r = await fetch('https://r.jina.ai/' + url, { signal: AbortSignal.timeout(40000) })
    if (r.ok) { const t = await r.text(); if (t.trim().length > 100) return t }
  } catch {}
  const r2 = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) })
  if (!r2.ok) throw new Error('upstream ' + r2.status)
  return (await r2.text()).replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim()
}
const pick = a => a[Math.floor(Math.random() * a.length)]

// =================================================================
// 50 ENDPOINTS
// =================================================================
const v1 = express.Router()
v1.use(auth)
v1.use(rateLimit(60, 60_000))
const ok = (res, obj) => res.json({ ok: true, ...obj, powered_by: 'LUMINA API' })
const T = (req, name) => (req.query[name] || '').toString().trim().slice(0, 500)

// ── AI (5) ──
v1.get('/ai/chat', async (req, res) => { try { const q = T(req, 'q') || 'hello'; return ok(res, { endpoint: 'ai/chat', query: q, response: await luminaAI(q) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/ai/gpt', async (req, res) => { try { return ok(res, { endpoint: 'ai/gpt', response: await luminaAI(T(req, 'q')) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/ai/summarize', async (req, res) => { try { const t = T(req, 'text'); if (t.length < 50) return res.status(400).json({ ok: false, error: 'text too short (min 50 chars)' }); return ok(res, { endpoint: 'ai/summarize', summary: await luminaAI('Summarize in 2-3 sentences:\n' + t.slice(0, 3000)) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/ai/translate', async (req, res) => {
  const q = T(req, 'q'), to = (T(req, 'to') || 'en').slice(0, 5), from = (T(req, 'from') || 'auto').slice(0, 5)
  if (!q) return res.status(400).json({ ok: false, error: 'Missing ?q=' })
  try {
    let lastErr
    for (const base of ['https://translate.googleapis.com/translate_a/single', 'https://clients5.google.com/translate_a/t']) {
      try {
        const u = base === 'https://clients5.google.com/translate_a/t'
          ? base + '?client=dict-chrome-ex&sl=' + from + '&tl=' + to + '&q=' + encodeURIComponent(q)
          : base + '?client=gtx&sl=' + from + '&tl=' + to + '&dt=t&q=' + encodeURIComponent(q)
        const j = JSON.parse(await httpGet(u))
        const t = Array.isArray(j[0]) ? (typeof j[0][0] === 'string' && typeof j[0][1] === 'string' && /^[a-z]{2}(-[a-z]{2})?$/i.test(j[0][1]) ? j[0][0] : j[0].map(x => x[0]).join('')) : (typeof j[0] === 'string' ? j[0] : '')
        if (t) return ok(res, { endpoint: 'ai/translate', from, to, translation: t })
      } catch (e) { lastErr = e }
    }
    throw lastErr || new Error('translate failed')
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) }
})
v1.get('/ai/image', async (req, res) => { try { const p = T(req, 'prompt'); if (!p) return res.status(400).json({ ok: false, error: 'Missing ?prompt=' }); return ok(res, { endpoint: 'ai/image', prompt: p, image_url: await luminaImage(p) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })

// ── Media & Downloads (7) ──
v1.get('/play', async (req, res) => { try { const q = T(req, 'q'); if (!q) return res.status(400).json({ ok: false, error: 'Missing ?q= (song name)' }); const s = await ytSearch(q + ' audio'); const d = await ytdl(s.url, 'audio'); res.setHeader('Content-Type', 'audio/mpeg'); res.setHeader('X-Title', encodeURIComponent(s.title)); return res.send(d.buffer) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/play/info', async (req, res) => { try { const s = await ytSearch(T(req, 'q')); let j = null; try { j = await J('https://api.omegatech.app/api/download/youtube?action=download&url=' + encodeURIComponent(s.url), 45000) } catch {} if (j && j?.data?.url) return ok(res, { endpoint: 'play/info', ...s, sizeMB: j?.data?.sizeMB, type: j?.data?.type, direct_url: j.data.url }); let meta = {}; try { meta = JSON.parse(await httpGet('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(s.url), 15000)) } catch {} return ok(res, { endpoint: 'play/info', id: s.id, title: meta.title || s.title, author: meta.author_name || null, thumbnail: meta.thumbnail_url || ('https://i.ytimg.com/vi/' + s.id + '/hqdefault.jpg'), url: s.url, direct_url: null, note: 'download resolver temporarily unavailable — metadata only' }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/ytmp3', async (req, res) => { try { const u = safeUrl(T(req, 'url')); if (!u || !/youtu\.be|youtube\.com/.test(u)) return res.status(400).json({ ok: false, error: 'Missing/bad ?url= (YouTube link required)' }); const d = await ytdl(u, 'audio'); res.setHeader('Content-Type', 'audio/mpeg'); res.setHeader('X-Title', encodeURIComponent(d.title)); return res.send(d.buffer) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/ytmp4', async (req, res) => { try { const u = safeUrl(T(req, 'url')); if (!u || !/youtu\.be|youtube\.com/.test(u)) return res.status(400).json({ ok: false, error: 'Missing/bad ?url= (YouTube link required)' }); const d = await ytdl(u, 'video'); res.setHeader('Content-Type', 'video/mp4'); res.setHeader('X-Title', encodeURIComponent(d.title)); return res.send(d.buffer) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/aio', async (req, res) => { try { const u = safeUrl(T(req, 'url')); if (!u) return res.status(400).json({ ok: false, error: 'Missing/bad ?url=' }); const m = await resolveMedia(u); return ok(res, { endpoint: 'aio', url: u, title: m.title, type: m.type, download_url: m.url, audio_url: m.audio || null }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/aio/file', async (req, res) => { try { const u = safeUrl(T(req, 'url')); if (!u) return res.status(400).json({ ok: false, error: 'Missing/bad ?url=' }); const m = await resolveMedia(u); let buf; try { if (/\.m3u8/i.test(m.url)) throw new Error('hls'); buf = await fetchBuf(m.url); if (buf.length < 30000) throw new Error('tiny'); } catch (he) { buf = await ytdlpBuffer(u); } res.setHeader('Content-Type', 'video/mp4'); res.setHeader('X-Title', encodeURIComponent(m.title)); return res.send(buf) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })

// ── Channel react (combined fan-out to NEXUS + ZUKO sessions) ──────────
async function channelReactFanout(jid, emoji, link) {
  let targets = [], cfgError = null
  try {
    const cfg = JSON.parse(fs.readFileSync('/var/lib/pterodactyl/volumes/nexusapi/channel-react.json', 'utf8'))
    targets = (cfg.targets || []).map((t) => ({ name: t.name, url: t.url, key: t.key, hdr: t.header || 'x-api-key' }))
  } catch (e) { cfgError = e.message }
  if (!targets.length) {
    if (process.env.NEXUS_REACT_URL && process.env.NEXUS_REACT_KEY) targets.push({ name: 'nexus', url: process.env.NEXUS_REACT_URL, key: process.env.NEXUS_REACT_KEY, hdr: 'x-nexus-key' })
    if (process.env.ZUKO_REACT_URL && process.env.ZUKO_REACT_KEY) targets.push({ name: 'zuko', url: process.env.ZUKO_REACT_URL, key: process.env.ZUKO_REACT_KEY, hdr: 'x-zuko-key' })
  }
  const results = await Promise.all(targets.map(async (t) => {
    try {
      const r = await fetch(t.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', [t.hdr]: t.key },
        body: JSON.stringify({ jid, emoji, link: link || jid }),
        signal: AbortSignal.timeout(110000),
      })
      const body = await r.json().catch(() => ({}))
      return { bot: t.name, http: r.status, reacted: body.reacted || 0, total: body.total || 0, ok: body.ok || r.ok }
    } catch (e) {
      return { bot: t.name, ok: false, error: String(e.message || e).slice(0, 80) }
    }
  }))
  return { results, targets: targets.map((t) => t.name), cfgError }
}
v1.all('/channel/react', async (req, res) => {
  try {
    const raw = String(req.query.link || req.query.jid || '').trim()
    const jid = raw.endsWith('@newsletter') ? raw.split('/')[0] : (/^\d{15,}$/.test(raw) ? raw + '@newsletter' : '')
    if (!jid && !/whatsapp\.com\/channel\//.test(raw)) return res.status(400).json({ ok: false, error: 'Missing ?link= (channel or post link) or ?jid=' })
    const emoji = String(req.query.emoji || '').trim()
    const { results, targets: names, cfgError } = await channelReactFanout(jid, emoji, raw)
    const reacted = results.reduce((a, r) => a + (r.reacted || 0), 0)
    return ok(res, { endpoint: 'channel/react', jid, emoji: emoji || 'random', reacted, bots: results, targets: names, cfgError })
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) }
})
v1.get('/yt/search', async (req, res) => { try { const q = T(req, 'q'); if (!q) return res.status(400).json({ ok: false, error: 'Missing ?q=' }); const body = JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: '2.20240101.00.00', hl: 'en', gl: 'US' } }, query: q }); const raw = await new Promise((resolve, reject) => { execFile('curl', ['-s', '-m', '20', '-A', UA['User-Agent'], '-H', 'Content-Type: application/json', '-d', body, 'https://www.youtube.com/youtubei/v1/search?key=AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8'], { maxBuffer: 5e6 }, (err, out) => err ? reject(err) : resolve(out)) }); let j; try { j = JSON.parse(raw) } catch { throw new Error('yt search bad json') } const found = []; const walk = (o) => { if (!o || typeof o !== 'object' || found.length >= 8) return; if (o.videoRenderer && o.videoRenderer.videoId) found.push({ id: o.videoRenderer.videoId, title: String((o.videoRenderer.title && o.videoRenderer.title.runs && o.videoRenderer.title.runs[0] && o.videoRenderer.title.runs[0].text) || 'Unknown').slice(0, 120), url: 'https://youtu.be/' + o.videoRenderer.videoId }); for (const k in o) walk(o[k]) }; walk(j); return ok(res, { endpoint: 'yt/search', results: found }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })

// ── Web (4) ──
v1.get('/scrape', async (req, res) => { try { const u = safeUrl(T(req, 'url')); if (!u) return res.status(400).json({ ok: false, error: 'Missing/bad ?url=' }); const max = Math.min(parseInt(T(req, 'max')) || 3000, 10000); const t = await readWeb(u); const title = (t.match(/Title:\s*(.+)/i) || [])[1]?.trim() || u; return ok(res, { endpoint: 'scrape', title, url: u, content: t.slice(0, max) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/web/wiki', async (req, res) => { try { const q = T(req, 'q'); if (!q) return res.status(400).json({ ok: false, error: 'Missing ?q=' }); const r0 = await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(q), { headers: { 'User-Agent': 'LUMINA-API/2.0 (https://api.zukoxmd.my.id)' }, signal: AbortSignal.timeout(20000) }); if (!r0.ok) throw new Error('HTTP ' + r0.status); const j = await r0.json(); return ok(res, { endpoint: 'web/wiki', title: j.title, extract: j.extract, page: j.content_urls?.desktop?.page }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/web/shorten', (req, res) => { const u = safeUrl(T(req, 'url')); if (!u) return res.status(400).json({ ok: false, error: 'Missing/bad ?url=' }); const code = crypto.randomBytes(3).toString('hex'); globalThis.__luminaShort = globalThis.__luminaShort || {}; globalThis.__luminaShort[code] = u; return ok(res, { endpoint: 'web/shorten', short_url: BASE + '/s/' + code, original: u, note: 'links last until API restart' }) })
v1.get('/web/qrcode', (req, res) => { const t = T(req, 'text'); if (!t) return res.status(400).json({ ok: false, error: 'Missing ?text=' }); return ok(res, { endpoint: 'web/qrcode', image_url: 'https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=' + encodeURIComponent(t) }) })

// ── Tools (10) ──
v1.get('/tools/define', async (req, res) => { try { const w = T(req, 'word'); if (!w) return res.status(400).json({ ok: false, error: 'Missing ?word=' }); let j = null; for (let i = 0; i < 3 && !j; i++) { try { j = await J('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(w)); } catch (e) { if (String(e.message).includes('404')) throw new Error('word not found in dictionary'); await new Promise(r => setTimeout(r, 800)); } } if (!j) throw new Error('dictionary busy — retry shortly'); const e0 = j[0]; return ok(res, { endpoint: 'tools/define', word: e0.word, phonetic: e0.phonetic, meanings: e0.meanings.map(m => ({ part: m.partOfSpeech, def: m.definitions[0].definition, example: m.definitions[0].example || null })) })
  } catch (e) {
    // fallback: Datamuse definitions
    try {
      const w = T(req, 'word')
      const dm = await J('https://api.datamuse.com/words?sp=' + encodeURIComponent(w) + '&md=d&max=1', 20000)
      const defs = dm?.[0]?.defs
      if (!defs || !defs.length) throw new Error('word not found in dictionary')
      return ok(res, { endpoint: 'tools/define', word: w, meanings: defs.slice(0, 5).map(d => { const [p2, ...rest] = d.split('\t'); return { part: p2, def: rest.join(' ').trim(), example: null } }) })
    } catch (e2) { res.status(502).json({ ok: false, error: e2.message }) }
  } })
v1.get('/tools/urbandict', async (req, res) => { try { const w = T(req, 'word'); const j = await J('https://api.urbandictionary.com/v0/define?term=' + encodeURIComponent(w)); return ok(res, { endpoint: 'tools/urbandict', word: w, definitions: (j.list || []).slice(0, 3).map(x => ({ def: x.definition, example: x.example, thumbs: x.thumbs_up })) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/tools/base64', (req, res) => { const mode = T(req, 'mode') || 'encode'; const t = T(req, 'text'); if (!t) return res.status(400).json({ ok: false, error: 'Missing ?text=' }); try { return ok(res, { endpoint: 'tools/base64', result: mode === 'decode' ? Buffer.from(t, 'base64').toString('utf8') : Buffer.from(t).toString('base64') }) } catch { res.status(400).json({ ok: false, error: 'bad input' }) } })
v1.get('/tools/hash', (req, res) => { const t = T(req, 'text'); if (!t) return res.status(400).json({ ok: false, error: 'Missing ?text=' }); return ok(res, { endpoint: 'tools/hash', md5: crypto.createHash('md5').update(t).digest('hex'), sha1: crypto.createHash('sha1').update(t).digest('hex'), sha256: crypto.createHash('sha256').update(t).digest('hex') }) })
v1.get('/tools/uuid', (req, res) => ok(res, { endpoint: 'tools/uuid', uuid: crypto.randomUUID() }))
v1.get('/tools/password', (req, res) => { const len = Math.min(parseInt(T(req, 'length')) || 16, 64); const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%&*'; let p = ''; for (let i = 0; i < len; i++) p += chars[crypto.randomInt(chars.length)]; return ok(res, { endpoint: 'tools/password', password: p, length: len }) })
v1.get('/tools/ip', async (req, res) => { try { const r0 = await fetch('http://ip-api.com/json/' + T(req, 'ip'), { signal: AbortSignal.timeout(15000) }); const j = await r0.json(); return ok(res, { endpoint: 'tools/ip', query: j.query, country: j.country, city: j.city, isp: j.isp, timezone: j.timezone }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/tools/geo', async (req, res) => { try { const q = T(req, 'q'); if (!q) return res.status(400).json({ ok: false, error: 'Missing ?q=' }); const j = await J('https://nominatim.openstreetmap.org/search?q=' + encodeURIComponent(q) + '&format=json&limit=1', 20000); if (!j.length) throw new Error('place not found'); return ok(res, { endpoint: 'tools/geo', name: j[0].display_name, lat: j[0].lat, lon: j[0].lon }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/tools/time', (req, res) => { const tz = T(req, 'tz') || 'Africa/Lagos'; try { return ok(res, { endpoint: 'tools/time', timezone: tz, time: new Date().toLocaleString('en-GB', { timeZone: tz, hour12: false }) }) } catch { res.status(400).json({ ok: false, error: 'bad timezone' }) } })
v1.get('/tools/count', (req, res) => { const t = T(req, 'text'); return ok(res, { endpoint: 'tools/count', characters: t.length, words: t.split(/\s+/).filter(Boolean).length, lines: t.split('\n').length }) })

// ── Info & Data (9) ──
v1.get('/info/weather', async (req, res) => { try { const city = T(req, 'city'); if (!city) return res.status(400).json({ ok: false, error: 'Missing ?city=' }); const g = await J('https://nominatim.openstreetmap.org/search?q=' + encodeURIComponent(city) + '&format=json&limit=1', 20000); if (!g.length) throw new Error('city not found'); const w = await J(`https://api.open-meteo.com/v1/forecast?latitude=${g[0].lat}&longitude=${g[0].lon}&current_weather=true`); const codes = { 0: 'Clear ☀️', 1: 'Mainly clear 🌤️', 2: 'Partly cloudy ⛅', 3: 'Overcast ☁️', 45: 'Fog 🌫️', 51: 'Drizzle 🌦️', 61: 'Rain 🌧️', 71: 'Snow 🌨️', 95: 'Thunderstorm ⛈️' }; return ok(res, { endpoint: 'info/weather', city: g[0].display_name, temp_c: w.current_weather.temperature, wind_kmh: w.current_weather.windspeed, condition: codes[w.current_weather.weathercode] || 'Unknown' }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/info/fx', async (req, res) => { try { const from = (T(req, 'from') || 'USD').toUpperCase().slice(0, 3); const j = await J('https://open.er-api.com/v6/latest/' + from); const to = (T(req, 'to') || 'NGN').toUpperCase().slice(0, 3); const amt = Math.min(parseFloat(T(req, 'amount')) || 1, 1e9); const r = j.rates?.[to]; if (!r) throw new Error('unknown currency code'); return ok(res, { endpoint: 'info/fx', from: j.base_code, to, rate: r, amount: amt, converted: +(amt * r).toFixed(2), updated: j.time_last_update_utc }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/info/crypto', async (req, res) => { try { const ids = (T(req, 'ids') || 'bitcoin,ethereum').toLowerCase().slice(0, 100); const j = await J('https://api.coingecko.com/api/v3/simple/price?ids=' + encodeURIComponent(ids) + '&vs_currencies=usd'); return ok(res, { endpoint: 'info/crypto', prices_usd: j }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/info/github', async (req, res) => { try { const u = T(req, 'user'); if (!u) return res.status(400).json({ ok: false, error: 'Missing ?user=' }); const j = await J('https://api.github.com/users/' + encodeURIComponent(u)); return ok(res, { endpoint: 'info/github', login: j.login, name: j.name, bio: j.bio, repos: j.public_repos, followers: j.followers, profile: j.html_url, avatar: j.avatar_url }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/info/github/repos', async (req, res) => { try { const j = await J('https://api.github.com/users/' + encodeURIComponent(T(req, 'user')) + '/repos?per_page=5&sort=updated'); return ok(res, { endpoint: 'info/github/repos', repos: j.map(r => ({ name: r.name, stars: r.stargazers_count, url: r.html_url, desc: r.description })) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/info/ip', async (req, res) => { try { return ok(res, { endpoint: 'info/ip', your_ip: JSON.parse(await httpGet('https://api.ipify.org?format=json')).ip }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/info/number', (req, res) => { const n = parseInt(T(req, 'n')) || crypto.randomInt(1, 1000); const facts = [`${n} ${n % 2 === 0 ? 'is an even number' : 'is an odd number'}.`, `${n} squared is ${n * n}, and its square root is about ${Math.sqrt(n).toFixed(3)}.`, `In binary, ${n} is ${n.toString(2)}. In hex, ${n.toString(16).toUpperCase()}.`, `${n} is ${(() => { if (n < 2) return 'not prime'; for (let i = 2; i * i <= n; i++) if (n % i === 0) return 'not prime'; return 'a PRIME number' })()}.`, `The sum of digits of ${n} is ${String(n).split('').reduce((a, b) => a + +b, 0)}.`]; return ok(res, { endpoint: 'info/number', number: n, fact: pick(facts) }) })
v1.get('/info/agify', async (req, res) => { try { const n = T(req, 'name'); const j = await J('https://api.agify.io?name=' + encodeURIComponent(n)); return ok(res, { endpoint: 'info/agify', name: j.name, predicted_age: j.age, samples: j.count }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/info/nationalize', async (req, res) => { try { const n = T(req, 'name'); const j = await J('https://api.nationalize.io?name=' + encodeURIComponent(n)); return ok(res, { endpoint: 'info/nationalize', name: j.name, countries: (j.country || []).slice(0, 3).map(c => ({ code: c.country_id, probability: c.probability })) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })

// ── Fun & Media (12) ──
v1.get('/fun/quote', async (req, res) => { try { const j = await J('https://zenquotes.io/api/random', 15000); return ok(res, { endpoint: 'fun/quote', quote: j[0].q, author: j[0].a }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/fun/joke', async (req, res) => { try { const j = await J('https://official-joke-api.appspot.com/random_joke'); return ok(res, { endpoint: 'fun/joke', setup: j.setup, punchline: j.punchline }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/fun/joke2', async (req, res) => { try { const j = await J('https://v2.jokeapi.dev/joke/Any?blacklistFlags=nsfw,religious,racist,explicit'); return ok(res, { endpoint: 'fun/joke2', joke: j.joke || (j.setup + ' — ' + j.delivery) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/fun/advice', async (req, res) => { try { const j = await J('https://api.adviceslip.com/advice', 15000); return ok(res, { endpoint: 'fun/advice', advice: j.slip.advice }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/fun/meme', async (req, res) => { try { const j = await J('https://meme-api.com/gimme'); return ok(res, { endpoint: 'fun/meme', title: j.title, image_url: j.url, subreddit: j.subreddit }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/fun/dog', async (req, res) => { try { const j = await J('https://dog.ceo/api/breeds/image/random'); return ok(res, { endpoint: 'fun/dog', image_url: j.message }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/fun/cat', async (req, res) => { try { const j = await J('https://cataas.com/cat?json=true'); return ok(res, { endpoint: 'fun/cat', image_url: 'https://cataas.com/cat/' + j._id }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/fun/riddle', async (req, res) => { try { const j = await J('https://riddles-api.vercel.app/random', 15000); return ok(res, { endpoint: 'fun/riddle', riddle: j.riddle, answer: j.answer }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/fun/truth', (req, res) => ok(res, { endpoint: 'fun/truth', truth: pick(['What is your biggest fear?', 'What is a secret nobody knows about you?', 'Who was your first crush?', 'What is the most embarrassing thing you did this year?', 'What app do you waste the most time on?', 'What is one lie you told your parents?']) }))
v1.get('/fun/dare', (req, res) => ok(res, { endpoint: 'fun/dare', dare: pick(['Send the 5th photo in your gallery to this chat', 'Type the last message you sent to someone else', 'Say the alphabet backwards in one message', 'Change your status to "I love jollof rice" for 1 hour', 'Voice note yourself singing your favourite song chorus']) }))
v1.get('/fun/ship', (req, res) => { const a = T(req, 'a') || 'you', b = T(req, 'b') || 'them'; const p = crypto.randomInt(5, 101); const bar = '█'.repeat(Math.round(p / 10)) + '░'.repeat(10 - Math.round(p / 10)); return ok(res, { endpoint: 'fun/ship', pair: a + ' ♥ ' + b, percent: p, bar }) })
v1.get('/fun/iq', (req, res) => ok(res, { endpoint: 'fun/iq', iq: crypto.randomInt(70, 190), verdict: pick(['certified genius 🧠', 'big brain energy', 'pretty smart', 'perfectly average', 'room temperature 💀']) }))

// ── Downloads extras (3) ──
v1.get('/download/tiktok', async (req, res) => { try { const u = safeUrl(T(req, 'url')); if (!u) return res.status(400).json({ ok: false, error: 'Missing/bad ?url=' }); const j = await J('https://www.tikwm.com/api/?url=' + encodeURIComponent(u), 45000); if (j.code !== 0) throw new Error(j.msg || 'failed'); const d = j.data; return ok(res, { endpoint: 'download/tiktok', title: (d.title || '').slice(0, 90), author: d.author?.nickname, video: abs(d.play), hd_video: abs(d.hdplay), audio: abs(d.music) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/download/facebook', async (req, res) => { try { const u = safeUrl(T(req, 'url')); if (!u) return res.status(400).json({ ok: false, error: 'Missing/bad ?url=' }); const j = await J('https://api.omegatech.app/api/download/Facebook?action=resolve&url=' + encodeURIComponent(u), 45000); if (!j?.data?.directUrl) throw new Error('no media'); return ok(res, { endpoint: 'download/facebook', video: j.data.directUrl }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/download/twitter', async (req, res) => { try { const u = safeUrl(T(req, 'url')); if (!u) return res.status(400).json({ ok: false, error: 'Missing/bad ?url=' }); const j = await J('https://api.omegatech.app/api/download/X?action=download&url=' + encodeURIComponent(u), 45000); const m = j?.data?.media?.[0]; const best = m?.best_url || m?.variants?.filter(v => v?.content_type === 'video/mp4').sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0]?.url; if (!best) throw new Error('no video in tweet'); return ok(res, { endpoint: 'download/twitter', text: (j.data.text || '').slice(0, 100), video: best }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })

// ── Stats ──
v1.get('/stats', (req, res) => { const e = KEYS[req.key]; return ok(res, { endpoint: 'stats', key: req.keyName, plan: req.plan, calls: e.calls, created: new Date(e.created).toISOString(), rate_limit: '60/min', total_endpoints: 650 }) })

// short-link redirect
app.get('/s/:code', (req, res) => { const t = (globalThis.__luminaShort || {})[req.params.code]; if (!t) return res.status(404).json({ ok: false, error: 'unknown short code' }); res.redirect(t) })

// ═══ key-creation abuse guard (rate limit + honeypot + optional Turnstile) ═══
const KEYGUARD_MAX_PER_HOUR = 5
const keyGuardHits = new Map() // ip -> [timestamps]
function kgIp(req) {
  return String((req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || '')).split(',')[0].trim() || req.socket?.remoteAddress || 'x'
}
function kgTooMany(ip) {
  const now = Date.now()
  const arr = (keyGuardHits.get(ip) || []).filter(t => now - t < 3600e3)
  keyGuardHits.set(ip, arr)
  return arr.length >= KEYGUARD_MAX_PER_HOUR
}
function kgMark(ip) { const a = keyGuardHits.get(ip) || []; a.push(Date.now()); keyGuardHits.set(ip, a) }
function kgBlocked(msg, color) {
  return `<!DOCTYPE html><html><head><meta charset=utf-8><title>Limited</title></head><body style="font-family:sans-serif;background:#07080f;color:#f2f4fc;display:flex;justify-content:center;padding:70px 20px"><div style="max-width:520px;background:rgba(255,90,90,.08);border:1px solid rgba(255,110,110,.4);border-radius:16px;padding:32px"><h2 style=color:${color}>${msg}</h2><p style=color:#9aa3bd>If you need more keys, contact the owner.</p><p><a href=/keys style=color:#38bdf8>← Back</a></p></div></body></html>`
}
async function kgVerifyCaptcha(token) {
  const secret = process.env.TURNSTILE_SECRET || ''
  if (!secret) return null // not configured → skip
  if (!token) return 'CAPTCHA required — complete the verification box'
  try {
    const body = new URLSearchParams({ secret, response: token })
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body, signal: AbortSignal.timeout(10000) })
    const j = await r.json()
    return j.success ? null : 'CAPTCHA verification failed — try again'
  } catch { return 'CAPTCHA check failed — try again' }
}
function kgGuard(handler) {
  return async (req, res) => {
    const ip = kgIp(req)
    if (kgTooMany(ip)) return res.status(429).type('html').send(kgBlocked('⛔ Too many keys created from your IP', '#ff6b6b'))
    if (req.body && req.body.website) return res.status(400).type('html').send('<h3>Blocked</h3>') // honeypot
    const capErr = await kgVerifyCaptcha(req.body && req.body['cf-turnstile-response'])
    if (capErr) return res.status(403).type('html').send(kgBlocked('🤖 ' + capErr, '#ffb43c'))
    kgMark(ip)
    return handler(req, res)
  }
}


// ═══ abuse monitor (flags + auto-ban abusive free keys) ═══
const abuseFlags = new Map()
setInterval(() => { const now = Date.now(); for (const [k, v] of abuseFlags) if (now - v.last > 3600e3) abuseFlags.delete(k) }, 300e3).unref()
function flagAbuse(k, kind) {
  let e = abuseFlags.get(k)
  if (!e) { e = { errs429: 0, last: 0 }; abuseFlags.set(k, e) }
  if (kind === '429') e.errs429++
  e.last = Date.now()
}
app.get('/admin/abuse', (req, res) => {
  if (req.query.token !== process.env.MASTER_KEY) return res.status(403).json({ ok: false, error: 'forbidden' })
  const out = []
  for (const [k, v] of abuseFlags) {
    const meta = KEYS[k] || {}
    out.push({ key: k.slice(0, 22) + '…', name: meta.name, plan: meta.plan, calls: meta.calls, errs429: v.errs429, disabled: !!meta.disabled })
  }
  res.json({ ok: true, flagged: out.length, entries: out.sort((a, b) => b.errs429 - a.errs429).slice(0, 50), totalKeys: Object.keys(KEYS).length })
})
setInterval(() => {
  for (const [k, v] of abuseFlags) {
    if (v.errs429 > 500 && KEYS[k] && KEYS[k].plan === 'free' && !KEYS[k].disabled) {
      KEYS[k].disabled = true
      saveKeys()
      console.log('🚫 auto-disabled abusive key:', k.slice(0, 18))
      abuseFlags.delete(k)
    }
  }
}, 120e3).unref()

app.post('/api/v1/keys/create', kgGuard((req, res) => {
  const name = String(req.body?.name || '').replace(/[<>&"']/g, '').trim().slice(0, 40)
  if (!name) return res.status(400).json({ ok: false, error: 'Send JSON {"name": "your project"}' })
  const key = 'lumina_' + crypto.randomBytes(16).toString('hex')
  KEYS[key] = { name, plan: 'free', calls: 0, created: Date.now() }
  saveKeys()
  res.json({ ok: true, message: 'Key created — free plan, 60 req/min', name, api_key: key, docs: BASE + '/docs' })
}))

// ═══ admin dashboard ═══
import { createRequire } from 'node:module'
import { addAdmin, pushLog } from './admin.js'
addAdmin(app, KEYS, saveKeys, abuseFlags)

// activity log hook — record every /api/v1 call
v1.use((req, res, next) => {
  const t0 = Date.now()
  res.on('finish', () => pushLog({ t: t0, keyName: req.keyName || '—', route: req.originalUrl.split('?')[0], status: res.statusCode, ip: String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'x' }))
  next()
})

app.use('/api/v1', v1)

// =================================================================
// v3 — 100 additional endpoints
// =================================================================
import { addRoutes } from './endpoints2.js'
addRoutes(v1, { J, httpGet, UA, pick, safeUrl, T, ok, luminaAI, luminaImage, fetchBuf, resolveMedia, BASE, KEYS })

// ═══ two extra endpoints to round out 150 ═══
v1.get('/ai/quote', async (req, res) => { try { const t = T(req, 'topic') || 'life'; return ok(res, { endpoint: 'ai/quote', quote: (await luminaAI('Write one original inspirational quote (one sentence, no author attribution) about: ' + t)).replace(/:::\w+\{[^}]*\}/g, '').trim() }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
v1.get('/ai/emoji-story', async (req, res) => { try { const q = T(req, 'q'); if (!q) return res.status(400).json({ ok: false, error: 'Missing ?q=' }); return ok(res, { endpoint: 'ai/emoji-story', story: (await luminaAI('Retell this using mostly emojis plus a max 10-word caption: ' + q)).replace(/:::\w+\{[^}]*\}/g, '').trim() }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })

// =================================================================
// LOGIN & ACCOUNTS (email/password + GitHub/Google OAuth)
// =================================================================
import { mountAuth } from './auth.js'
const AU = mountAuth(app, BASE, KEYS, saveKeys, luminaAI)

// magic link + telegram login
import { mountMagic } from './magic.js'
mountMagic(app, BASE, KEYS, saveKeys, AU.issueSession, null, AU.ensureAccount)

// ═══ email-verified key creation ═══
import { mountEmailVerify } from './emailverify.js'
mountEmailVerify(app, BASE, KEYS, saveKeys)

// ═══ movies & entertainment (16 endpoints) ═══
import { addMovies } from './movies.js'
import { addMovieBox } from './moviebox.js'
addMovies(v1, { J, ok, T, pick, safeUrl, readWeb, UA })
addMovieBox(v1, { J, ok, T, safeUrl, UA })

// ═══ moviesdb — self-hosted scraped catalogs (FZMovies · Waptrick · Runflix) ═══
import { moviesRouter } from './moviesdb.js'
v1.use('/moviesdb', moviesRouter())

// ═══ social media scrapers (TikTok, Instagram, Snapchat, X, Facebook, YouTube) ═══
import { addSocial } from './social.js'
addSocial(v1, { J, ok, T, safeUrl, UA, httpGet })

// ═══ WhatsApp channel tools ═══
import { addChannel } from './channel.js'
addChannel(v1, { J, ok, T, safeUrl, UA, httpGet })

import { addChannelReact } from './channel.js'
addChannelReact(v1, { J, ok, T, safeUrl, UA, httpGet })

import { addChannelReact2 } from './channel.js'
addChannelReact2(v1, { J, ok, T, safeUrl, UA, httpGet })

// ═══ v5 pack: +100 endpoints ═══
import { addRoutes3 } from './endpoints3.js'
import { addSports } from './sports.js'
import { addNetnaija } from './netnaija.js'
import { addNews } from './news.js'
import { addAI2 } from './ai2.js'
import { addUpload } from './upload.js'
import { addSswebAnime } from './ssanime.js'
import { addCinesubz } from './cinesubz.js'
import { addFaceswap } from './faceswap.js'
import { addMega } from './megapack.js'
import { addUniabuja } from './uniabuja.js'
import { addVideogen } from './videogen.js'
import { addMega2 } from './megapack2.js'
addRoutes3(v1, { J, ok, T, safeUrl, UA, httpGet })
addSports(v1, { J, ok, T, safeUrl, UA, httpGet })
addNetnaija(v1, { J, ok, T, safeUrl, UA, httpGet })
addNews(v1, { J, ok, T, safeUrl, UA, httpGet })
addAI2(v1, { J, ok, T, safeUrl, UA, httpGet })
addUpload(v1, { J, ok, T, safeUrl, UA, httpGet })
addSswebAnime(v1, { J, ok, T, safeUrl, UA, httpGet })
addCinesubz(v1, { J, ok, T, safeUrl, UA, httpGet })
addFaceswap(v1, { J, ok, T, safeUrl, UA, httpGet })
addMega(v1, { J, ok, T, safeUrl, UA, httpGet })
addUniabuja(v1, { J, ok, T, safeUrl, UA, httpGet })
addVideogen(v1)
addMega2(v1, { ok, T, J })

// =================================================================
// KEY REGISTRATION — self-serve, free
// =================================================================
const TS_SITE = process.env.TURNSTILE_SITE || ''
app.get('/keys', (req, res) => {
  res.type('html').send(`<!DOCTYPE html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>LUMINA — Get your free API key</title>
<style>
@keyframes drift{0%{transform:translate(0,0) scale(1)}50%{transform:translate(40px,-30px) scale(1.08)}100%{transform:translate(0,0) scale(1)}}
@keyframes pulse{0%,100%{opacity:.7}50%{opacity:1}}
:root{--bg:#07080f;--card:rgba(255,255,255,.04);--line:rgba(255,255,255,.09);--text:#f2f4fc;--muted:#9aa3bd;--ok:#2ee6a8}
*{margin:0;padding:0;box-sizing:border-box}
body{background:var(--bg);color:var(--text);font-family:ui-sans-serif,system-ui,'Segoe UI',Roboto,sans-serif;display:flex;flex-direction:column;align-items:center;padding:70px 20px;min-height:100vh;position:relative;overflow-x:hidden}
.sky{position:fixed;inset:0;z-index:0;overflow:hidden;pointer-events:none}
.orb{position:absolute;border-radius:50%;filter:blur(100px);opacity:.4;animation:drift 16s ease-in-out infinite}
.o1{width:480px;height:480px;background:radial-gradient(circle,#8b5cf6,transparent 70%);top:-160px;left:-80px}
.o2{width:420px;height:420px;background:radial-gradient(circle,#ff7a59,transparent 70%);top:-100px;right:-80px;animation-delay:-6s}
.logo{display:flex;align-items:center;gap:10px;font-weight:800;font-size:20px;z-index:1;margin-bottom:26px}
.logo .sun{width:30px;height:30px;border-radius:50%;background:conic-gradient(from 210deg,#ffb454,#ff7a59,#8b5cf6,#38bdf8,#ffb454);box-shadow:0 0 22px rgba(255,180,84,.55);animation:pulse 4s infinite}
.card{position:relative;z-index:1;max-width:480px;width:100%;background:var(--card);border:1px solid var(--line);border-radius:20px;padding:36px;backdrop-filter:blur(14px);box-shadow:0 24px 80px rgba(0,0,0,.45)}
h1{font-size:24px;margin:0 0 6px;font-weight:800}h1 .g{background:linear-gradient(90deg,#ffd9a3,#ff7a59,#8b5cf6);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
p{color:var(--muted);font-size:14px;margin-bottom:18px}
input{width:100%;padding:14px;border-radius:12px;border:1px solid var(--line);background:rgba(10,12,22,.9);color:#fff;font-size:15px;margin:6px 0 18px;box-sizing:border-box;outline:none;transition:border-color .2s}
input:focus{border-color:rgba(255,180,84,.5)}
button{width:100%;padding:14px;border:0;border-radius:12px;background:linear-gradient(90deg,#ffb454,#ff7a59);color:#141414;font-weight:700;font-size:15px;cursor:pointer;transition:transform .15s,box-shadow .2s}
button:hover{transform:translateY(-2px);box-shadow:0 10px 30px rgba(255,122,89,.4)}
.back{margin-top:18px;text-align:center}.back a{color:#38bdf8;font-size:13.5px;text-decoration:none}
.perks{margin-top:20px;border-top:1px solid var(--line);padding-top:16px;font-size:12.5px;color:var(--muted);display:grid;gap:6px}
</style></head>
<body><div class=sky><div class="orb o1"></div><div class="orb o2"></div></div>
<div class=logo><span class=sun></span>LUMINA</div>
<div class=card><h1>🔑 Get your <span class=g>free API key</span></h1><p>50 endpoints — AI, media downloads, web scraping, tools. Free forever, 60 requests/min. Enter your name or project to generate a key instantly.</p>
<form method=POST action="/keys/create"><input name=name placeholder="Your name or project (e.g. ZUKO Bot)" required maxlength=40 autocomplete=off><input name=website style="display:none" tabindex=-1 autocomplete=off>${TS_SITE ? `<div class="cf-turnstile" data-sitekey="${TS_SITE}" data-theme="dark"></div>` : ''}<button>Create my key →</button></form>${TS_SITE ? '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>' : ''}
<div class=perks><div>⚡ Instant — no email, no signup</div><div>🛡️ Rate-limited fairly for everyone</div><div>📖 Full docs &amp; live playground at /docs</div></div>
<div class=back><a href="/keys/verify">📧 Get a key via email verification (for bots/apps)</a> · <a href="/docs">← Back to documentation</a></div></div></body></html>`)
})
app.post('/keys/create', kgGuard((req, res) => {
  const name = String(req.body?.name || '').replace(/[<>&"']/g, '').trim().slice(0, 40)
  if (!name) return res.status(400).type('html').send('<h3>name required — go back</h3>')
  const key = 'lumina_' + crypto.randomBytes(16).toString('hex')
  KEYS[key] = { name, plan: 'free', calls: 0, created: Date.now() }
  saveKeys()
  res.type('html').send(`<!DOCTYPE html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Your LUMINA key</title>
<style>
@keyframes pulse{0%,100%{opacity:.7}50%{opacity:1}}
:root{--bg:#07080f;--card:rgba(255,255,255,.04);--line:rgba(255,255,255,.09);--text:#f2f4fc;--muted:#9aa3bd}
*{margin:0;padding:0;box-sizing:border-box}
body{background:var(--bg);color:var(--text);font-family:ui-sans-serif,system-ui,'Segoe UI',Roboto,sans-serif;display:flex;justify-content:center;padding:70px 20px;min-height:100vh}
.card{max-width:560px;width:100%;background:var(--card);border:1px solid rgba(46,230,168,.4);border-radius:20px;padding:36px;backdrop-filter:blur(14px);box-shadow:0 24px 80px rgba(0,0,0,.45);height:fit-content}
h1{color:#2ee6a8;font-size:22px;font-weight:800}h1 .s{animation:pulse 2.5s infinite}
code{display:block;background:rgba(10,12,22,.9);border:1px solid var(--line);padding:16px;border-radius:12px;font-size:13.5px;word-break:break-all;margin:14px 0;color:#a5f3c8;font-family:ui-monospace,monospace}
p{color:var(--muted);font-size:14px}a{color:#38bdf8}
</style></head>
<body><div class=card><h1><span class=s>✅</span> Key created!</h1><p>Save it now — shown only once:</p><code>${key}</code><p>Use it:</p><code>curl "${BASE}/api/v1/ai/chat?q=hello" -H "Authorization: Bearer ${key}"</code><p><a href="/docs">← Full documentation with live playground</a></p></div></body></html>`)
}))

// /meta — server vitals + visitor info (public, no key)
app.get('/meta', (req, res) => {
  let battery = null
  const require = createRequire(import.meta.url)
  try {
    const fs = require('fs')
    const dir = '/sys/class/power_supply/'
    for (const ps of fs.readdirSync(dir)) {
      const cap = dir + ps + '/capacity'
      if (fs.existsSync(cap)) { battery = parseInt(fs.readFileSync(cap, 'utf8').trim()); break }
    }
  } catch {}
  // no physical battery on VPS — synthetic UPS-style estimate from load (1.0 load = 100%)
  if (battery == null) {
    const os = require('os')
    const load = os.loadavg()[0]
    battery = Math.max(5, Math.min(100, Math.round(100 - load * 40)))
  }
  const ip = String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown'
  res.json({ ok: true, server_battery: battery, battery_note: 'VPS has no physical battery — estimate reflects live system load', visitor_ip: ip, server_time: new Date().toISOString(), uptime_s: Math.round(process.uptime()), endpoints: 650 })
})
app.get('/health', (req, res) => res.json({ status: 'ok', api: 'LUMINA', version: 5.8, endpoints: 650, keys: Object.keys(KEYS).length, uptime: Math.floor(process.uptime()) + 's' }))

// docs + landing (both render the full docs page)
app.get('/docs', (req, res) => {
  const key = req.query.key || 'YOUR_KEY'
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'")
  res.type('html').send(buildDocsHTML(BASE, key))
})
app.get('/', (req, res) => {
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'")
  res.type('html').send(buildLandingHTML(BASE))
})
app.use('/api', (req, res) => res.status(404).json({ ok: false, error: 'Unknown endpoint. Docs: ' + BASE + '/docs' }))
app.use((req, res) => res.status(404).json({ ok: false, error: 'Not found. Docs at /docs' }))
app.listen(PORT, () => console.log(`☀️ LUMINA API v2 live on :${PORT} — 50 endpoints`))
