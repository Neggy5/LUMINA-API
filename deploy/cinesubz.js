// cinesubz.js — LUMINA pack: CineSubz (Sinhala-subtitled movies & TV) catalog scraper
// NOTE: cinesubz.net is DNS-blocked on the VPS resolver → resolve via Google DoH + curl --resolve pin.
// Download links on the site are ad-gated (zt-links pages) — we return gate URLs honestly labeled.
import { execFile } from 'node:child_process';

export function addCinesubz(v1, H) {
  const { ok, T } = H;
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
  const HOST = 'cinesubz.net';

  // DoH resolve + pinned curl fetch (site blocked in VPS resolver)
  let IP_CACHE = '';
  const resolveIp = () => new Promise((res3, rej3) => {
    if (IP_CACHE) return res3(IP_CACHE);
    execFile('curl', ['-s', '--max-time', '12', '-A', UA, 'https://dns.google/resolve?name=' + HOST + '&type=A'], { maxBuffer: 1e6 }, (e1, doh) => {
      try { IP_CACHE = JSON.parse(doh).Answer.find(a => a.type === 1).data } catch {}
      if (!IP_CACHE) return rej3(new Error('DoH resolve failed'));
      res3(IP_CACHE);
    });
  });
  const fetchPage = async (path, t = 25000) => {
    const ip = await resolveIp();
    return await new Promise((resolve, reject) => {
      execFile('curl', ['-s', '--max-time', String(Math.round(t / 1000)), '-A', UA, '-H', 'Accept: text/html', '-H', 'Accept-Language: en-US,en;q=0.9',
        '--resolve', HOST + ':443:' + ip, 'https://' + HOST + path], { maxBuffer: 10e6 }, (e2, out, stderr) => {
        if (e2) return reject(new Error('fetch: ' + e2.message + (stderr ? ' | ' + String(stderr).slice(0, 120) : '')));
        if (!out || out.length < 500) return reject(new Error('short response ' + (out || '').length + 'B for ' + path));
        resolve(String(out));
      });
    });
  };

  const cleanTitle = t => String(t || '').replace(/\s*\|\s*.*$/, '').trim();
  const parseListing = (html) => {
    const seen = new Set(); const out = [];
    const re = /href="(https:\/\/cinesubz\.net\/(movies|tvshows)\/([^"']+?))\/"/g;
    let m;
    while ((m = re.exec(html))) {
      const [ , url, type, slug ] = m;
      if (seen.has(url) || /\/(feed|page\/[0-9]+)(\/|$)/.test(url)) continue; seen.add(url);
      // grab nearby img for poster
      const tail = html.slice(m.index, m.index + 600);
      const img = (tail.match(/src="(https:\/\/cinesubz\.net\/wp-content\/[^"]+\.(?:jpe?g|png|webp))"/i) || [])[1];
      out.push({ slug, type, url, poster: img || null });
      if (out.length >= 30) break;
    }
    return out;
  };

  const parseMoviePage = (html, slug) => {
    const title = cleanTitle((html.match(/<title>([^<]+)<\/title>/) || [])[1]);
    const poster = (html.match(/property="og:image" content="([^"]+)"/) || [])[1] || null;
    const rows = [];
    const re = /href='(https:\/\/cinesubz\.net\/zt-links\/[^']+)'[^>]*>.*?movie-download-type'>([^<]+)<\/span><span class='movie-download-meta'>([^<]+)<\/span>/gs;
    let m;
    while ((m = re.exec(html))) {
      rows.push({ gate_url: m[1], label: m[2].replace(/&amp;/g, '&'), quality: m[3] });
    }
    const isTv = /tvshows/.test(slug) || /Episode|episode/.test(html.slice(0, 4000));
    return { slug, title, poster, kind: isTv ? 'tvshow' : 'movie', downloads: rows, download_note: 'links are ad-gated gate pages (zt-links) — they open in a browser with a click-through; direct resolution is blocked server-side by the site' };
  };

  v1.get('/cinesubz/latest', async (req, res) => { try {
    const page = Math.max(1, parseInt(T(req, 'page')) || 1);
    const path = page === 1 ? '/' : `/page/${page}/`;
    const html = await fetchPage(path);
    const results = parseListing(html);
    ok(res, { endpoint: 'cinesubz/latest', page, count: results.length, results, source: 'https://cinesubz.net' });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/cinesubz/movies', async (req, res) => { try {
    const page = Math.max(1, parseInt(T(req, 'page')) || 1);
    const html = await fetchPage(page === 1 ? '/movies/' : `/movies/page/${page}/`);
    const results = parseListing(html);
    ok(res, { endpoint: 'cinesubz/movies', page, count: results.length, results });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/cinesubz/tvshows', async (req, res) => { try {
    const page = Math.max(1, parseInt(T(req, 'page')) || 1);
    const html = await fetchPage(page === 1 ? '/tvshows/' : `/tvshows/page/${page}/`);
    const results = parseListing(html);
    ok(res, { endpoint: 'cinesubz/tvshows', page, count: results.length, results });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/cinesubz/search', async (req, res) => { try {
    const q = T(req, 'q'); if (!q) return res.status(400).json({ ok: false, error: 'Missing ?q=' });
    const html = await fetchPage('/?s=' + encodeURIComponent(q));
    const results = parseListing(html);
    ok(res, { endpoint: 'cinesubz/search', query: q, count: results.length, results });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/cinesubz/movie', async (req, res) => { try {
    const slug = T(req, 'slug'); if (!slug) return res.status(400).json({ ok: false, error: 'Missing ?slug= (from cinesubz/search or cinesubz/latest)' });
    const base = slug.startsWith('http') ? new URL(slug).pathname.replace(/^\/+|\/+$/g, '') : slug.replace(/^\/+|\/+$/g, '');
    const cands = base.includes('/') ? ['/' + base + '/'] : ['/movies/' + base + '/', '/tvshows/' + base + '/'];
    let html = null, path = cands[0];
    for (const c of cands) { try { const h = await fetchPage(c); html = h; path = c; break } catch {} }
    if (!html) throw new Error('page not found for ' + base);
    const info = parseMoviePage(html, path);
    ok(res, { endpoint: 'cinesubz/movie', ...info });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/cinesubz/episodes', async (req, res) => { try {
    const slug = T(req, 'slug'); if (!slug) return res.status(400).json({ ok: false, error: 'Missing ?slug= (tvshow slug)' });
    const base = slug.startsWith('http') ? new URL(slug).pathname.replace(/^\/+|\/+$/g, '') : slug.replace(/^\/+|\/+$/g, '');
    const cands = base.includes('/') ? ['/' + base + '/'] : ['/tvshows/' + base + '/', '/movies/' + base + '/'];
    let html = null, path = cands[0];
    for (const c of cands) { try { html = await fetchPage(c); path = c; break } catch {} }
    if (!html) throw new Error('page not found for ' + base);
    const seen = new Set(); const episodes = [];
    const re = /href=['"](https:\/\/cinesubz\.net\/episodes\/([^'"]+?))\//g;
    let m;
    while ((m = re.exec(html))) {
      if (seen.has(m[1])) continue; seen.add(m[1]);
      episodes.push({ slug: m[2], url: m[1] });
      if (episodes.length >= 60) break;
    }
        if (!episodes.length) return res.status(404).json({ ok: false, error: 'No episodes found — is this a tvshow slug?' });
    ok(res, { endpoint: 'cinesubz/episodes', show: slug, count: episodes.length, episodes });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/cinesubz/episode', async (req, res) => { try {
    const slug = T(req, 'slug'); if (!slug) return res.status(400).json({ ok: false, error: 'Missing ?slug= (episode slug from cinesubz/episodes)' });
    const path = slug.startsWith('http') ? new URL(slug).pathname : '/episodes/' + slug.replace(/^\/+|\/+$/g, '') + '/';
    const html = await fetchPage(path);
    const info = parseMoviePage(html, path);
    ok(res, { endpoint: 'cinesubz/episode', ...info });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });
}
