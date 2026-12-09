// moviebox.js — LUMINA MovieBox scraper endpoints (uses h5-api.aoneroom.com = MovieBox backend)
// addMovieBox(v1, H) — H: { J, ok, T, safeUrl, UA }
import crypto from 'crypto';

const MB_API = 'https://h5-api.aoneroom.com/wefeed-h5api-bff';
const MB_WEB = 'https://movieboxhd.net';
const MB_TOKEN = process.env.MB_TOKEN || ''; // guest token (90-day validity), minted on site visit

let _tok = MB_TOKEN;
let _tokExp = MB_TOKEN ? Date.now() + 80 * 24 * 3600e3 : 0;

async function mbToken() {
  if (_tok && Date.now() < _tokExp) return _tok;
  // token comes from the site cookie mb_token; mint by visiting the site once
  try {
    const r = await fetch(MB_WEB + '/', {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36', Accept: 'text/html' },
      redirect: 'follow',
      signal: AbortSignal.timeout(15000),
    });
    const setc = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
    for (const c of setc) {
      const m = c.match(/mb_token=([^;]+)/);
      if (m) { _tok = decodeURIComponent(m[1]).replace(/"/g, ''); _tokExp = Date.now() + 20 * 3600e3; return _tok; }
    }
  } catch (e) {}
  return _tok; // may be null
}

async function mb(path, opts = {}) {
  const tok = await mbToken();
  const headers = {
    'Origin': MB_WEB, 'Referer': MB_WEB + '/', 'User-Agent': 'Mozilla/5.0 Chrome/120',
    'Accept': 'application/json', 'x-request-lang': 'en',
    ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
    ...(tok ? { Authorization: 'Bearer ' + tok } : {}),
  };
  const r = await fetch(MB_API + path, { method: opts.body ? 'POST' : 'GET', headers, body: opts.body, signal: AbortSignal.timeout(20000) });
  const t = await r.text();
  try {
    const j = JSON.parse(t);
    if (j.code === 0) return j.data;
    return { __err: j.message || 'error', __code: j.code };
  } catch { return { __err: 'bad upstream response' }; }
}

// SSR detail scrape: get ld+json VideoObject (name, desc, thumbnail, direct sd.mp4)
async function mbDetailScrape(id, slug) {
  const url = slug ? `${MB_WEB}/moviedetail/${slug}?id=${id}&type=/movie/detail` : `${MB_WEB}/moviedetail/x?id=${id}&type=/movie/detail`;
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 Chrome/120' }, redirect: 'follow', signal: AbortSignal.timeout(25000) });
  const html = await r.text();
  const out = {};
  const m = html.match(/<script type="application\/ld\+json">(\{.*?\})<\/script>/s);
  if (m) {
    try {
      const j = JSON.parse(m.group ? m.group(1) : m[1].replace('https://***@type', '"@type"'));
      out.title = j.name; out.description = j.description; out.thumbnail = (j.thumbnailUrl || [])[0];
      out.uploadDate = j.uploadDate; out.playUrl = j.contentUrl;
    } catch {}
  }
  const t = html.match(/<title>([^<]*)<\/title>/);
  if (!out.title && t) out.title = t[1].replace(/[^\x20-\x7E]/g, '').replace(/^.*Watch /, '').replace(/ Streaming Online.*$/, '').trim();
  out.pageUrl = url;
  return out;
}

function cleanItem(it) {
  if (!it) return null;
  return {
    id: it.subjectId, type: it.subjectType === 1 ? 'movie' : 'series',
    title: it.title, year: (it.releaseDate || '').slice(0, 4),
    genre: it.genre || '', description: it.description || '',
    cover: it.cover && it.cover.url ? it.cover.url : (it.coverVertical && it.coverVertical.url) || '',
    slug: it.detailPath || undefined,
    trailer: it.trailer && it.trailer.videoAddress ? it.trailer.videoAddress.url : undefined,
    rating: it.imdbRatingValue ? parseFloat(it.imdbRatingValue) : undefined,
    releaseDate: it.releaseDate, duration: it.duration,
  };
}

export function addMovieBox(v1, H) {
  const { ok, T } = H;

  // search MovieBox
  v1.get('/moviebox/search', async (req, res) => {
    const q = (req.query.q || '').trim(); if (!q) return res.status(400).json({ ok: false, error: 'q required' });
    const page = parseInt(req.query.page || '0');
    const d = await mb('/subject/search', { body: JSON.stringify({ keyword: q, page, perPage: 20 }) });
    if (d.__err) return ok(res, { ok: false, error: 'MovieBox search failed: ' + d.__err });
    const items = (d.items || []).map(cleanItem).filter(Boolean);
    ok(res, { source: 'moviebox', query: q, page, total: (d.pager && +d.pager.totalCount) || items.length, hasMore: !!(d.pager && d.pager.hasMore), count: items.length, results: items });
  });

  // trending
  v1.get('/moviebox/trending', async (req, res) => {
    const page = parseInt(req.query.page || '0'), per = Math.min(50, parseInt(req.query.perPage || '18'));
    const d = await mb(`/subject/trending?page=${page}&perPage=${per}`);
    if (d.__err) return ok(res, { ok: false, error: 'MovieBox trending failed: ' + d.__err });
    const items = (d.subjectList || []).map(cleanItem).filter(Boolean);
    ok(res, { source: 'moviebox', page, count: items.length, results: items });
  });

  // filter / catalog by type: subjectType 1=movie 2=series
  v1.get('/moviebox/catalog', async (req, res) => {
    const type = req.query.type === 'movie' ? 1 : 2;
    const page = parseInt(req.query.page || '1'), per = Math.min(50, parseInt(req.query.perPage || '20'));
    const genre = (req.query.genre || '').trim();
    const body = { subjectType: type, page, perPage: per };
    if (genre) body.genre = genre;
    const d = await mb('/subject/filter', { body: JSON.stringify(body) });
    if (d.__err) return ok(res, { ok: false, error: 'MovieBox catalog failed: ' + d.__err });
    const items = (d.items || []).map(cleanItem).filter(Boolean);
    ok(res, { source: 'moviebox', type: type === 1 ? 'movie' : 'series', page, total: (d.pager && +d.pager.totalCount) || items.length, hasMore: !!(d.pager && d.pager.hasMore), count: items.length, results: items });
  });

  // helper: resolve a subjectId to full API item (has detailPath slug + trailer url)
  async function mbResolve(id) {
    // detail-rec for the id sometimes lists it; fall back to search by id is impossible — use detailPath from rec OR from trending/search via webflow-less approach:
    const d = await mb(`/subject/detail-rec?subjectId=${id}&page=1&perPage=12`);
    if (d.__err) return null;
    const items = d.items || [];
    const self = items.find(x => String(x.subjectId) === String(id));
    return self || items[0] || null;
  }

  async function mbResolveByQuery(q) {
    const d = await mb('/subject/search', { body: JSON.stringify({ keyword: q, page: 0, perPage: 1 }) });
    if (d.__err || !d.items || !d.items.length) return null;
    return d.items[0];
  }

  // resolve inputs -> {id, slug, full item}
  async function mbLocate(id, slug, q) {
    let full = null;
    if (slug && id) return { id, slug, full: null };
    if (q) { full = await mbResolveByQuery(q).catch(() => null); }
    else if (id) {
      const rec = await mb(`/subject/detail-rec?subjectId=${id}&page=1&perPage=12`).catch(() => null);
      if (rec && rec.items) full = rec.items.find(x => String(x.subjectId) === String(id)) || null;
    }
    if (full) { id = String(full.subjectId); slug = full.detailPath || slug; }
    return { id, slug, full };
  }

  // detail + direct play link (SSR scrape with slug + API meta)
  v1.get('/moviebox/info', async (req, res) => {
    const id = (req.query.id || '').trim();
    let slug = (req.query.slug || '').trim();
    const q = (req.query.q || '').trim();
    if (!id && !slug && !q) return res.status(400).json({ ok: false, error: 'id, slug or q required' });
    const loc = await mbLocate(id, slug, q).catch(() => ({ id, slug, full: null }));
    const full = loc.full; slug = loc.slug; const fid = loc.id || id;
    const scrape = slug ? await mbDetailScrape(fid, slug).catch(() => ({})) : {};
    const trailerUrl = full && full.trailer && full.trailer.videoAddress ? full.trailer.videoAddress.url : (scrape.playUrl || null);
    ok(res, {
      source: 'moviebox', id: fid, slug: slug || null,
      title: scrape.title || (full && full.title) || null,
      year: full ? (full.releaseDate || '').slice(0, 4) : (scrape.uploadDate || '').slice(0, 4) || null,
      genre: full ? full.genre : null,
      rating: full ? full.imdbRatingValue : null,
      country: full ? full.countryName : null,
      subtitles: full ? full.subtitles : null,
      description: scrape.description || (full && full.description) || null,
      thumbnail: scrape.thumbnail || (full && full.cover && full.cover.url) || null,
      trailerUrl, playUrl: scrape.playUrl || trailerUrl, pageUrl: scrape.pageUrl || null,
      related: full && full.staffList ? undefined : undefined,
    });
  });

  // recommendations for a title
  v1.get('/moviebox/related', async (req, res) => {
    const id = (req.query.id || '').trim(); if (!id) return res.status(400).json({ ok: false, error: 'id required' });
    const page = parseInt(req.query.page || '1'), per = Math.min(40, parseInt(req.query.perPage || '12'));
    const d = await mb(`/subject/detail-rec?subjectId=${id}&page=${page}&perPage=${per}`);
    if (d.__err) return ok(res, { ok: false, error: 'MovieBox related failed: ' + d.__err });
    const items = (d.items || []).map(cleanItem).filter(Boolean);
    ok(res, { source: 'moviebox', id, page, count: items.length, results: items });
  });

  // everyone is searching
  v1.get('/moviebox/everyone-search', async (req, res) => {
    const d = await mb('/subject/everyone-search');
    if (d.__err) return ok(res, { ok: false, error: 'failed: ' + d.__err });
    const list = Array.isArray(d) ? d : (d.subjectList || d.items || d.list || []);
    ok(res, { source: 'moviebox', count: list.length, results: list.map(x => (typeof x === 'string' ? x : x.title || x.word || x)).slice(0, 40) });
  });

  // suggestions (POST /subject/search-suggest)
  v1.get('/moviebox/suggest', async (req, res) => {
    const q = (req.query.q || '').trim(); if (!q) return res.status(400).json({ ok: false, error: 'q required' });
    const d = await mb('/subject/search-suggest', { body: JSON.stringify({ keyword: q, perPage: 10 }) });
    if (d.__err) return ok(res, { ok: false, error: 'failed: ' + d.__err });
    ok(res, { source: 'moviebox', query: q, suggestions: (d.items || []).map(x => x.word).filter(Boolean) });
  });

  // direct stream for a moviebox title
  v1.get('/moviebox/play', async (req, res) => {
    const id = (req.query.id || '').trim();
    let slug = (req.query.slug || '').trim();
    const q = (req.query.q || '').trim();
    if (!id && !slug && !q) return res.status(400).json({ ok: false, error: 'id, slug or q required' });
    const loc = await mbLocate(id, slug, q).catch(() => ({ id, slug, full: null }));
    const scrape = loc.slug ? await mbDetailScrape(loc.id || id, loc.slug).catch(() => ({})) : {};
    const url = scrape.playUrl;
    if (!url) return ok(res, { ok: false, error: 'no direct stream found — try ?slug= from search results' });
    ok(res, { source: 'moviebox', id: loc.id || id, title: scrape.title, url, type: url.includes('.m3u8') ? 'hls' : 'mp4' });
  });


  // ═══ FULL-MOVIE DOWNLOAD (via Omegatech MovieBox-pro backend — full files, not previews) ═══
  const OM_API = 'https://api.omegatech.app/api/movie/MovieBox-pro';

  async function omSearch(q) {
    const r = await fetch(OM_API + '?action=search&keyword=' + encodeURIComponent(q), { signal: AbortSignal.timeout(30000) });
    const j = await r.json();
    if (!j.success) return null;
    const dd = j.data || {};
    return dd.items || dd.results || [];
  }

  function omUnwrap(u) {
    // worker proxy URL -> direct bcdnxw URL (direct is faster + range-friendly)
    try {
      const p = new URL(u);
      const inner = p.searchParams.get('url');
      return inner || u;
    } catch { return u; }
  }

  // full movie info: search Omegatech + fetch download qualities
  v1.get('/moviebox/download', async (req, res) => {
    const q = (req.query.q || '').trim();
    const id = (req.query.id || '').trim();
    if (!q && !id) return res.status(400).json({ ok: false, error: 'q (title search) or id required' });
    try {
      let items = [];
      if (q) items = (await omSearch(q)) || [];
      let it = null;
      if (id) {
        // fetch details directly
        const r = await fetch(OM_API + '?action=detail&subjectId=' + encodeURIComponent(id), { signal: AbortSignal.timeout(30000) });
        const j = await r.json();
        it = j.success && j.data && j.data.subject ? { subjectId: id, ...j.data.subject } : null;
      } else if (items.length) {
        it = items[0];
      }
      if (!it) return ok(res, { ok: false, error: 'title not found on MovieBox (Omegatech)' });
      const r2 = await fetch(OM_API + '?action=download&subjectId=' + encodeURIComponent(it.subjectId) + '&detailPath=' + encodeURIComponent(it.detailPath || 'x'), { signal: AbortSignal.timeout(45000) });
      const j2 = await r2.json();
      const qualities = (j2.qualities || []).map(qx => ({
        quality: qx.quality, format: qx.format, sizeBytes: +(qx.size || 0),
        sizeGB: +(qx.size || 0) > 0 ? (+(qx.size) / 1e9).toFixed(2) + ' GB' : null,
        url: omUnwrap(qx.streamUrl || qx.url || ''),
      }));
      ok(res, {
        source: 'moviebox-full', id: it.subjectId, title: it.title,
        year: it.year || (it.releaseDate || '').slice(0, 4), rating: it.imdbRatingValue,
        duration: it.duration, cover: it.thumbnail || (it.cover && it.cover.url), detailPath: it.detailPath || null,
        isMovie: j2.isMovie, count: qualities.length, qualities,
        note: qualities.length ? 'Direct mp4 links — use movie/download or curl to fetch. Links are signed & expire; re-request for fresh ones.' : 'No downloadable qualities available for this title.',
      });
    } catch (e) {
      ok(res, { ok: false, error: 'MovieBox full download failed: ' + e.message });
    }
  });

  // rank list content
  v1.get('/moviebox/rankings', async (req, res) => {
    const d = await mb('/tab/get-bottom-tab-list').catch(() => null);
    // use home page platforms + trending as rankings proxy
    const home = await mb('/home?host=movieboxhd.net');
    if (home.__err) return ok(res, { ok: false, error: 'failed: ' + home.__err });
    ok(res, { source: 'moviebox', platforms: (home.platformList || []).map(p => p.name).filter(Boolean) });
  });
}
