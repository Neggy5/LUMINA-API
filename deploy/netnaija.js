// netnaija.js — LUMINA: NetNaija movie/series scraper (netnaija.tv) with direct download resolution
import { execFile } from 'node:child_process';

export function addNetnaija(v1, H) {
  const { ok, T } = H;

  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
  const getHtml = (url, t = 25000) => new Promise((resolve, reject) => {
    fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'text/html' }, redirect: 'follow', signal: AbortSignal.timeout(t) })
      .then(r => { if (!r.ok && r.status !== 304) throw new Error('HTTP ' + r.status); return r.text() }).then(resolve).catch(reject);
  });
  const curlRedir = (url, t = 25000) => new Promise((resolve, reject) => {
    execFile('curl', ['-s', '-o', '/dev/null', '-w', '%{http_code}\t%{redirect_url}\t%{content_type}\t%{url_effective}', '--max-time', String(Math.round(t / 1000)), '-A', UA, url], { maxBuffer: 1e6 }, (err, out) => {
      if (err) return reject(err);
      const [code, redir, ctype, eff] = String(out).split('\t');
      resolve({ code: +code, redirect: (!redir || redir === 'undefined') ? null : redir, contentType: ctype, final: eff });
    });
  });
  const dec = s => (s || '').replace(/&#8211;|&#821[12];/g, '–').replace(/&#8217;|&rsquo;/g, "'").replace(/&#038;|&amp;/g, '&').replace(/&#40;/g, '(').replace(/&#41;/g, ')').replace(/&quot;/g, '"').replace(/&#[0-9]+;/g, '').trim();

  const parseListing = (html) => {
    const seen = new Set(); const out = [];
    for (const m of html.matchAll(/<a href="(https:\/\/netnaija\.tv\/([a-z0-9-]+))\/"[^>]*title="([^"]+)"/g)) {
      const [, url, slug, title] = m;
      if (seen.has(slug) || /(#|category|page)/.test(url)) continue;
      seen.add(slug);
      const type = /tv-series|s\d\d-/.test(slug) ? 'series' : 'movie';
      const year = (slug.match(/-(19|20)(\d{2})(?:$|-)/) || [])[0]?.replace(/^-|-$/g, '') || null;
      out.push({ title: dec(title), slug, url, type, year: year ? +year : null });
    }
    return out;
  };

  const pageDetails = (html) => ({
    title: (html.match(/<title>([^<]+)/) || [])[1]?.replace(/ - netnaija$/, ''),
    poster: (html.match(/property="og:image" content="([^"]+)"/) || [])[1] || null,
    description: (html.match(/property="og:description" content="([^"]+)"/) || [])[1] || null,
    rating: (html.match(/([0-9.]+)\/10/) || [])[1] || null,
    genres: [...html.matchAll(/rel="tag">([^<]+)<\/a>/g)].map(m => m[1]).slice(0, 6),
  });

  const filesFrom = (html) => {
    const ws = [...new Set([...html.matchAll(/https:\/\/wideshares\.org\/download\.php\?path=[^"'\s]+/g)].map(m => m[0]))];
    const dw = [...new Set([...html.matchAll(/https:\/\/downloadwella\.com\/[a-z0-9]+\/[^"'\s]+\.html/g)].map(m => m[0]))];
    const direct = [...new Set([...html.matchAll(/https?:\/\/[^"'\s]+\.(?:mp4|mkv)(?:\?[^"'\s]*)?/g)].map(m => m[0]))].filter(u => !u.includes('download.php'));
    return { wideshares: ws.map(u => ({ url: u, host: 'wideshares', resolvable: true })), downloadwella: dw.map(u => ({ url: u, host: 'downloadwella', resolvable: false })), direct: direct.map(u => ({ url: u, host: 'direct', resolvable: true })) };
  };

  // ── listings ──
  v1.get('/netnaija/latest', async (req, res) => { try {
    const p = Math.max(1, parseInt(T(req, 'page')) || 1);
    const html = await getHtml(`https://netnaija.tv/page/${p}/`);
    ok(res, { endpoint: 'netnaija/latest', page: p, count: parseListing(html).length, results: parseListing(html) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/netnaija/search', async (req, res) => { try {
    const q = T(req, 'q'); if (!q) return res.status(400).json({ ok: false, error: 'Missing ?q=' });
    const j = await new Promise((resolve, reject) => {
      execFile('curl', ['-s', '--max-time', '25', '-A', UA, `https://netnaija.tv/wp-json/wp/v2/posts?search=${encodeURIComponent(q)}&per_page=20`], { maxBuffer: 5e6 }, (err, out) => {
        if (err) return reject(err); try { resolve(JSON.parse(out)) } catch (e) { reject(new Error('bad json')) }
      });
    });
    const results = (Array.isArray(j) ? j : []).map(p => {
      const slug = (p.link || '').replace('https://netnaija.tv/', '').replace(/\/$/, '');
      return { title: dec(p.title?.rendered), slug, url: p.link, date: p.date, type: /tv-series|s\d\d-/.test(slug) ? 'series' : 'movie' };
    });
    ok(res, { endpoint: 'netnaija/search', query: q, count: results.length, results });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/netnaija/movies', async (req, res) => { try {
    const p = Math.max(1, parseInt(T(req, 'page')) || 1);
    const html = await getHtml(`https://netnaija.tv/category/movies/page/${p}/`);
    ok(res, { endpoint: 'netnaija/movies', page: p, results: parseListing(html) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/netnaija/series', async (req, res) => { try {
    const p = Math.max(1, parseInt(T(req, 'page')) || 1);
    const html = await getHtml(`https://netnaija.tv/category/tv-series/page/${p}/`);
    ok(res, { endpoint: 'netnaija/series', page: p, results: parseListing(html) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  // ── details + file links ──
  v1.get('/netnaija/info', async (req, res) => { try {
    const slug = (T(req, 'slug') || T(req, 'u') || '').replace(/^https?:\/\/netnaija\.tv\//, '').replace(/\/$/, '');
    if (!slug) return res.status(400).json({ ok: false, error: 'Missing ?slug= (e.g. chicago-fire-s15-tv-series)' });
    const html = await getHtml(`https://netnaija.tv/${slug}/`);
    ok(res, { endpoint: 'netnaija/info', slug, ...pageDetails(html), downloads: filesFrom(html) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/netnaija/download', async (req, res) => { try {
    const slug = (T(req, 'slug') || '').replace(/\/$/, '');
    if (!slug) return res.status(400).json({ ok: false, error: 'Missing ?slug=' });
    const html = await getHtml(`https://netnaija.tv/${slug}/`);
    const files = filesFrom(html);
    const all = [...files.wideshares, ...files.direct];
    if (!all.length) return res.status(404).json({ ok: false, error: 'No direct-resolvable files on this page (downloadwella-hosted items need manual visit)', page_links: files.downloadwella });
    const idx = Math.max(0, (parseInt(T(req, 'n')) || 1) - 1);
    const target = all[Math.min(idx, all.length - 1)];
    const r1 = await curlRedir(target.url);
    let direct = r1.redirect, ct = r1.contentType, via = 'wideshares';
    if (direct && direct.includes('/download/')) {
      const r2 = await getHtml(direct);
      const force = r2.match(/https:\/\/wideshares\.org\/force_download\.php\?[^"'\s]+/);
      if (force) {
        const r3 = await curlRedir(force[0]);
        if (r3.redirect) { direct = r3.redirect; ct = r3.contentType; via = 'wideshares→dropbox (signed)'; }
      }
    }
    ok(res, { endpoint: 'netnaija/download', slug,
      file: decodeURIComponent((target.url.match(/path=([^&]+)/) || [])[1] || '').split('/').pop(),
      episode: idx + 1, direct_url: direct, content_type: ct, via,
      note: via.includes('dropbox') ? 'URL is single-use/short-TTL — fetch immediately' : undefined });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/netnaija/resolve', async (req, res) => { try {
    const u = T(req, 'u'); if (!u) return res.status(400).json({ ok: false, error: 'Missing ?u= (wideshares download.php URL)' });
    if (!/wideshares\.org\/download\.php/.test(u)) return res.status(400).json({ ok: false, error: 'Only wideshares.org/download.php links are resolvable' });
    const r1 = await curlRedir(u);
    if (r1.redirect && r1.redirect.includes('/download/')) {
      const r2 = await getHtml(r1.redirect);
      const force = r2.match(/https:\/\/wideshares\.org\/force_download\.php\?[^"'\s]+/);
      if (force) {
        const r3 = await curlRedir(force[0]);
        if (r3.redirect) return ok(res, { endpoint: 'netnaija/resolve', direct_url: r3.redirect, content_type: r3.contentType, host: 'dropbox (signed)', note: 'short-TTL — fetch immediately' });
      }
    }
    ok(res, { endpoint: 'netnaija/resolve', direct_url: r1.redirect || r1.final, content_type: r1.contentType });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });
}
