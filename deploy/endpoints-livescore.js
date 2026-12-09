import https from 'node:https'
// LUMINA — football.com livescore pack (sports-query API relayed via r.jina.ai)
// football.com geo-blocks this VPS IP (451/403), so requests go through r.jina.ai
// with a modern Chrome UA (jina 403s older UA strings). jina returns
// {code, status, data:{content:"<raw upstream JSON>"}}.
const JINA_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const FC_API = 'https://www.football.com/livescore/api'

const SPORT_IDS = {
  football: 'sr:sport:1', basketball: 'sr:sport:2', baseball: 'sr:sport:3',
  'ice-hockey': 'sr:sport:4', tennis: 'sr:sport:5', volleyball: 'sr:sport:7',
  'american-football': 'sr:sport:8', 'table-tennis': 'sr:sport:20',
  cricket: 'sr:sport:21', esports: 'sr:sport:29'
}

export function addRoutesLivescore(v1, H) {
  const { ok, T } = H

  const fcGet = (path, params = {}) => new Promise((resolve, reject) => {
    const qs = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')
    const url = `https://r.jina.ai/${FC_API}${path}${qs ? '?' + qs : ''}`
    const req = https.get(url, { family: 4, timeout: 45000, headers: { 'User-Agent': JINA_UA, 'Accept': 'application/json' } }, res => {
      if (res.statusCode !== 200) { res.resume(); return reject(new Error('relay HTTP ' + res.statusCode)) }
      let d = ''; res.on('data', c => d += c); res.on('end', () => {
        try {
          const j = JSON.parse(d)
          const inner = j?.data?.content ?? d
          const parsed = typeof inner === 'string' ? JSON.parse(inner.slice(inner.indexOf('{'))) : inner
          if (parsed.bizCode !== undefined && parsed.bizCode !== 10000) return reject(new Error(parsed.message || `upstream bizCode ${parsed.bizCode}`))
          resolve(parsed)
        } catch (e) { reject(new Error('relay bad json: ' + String(d).slice(0, 100))) }
      })
    })
    req.on('timeout', () => { req.destroy(); reject(new Error('relay timeout')) })
    req.on('error', reject)
  })

  const sportId = (req) => T(req, 'sportId') || SPORT_IDS[(T(req, 'sport') || 'football').toLowerCase()] || 'sr:sport:1'
  const fmtDay = (d) => `${d} 00:00:00 GMT+00:00`

  // ── sports list ──
  v1.get('/livescore/sports', async (req, res) => {
    try { return ok(res, { endpoint: 'livescore/sports', sports: (await fcGet('/sports-query/score/sports/list'))?.data?.list || [] }) }
    catch (e) { res.status(502).json({ ok: false, error: e.message }) }
  })

  // ── livescore feed for a day (?sport=football&date=2026-11-11) ──
  v1.get('/livescore/matches', async (req, res) => {
    try {
      const sid = sportId(req)
      let startTime, endTime, dateLabel
      const LIVE_STATES = ['First half', 'Second half', 'Half-time', 'Halftime', 'Live', 'In progress', 'Overtime', 'Penalties', 'Awaiting extra time', 'Awaiting penalties', 'Started', 'Playing']
      if (T(req, 'date')) {
        const date = T(req, 'date').slice(0, 10)
        const next = new Date(Date.parse(date + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10)
        startTime = fmtDay(date); endTime = fmtDay(next); dateLabel = date
      } else {
        // site default: 7 days back .. 7 days forward, then filter live/in-play
        const now = Date.now()
        const wk = (t) => new Date(t).toISOString().slice(0, 10)
        startTime = fmtDay(wk(now - 6048e5)); endTime = fmtDay(wk(now + 6048e5)); dateLabel = 'week'
      }
      const params = { sportId: sid, startTime, endTime, rollType: T(req, 'rollType') || '1' }
      if (T(req, 'lastEventId')) params.lastEventId = T(req, 'lastEventId')
      const j = await fcGet('/sports-query/score/featured/list', params)
      let matches = j?.data?.matches || []
      const liveOnly = ['true', '1', 'in'].includes(String(T(req, 'live') || '').toLowerCase())
      const finishedOnly = ['true', '1', 'ft', 'finished'].includes(String(T(req, 'finished') || '').toLowerCase())
      const upcomingOnly = ['true', '1', 'upcoming', 'ns'].includes(String(T(req, 'upcoming') || '').toLowerCase())
      const DONE = ['FT', 'Finished', 'Ended', 'After Over', 'Postponed', 'Canceled', 'Cancelled', 'Abandoned', 'Not started', 'Walk off', 'Retired', 'Suspended']
      const isLive = (m) => { const st = String(m?.matchStatus ?? m?.status?.matchStatus ?? '').trim(); return !!st && !DONE.some(x => x.toLowerCase() === st.toLowerCase()) }
      const isDone = (m) => ['FT', 'Finished', 'Ended', 'After Over'].includes(String(m?.matchStatus ?? '').trim())
      const isNS = (m) => String(m?.matchStatus ?? '').trim().toLowerCase() === 'not started'
      if (liveOnly) matches = matches.filter(isLive)
      if (finishedOnly) matches = matches.filter(isDone)
      if (upcomingOnly) matches = matches.filter(isNS)
      return ok(res, { endpoint: 'livescore/matches', sport: sid, date: dateLabel, live: liveOnly || undefined, count: matches.length, matches })
    } catch (e) { res.status(502).json({ ok: false, error: e.message }) }
  })

  // ── leagues tree (?sport=football) ──
  v1.get('/livescore/leagues', async (req, res) => {
    try {
      const j = await fcGet('/sports-query/score/leagues/list', { sportId: sportId(req), pos: T(req, 'pos') || '1' })
      return ok(res, { endpoint: 'livescore/leagues', sport: sportId(req), topLeagues: j?.data?.topLeagues || [], allLeagues: j?.data?.allLeagues || [] })
    } catch (e) {
      // upstream: leagues/list requires session headers football.com only sends from its own app; relay can't pass them
      res.status(502).json({ ok: false, error: 'upstream restricted — football.com requires app-session headers for this endpoint; use livescore/matches instead', hint: 'matches feed already contains tournament names/ids' })
    }
  })

  // ── search sports (?q=foot) ──
  v1.get('/livescore/search-sports', async (req, res) => {
    try {
      const j = await fcGet('/sports-query/search/sports', { q: T(req, 'q') || 'foot' })
      return ok(res, { endpoint: 'livescore/search-sports', results: j?.data || [] })
    } catch (e) { res.status(502).json({ ok: false, error: e.message }) }
  })

  // ── match statistics (?eventId=...) ──
  v1.get('/livescore/statistics', async (req, res) => {
    try {
      const eid = T(req, 'eventId'); if (!eid) return res.status(400).json({ ok: false, error: '?eventId= required (from livescore/matches)' })
      let j
      try { j = await fcGet('/sports-query/discovery/statistics-report/list', { eventId: eid, matchId: eid }) }
      catch (e1) { try { j = await fcGet('/sports-query/discovery/statistics-report/event-statistics', { eventId: eid }) } catch (e2) { throw new Error('statistics unavailable for this eventId (must be a live/featured match id from livescore/matches)') } }
      return ok(res, { endpoint: 'livescore/statistics', eventId: eid, data: j?.data ?? j })
    } catch (e) { res.status(502).json({ ok: false, error: e.message }) }
  })
}
