// movies.js — LUMINA Movies module: serves the scraped catalogs
// (thefzmovies.com 122 titles · waptrick 126 apps/games/music · runflix 2,217 titles)
import { Router } from 'express'
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __dirname = dirname(new URL(import.meta.url).pathname)
const DATA = { loaded: false, fz: [], wap: [], rf: [] }
try {
  DATA.fz = JSON.parse(readFileSync(join(__dirname, 'data', 'fzmovies.json'), 'utf8'))
  DATA.wap = JSON.parse(readFileSync(join(__dirname, 'data', 'waptrick.json'), 'utf8'))
  DATA.rf = JSON.parse(readFileSync(join(__dirname, 'data', 'runflix.json'), 'utf8'))
} catch (e) { console.error('movies data load error:', e.message) }

const norm = (s) => String(s || '').toLowerCase()
const pick = (arr, limit, offset = 0) => ({ count: arr.length, offset, items: arr.slice(offset, offset + limit) })

export function moviesRouter() {
  const r = Router()

  r.get('/', (req, res) => {
    res.json({
      ok: true, endpoint: 'movies',
      sources: {
        fzmovies: { titles: DATA.fz.length, note: 'thefzmovies.com catalog with download links' },
        waptrick: { titles: DATA.wap.length, note: 'waptrick.one games / applications / mp3 music' },
        runflix: { titles: DATA.rf.length, note: 'runflix.name.ng full movie & tv metadata' },
      },
      endpoints: ['movies/fzmovies', 'movies/fzmovies/search', 'movies/waptrick', 'movies/waptrick/search', 'movies/runflix', 'movies/runflix/search', 'movies/search'],
    })
  })

  // ── FZMovies ──
  r.get('/fzmovies', (req, res) => {
    const cat = norm(req.query.category || '')
    let items = DATA.fz
    if (cat) items = items.filter(x => norm(x.category).includes(cat))
    const page = Math.max(1, parseInt(req.query.page) || 1)
    const per = 20
    res.json({ ok: true, source: 'thefzmovies.com', total: items.length, page: Math.floor((page - 1) * per / per) + 1,
      items: items.slice((page - 1) * per, page * per) })
  })

  // ── Waptrick ──
  r.get('/waptrick', (req, res) => {
    const cat = norm(req.query.category || '')
    const items = cat ? DATA.wap.filter(x => norm(x.category).includes(cat)) : DATA.wap
    res.json({ ok: true, source: 'waptrick.one', total: items.length, categories: [...new Set(DATA.wap.map(x => x.category))], items: items.slice(0, 60) })
  })

  // ── Runflix ──
  r.get('/runflix', (req, res) => {
    const page = Math.max(1, parseInt(req.query.page) || 1)
    const per = Math.min(60, parseInt(req.query.limit) || 30)
    const type = norm(req.query.type || '')
    let items = DATA.rf
    if (type) items = items.filter(x => norm(x.category).includes(type))
    res.json({ ok: true, source: 'runflix', total: items.length, page, pages: Math.ceil(items.length / per),
      items: items.slice((page - 1) * per, page * per).map(({ id, title, category, year, rating, cover }) => ({ id, title, category, year, rating, cover })) })
  })
  r.get('/runflix/search', (req, res) => {
    const q = norm(req.query.q || '')
    if (!q) return res.status(400).json({ ok: false, error: 'Missing ?q=' })
    const hits = DATA.rf.filter(x => norm(x.title).includes(q)).slice(0, 40)
    res.json({ ok: true, query: req.query.q, count: hits.length, items: hits.map(({ id, title, category, year, rating, cover }) => ({ id, title, category, year, rating, cover })) })
  })
  r.get('/runflix/trending', (req, res) => {
    const top = [...DATA.rf].filter(x => x.rating).sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, 30)
    res.json({ ok: true, source: 'runflix', sorted: 'by rating', items: top.map(({ id, title, category, year, rating, cover }) => ({ id, title, category, year, rating, cover })) })
  })
  r.get('/runflix/title/:id', (req, res) => {
    const t = DATA.rf.find(x => String(x.id) === req.params.id || String(x.subjectId) === req.params.id)
    if (!t) return res.status(404).json({ ok: false, error: 'Title not found' })
    res.json({ ok: true, item: t })
  })

  // ── unified search ──
  r.get('/search', (req, res) => {
    const q = norm(req.query.q || '')
    if (!q) return res.status(400).json({ ok: false, error: 'Missing ?q=' })
    res.json({
      ok: true, query: q,
      fzmovies: DATA.fz.filter(x => norm(x.title).includes(q)).slice(0, 10),
      waptrick: DATA.wap.filter(x => norm(x.title).includes(q)).slice(0, 10),
      runflix: DATA.rf.filter(x => norm(x.title).includes(q)).slice(0, 10).map(({ id, title, category, year, rating, cover }) => ({ id, title, category, year, rating, cover })),
    })
  })

  return r
}

export const MOVIE_COUNTS = () => ({ fzmovies: DATA.fz.length, waptrick: DATA.wap.length, runflix: DATA.rf.length })
