// ☀️ LUMINA self-hosted file service — POST /api/v1/tools/files, GET /f/:id[.ext]
// raw bytes upload (?name=file.ext, header x-api-key / Bearer), public inline serve
// with correct MIME. Caps: 60 MB/file, 1.2 GB total, 14-day TTL, cleanup every 6h.
// NOTE: mountFiles must be called BEFORE express.json/urlencoded body parsers.
import fs from 'fs'
import path from 'node:path'
import crypto from 'crypto'

const FILES_DIR = process.env.FILES_DIR || '/data/hosted-files'
const MAX_FILE = 60 * 1024 * 1024
const MAX_TOTAL = 1.2 * 1024 * 1024 * 1024
const TTL_MS = 14 * 24 * 3600 * 1000

const MIME = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif',
  '.webp': 'image/webp', '.mp4': 'video/mp4', '.mkv': 'video/x-matroska', '.webm': 'video/webm',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.wav': 'audio/wav',
  '.pdf': 'application/pdf', '.zip': 'application/zip', '.txt': 'text/plain', '.apk': 'application/vnd.android.package-archive',
}

const metaFile = (id) => path.join(FILES_DIR, id + '.json')

function loadMeta(id) {
  try { return JSON.parse(fs.readFileSync(metaFile(id), 'utf8')) } catch { return null }
}

function totalBytes() {
  let t = 0
  try {
    for (const f of fs.readdirSync(FILES_DIR)) {
      if (f.endsWith('.json')) continue
      try { t += fs.statSync(path.join(FILES_DIR, f)).size } catch {}
    }
  } catch {}
  return t
}

function cleanup() {
  try {
    const now = Date.now()
    for (const f of fs.readdirSync(FILES_DIR)) {
      if (!f.endsWith('.json')) continue
      const m = loadMeta(f.slice(0, -5))
      if (m && now - m.at > TTL_MS) {
        try { fs.unlinkSync(path.join(FILES_DIR, m.id + (m.ext || ''))) } catch {}
        try { fs.unlinkSync(metaFile(m.id)) } catch {}
      }
    }
  } catch {}
}

export function mountFiles(app) {
  fs.mkdirSync(FILES_DIR, { recursive: true })
  setInterval(cleanup, 6 * 3600 * 1000).unref?.()

  const checkKey = (req) => {
    const h = String(req.headers['x-api-key'] || req.headers.authorization || '')
    const key = (h.startsWith('Bearer ') ? h.slice(7) : h).trim()
    const keys = globalThis.__luminaGetKeys ? globalThis.__luminaGetKeys() : (globalThis.__luminaKeys || {})
    return key && (keys[key] !== undefined || key === process.env.MASTER_KEY)
  }

  const store = (res, buf, name) => {
    if (!buf.length) return res.status(400).json({ ok: false, error: 'empty body' })
    if (buf.length > MAX_FILE) return res.status(413).json({ ok: false, error: 'file too large (60 MB max)' })
    if (totalBytes() + buf.length > MAX_TOTAL) return res.status(507).json({ ok: false, error: 'storage full' })
    const safe = String(name || 'file').replace(/[^\w.\- ]/g, '_').slice(0, 100)
    const ext = path.extname(safe).toLowerCase().slice(0, 10)
    const id = crypto.randomBytes(6).toString('hex')
    fs.writeFileSync(path.join(FILES_DIR, id + ext), buf)
    fs.writeFileSync(metaFile(id), JSON.stringify({ id, name: safe, ext, mime: MIME[ext] || 'application/octet-stream', size: buf.length, at: Date.now() }))
    res.json({ ok: true, id, name: safe, size: buf.length, url: `/f/${id}${ext}` })
  }

  app.post('/api/v1/tools/files', (req, res) => {
    if (!checkKey(req)) return res.status(403).json({ ok: false, error: 'forbidden' })
    const name = req.query.name
    if (Buffer.isBuffer(req.body)) return store(res, req.body, name)
    if (typeof req.body === 'string') return store(res, Buffer.from(req.body), name)
    const chunks = []
    let size = 0
    req.on('data', (c) => {
      size += c.length
      if (size > MAX_FILE) { req.destroy(); return }
      chunks.push(c)
    })
    req.on('end', () => {
      try { store(res, Buffer.concat(chunks), name) } catch (e) { res.status(500).json({ ok: false, error: e.message }) }
    })
    req.on('error', () => res.status(400).json({ ok: false, error: 'upload failed' }))
  })

  // public serve — inline with correct MIME
  app.get('/f/:id', (req, res) => {
    const m = /^([a-f0-9]{12})(\.[a-z0-9]{1,9})?$/i.exec(req.params.id)
    if (!m) return res.status(404).json({ ok: false, error: 'not found' })
    const meta = loadMeta(m[1])
    if (!meta) return res.status(404).json({ ok: false, error: 'not found' })
    const p = path.join(FILES_DIR, meta.id + (meta.ext || ''))
    if (!fs.existsSync(p)) return res.status(404).json({ ok: false, error: 'expired or missing' })
    if (Date.now() - meta.at > TTL_MS) {
      try { fs.unlinkSync(p) } catch {}
      try { fs.unlinkSync(metaFile(meta.id)) } catch {}
      return res.status(404).json({ ok: false, error: 'expired' })
    }
    res.setHeader('Content-Type', meta.mime || 'application/octet-stream')
    res.setHeader('Content-Length', meta.size)
    res.setHeader('Cache-Control', 'public, max-age=86400')
    res.setHeader('Access-Control-Allow-Origin', '*')
    fs.createReadStream(p).pipe(res)
  })

  return { FILES_DIR }
}
