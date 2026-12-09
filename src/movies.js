// LUMINA API v3.2 — movies & entertainment pack
import crypto from 'crypto'
export function addMovies(v1, H) {
  const { J, ok, T, pick, safeUrl, readWeb, UA } = H
  const CM = 'https://v3-cinemeta.strem.io'
  const cp = async (url) => (await J(url, 20000)) // follows redirects via fetch? J uses httpGet; use fetch below
  const FJ = async (url) => { const r = await fetch(url, { signal: AbortSignal.timeout(20000), redirect: 'follow' }); return r.json() }

  // ── catalog/search (movies & series) ──
  const catalog = (kind) => async (req, res) => {
    try {
      const cat = (T(req, 'category') || 'top').replace(/[^a-z]/g, '')
      const genre = T(req, 'genre') ? '&genre=' + encodeURIComponent(T(req, 'genre')) : ''
      const search = T(req, 'q') ? `search=${encodeURIComponent(T(req, 'q'))}` : ''
      const skip = Math.max(0, parseInt(T(req, 'page') || 1) - 1) * 100
      const url = `${CM}/catalog/${kind}/${cat}${search ? (search ? '/' + search : '') : ''}.json?skip=${skip}${genre}`
      const j = await FJ(url)
      const metas = (j.metas || []).map(m => ({ imdb: m.imdb_id, title: m.name, year: m.year, genres: m.genre, rating: m.imdbRating, poster: m.poster, description: m.description?.slice(0, 300) }))
      return ok(res, { endpoint: req.route.path.slice(1), count: metas.length, results: metas })
    } catch (e) { res.status(502).json({ ok: false, error: e.message }) }
  }
  v1.get('/movie/search', catalog('movie'))
  v1.get('/movie/popular', catalog('movie'))
  v1.get('/movie/top', catalog('movie'))
  v1.get('/series/search', catalog('series'))
  v1.get('/series/popular', catalog('series'))
  v1.get('/series/top', catalog('series'))

  // ── detail ──
  const detail = (kind) => async (req, res) => {
    try {
      const id = T(req, 'id')
      if (!/^tt\d+$/.test(id)) return res.status(400).json({ ok: false, error: 'Missing/bad ?id= (IMDb id like tt4154796)' })
      const j = await FJ(`${CM}/meta/${kind}/${id}.json`)
      const m = j.meta || {}
      return ok(res, { endpoint: req.route.path.slice(1), imdb: m.imdb_id, title: m.name, year: m.year, runtime: m.runtime, genres: m.genres || m.genre, rating: m.imdbRating, released: m.released, director: m.director, writer: m.writer, cast: m.cast?.slice(0, 10), country: m.country, awards: m.awards, trailer: m.trailers?.[0]?.source ? 'https://youtube.com/watch?v=' + m.trailers[0].source : null, poster: m.poster, background: m.background, description: m.description })
    } catch (e) { res.status(502).json({ ok: false, error: e.message }) }
  }
  v1.get('/movie/info', detail('movie'))
  v1.get('/series/info', detail('series'))
  v1.get('/series/episodes', async (req, res) => {
    try {
      const id = T(req, 'id')
      if (!/^tt\d+$/.test(id)) return res.status(400).json({ ok: false, error: 'Missing/bad ?id= (IMDb id)' })
      const j = await FJ(`${CM}/meta/series/${id}.json`)
      const m = j.meta || {}
      return ok(res, { endpoint: 'series/episodes', title: m.name, seasons: (m.videos || []).reduce((a, v) => { (a[v.season] = a[v.season] || []).push({ ep: v.episode, title: v.name, released: v.released?.slice(0, 10), overview: v.description?.slice(0, 150), thumbnail: v.thumbnail }); return a }, {}) })
    } catch (e) { res.status(502).json({ ok: false, error: e.message }) }
  })

  // ── where to watch / streaming links (legal providers via TMDB-free: use Stremio streams? keep to trailers+providers via MD) ──
  v1.get('/movie/watch', async (req, res) => {
    try {
      const id = T(req, 'id')
      if (!/^tt\d+$/.test(id)) return res.status(400).json({ ok: false, error: 'Missing/bad ?id=' })
      const m = (await FJ(`${CM}/meta/movie/${id}.json`)).meta || {}
      return ok(res, { endpoint: 'movie/watch', title: m.name, year: m.year, trailer: m.trailer ? 'https://youtube.com/watch?v=' + m.trailer : null, poster: m.poster, where_to_watch: ['Netflix', 'Prime Video', 'Disney+', 'Apple TV', 'Google Play Movies'].map(p => ({ provider: p, search_url: `https://www.google.com/search?q=${encodeURIComponent(m.name + ' ' + (m.year || '') + ' watch ' + p)}` })), free_options: [{ name: 'YouTube trailer', url: m.trailer ? 'https://youtube.com/watch?v=' + m.trailer : null }, { name: 'JustWatch (find streaming)', url: `https://www.justwatch.com/us/search?q=${encodeURIComponent(m.name)}` }] })
    } catch (e) { res.status(502).json({ ok: false, error: e.message }) }
  })

  // ── random movie ──
  v1.get('/movie/random', async (req, res) => {
    try { const j = await FJ(`${CM}/catalog/movie/top.json?skip=${crypto.randomInt(0, 500)}`); const m = pick(j.metas || []); return ok(res, { endpoint: 'movie/random', imdb: m.imdb_id, title: m.name, year: m.year, rating: m.imdbRating, poster: m.poster, description: m.description?.slice(0, 300) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) }
  })
  v1.get('/series/random', async (req, res) => {
    try { const j = await FJ(`${CM}/catalog/series/top.json?skip=${crypto.randomInt(0, 500)}`); const m = pick(j.metas || []); return ok(res, { endpoint: 'series/random', imdb: m.imdb_id, title: m.name, year: m.year, rating: m.imdbRating, poster: m.poster, description: m.description?.slice(0, 300) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) }
  })

  // ── movie scraper from any site (reads page, extracts media links / download candidates) ──
  v1.get('/movie/scrape', async (req, res) => {
    try {
      const u = safeUrl(T(req, 'url'))
      if (!u) return res.status(400).json({ ok: false, error: 'Missing/bad ?url=' })
      const page = await readWeb(u)
      // media links of interest
      const raw = await fetch(u, { headers: UA, signal: AbortSignal.timeout(30000) }).then(r => r.text()).catch(() => '')
      const videos = [...new Set([...raw.matchAll(/https?:\/\/[^"'\s\\>]+?\.(?:mp4|mkv|m3u8|webm|avi)/gi)].map(m => m[0]))].slice(0, 20)
      const embedded = [...new Set([...raw.matchAll(/https?:\/\/(?:[^"'\s\\>]*?)(?:stream|embed|watch|player|download|video)[^"'\s\\>]*/gi)].map(m => m[0]))].slice(0, 20)
      const subtitles = [...new Set([...raw.matchAll(/https?:\/\/[^"'\s\\>]+?\.srt/gi)].map(m => m[0]))].slice(0, 5)
      return ok(res, { endpoint: 'movie/scrape', url: u, page_text_preview: page.slice(0, 500), direct_video_links: videos, embedded_players: embedded, subtitles })
    } catch (e) { res.status(502).json({ ok: false, error: e.message }) }
  })

  // ── download helper: resolve any direct video URL page → stream proxy ──
  v1.get('/movie/download', async (req, res) => {
    try {
      const u = safeUrl(T(req, 'url'))
      if (!u) return res.status(400).json({ ok: false, error: 'Missing/bad ?url= (direct video link .mp4/.m3u8)' })
      const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(120000) })
      if (!r.ok) throw new Error('upstream ' + r.status)
      const buf = Buffer.from(await r.arrayBuffer())
      if (buf.length > 80e6) throw new Error('file too large (>80MB)')
      res.setHeader('Content-Type', r.headers.get('content-type') || 'video/mp4')
      return res.send(buf)
    } catch (e) { res.status(502).json({ ok: false, error: e.message }) }
  })

  // ── movie/series news: use OMDB-free? Use cinemeta trending ──
  v1.get('/movie/trending', async (req, res) => {
    try { const j = await FJ(`${CM}/catalog/movie/top.json`); const metas = (j.metas || []).slice(0, 12).map(m => ({ imdb: m.imdb_id, title: m.name, year: m.year, rating: m.imdbRating, poster: m.poster })); return ok(res, { endpoint: 'movie/trending', results: metas }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) }
  })
  v1.get('/series/trending', async (req, res) => {
    try { const j = await FJ(`${CM}/catalog/series/top.json`); const metas = (j.metas || []).slice(0, 12).map(m => ({ imdb: m.imdb_id, title: m.name, year: m.year, rating: m.imdbRating, poster: m.poster })); return ok(res, { endpoint: 'series/trending', results: metas }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) }
  })

  // ── genre browse ──
  v1.get('/movie/genre', async (req, res) => {
    try { const g = T(req, 'genre') || 'Action'; const j = await FJ(`${CM}/catalog/movie/top.json?genre=${encodeURIComponent(g)}`); const metas = (j.metas || []).slice(0, 12).map(m => ({ imdb: m.imdb_id, title: m.name, year: m.year, rating: m.imdbRating, poster: m.poster })); return ok(res, { endpoint: 'movie/genre', genre: g, results: metas }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) }
  })
}
