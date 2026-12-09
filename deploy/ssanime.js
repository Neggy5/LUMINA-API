// ssweb.js + anime/manga — LUMINA v5.6: website screenshots + AniList/MangaDex anime & manga
import { execFile } from 'node:child_process';

export function addSswebAnime(v1, H) {
  const { ok, T } = H;
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

  const getText = (url, t = 40000) => new Promise((resolve, reject) => {
    execFile('curl', ['-s', '-L', '--max-time', String(Math.round(t / 1000)), '-A', UA, url], { maxBuffer: 10e6 }, (err, out) => {
      if (err) return reject(err); resolve(String(out));
    });
  });
  const anilist = (query, vars) => new Promise((resolve, reject) => {
    const body = JSON.stringify({ query, variables: vars || {} });
    execFile('curl', ['-s', '--max-time', '30', '-A', UA, '-X', 'POST', '-H', 'Content-Type: application/json', '-d', body, 'https://graphql.anilist.co'], { maxBuffer: 5e6 }, (err, out) => {
      if (err) return reject(err);
      try { const j = JSON.parse(out); if (j.errors) return reject(new Error(j.errors[0].message)); resolve(j.data) } catch (e) { reject(new Error('anilist bad json')) }
    });
  });
  const mdGet = (path, t = 30000) => new Promise((resolve, reject) => {
    execFile('curl', ['-s', '--max-time', String(Math.round(t / 1000)), '-A', 'LUMINA-API/1.0', '-g', `https://api.mangadex.org${path}`], { maxBuffer: 10e6 }, (err, out) => {
      if (err) return reject(err);
      try { const j = JSON.parse(out); if (j.result !== 'ok') return reject(new Error('mangadex error')); resolve(j) } catch (e) { reject(new Error('mangadex bad json')) }
    });
  });

  // ═══════════ SSWEB (website screenshots) ═══════════
  v1.get('/ssweb', async (req, res) => { try {
    const u = T(req, 'url'); if (!u) return res.status(400).json({ ok: false, error: 'Missing ?url=' });
    const url = u.startsWith('http') ? u : 'https://' + u;
    const full = T(req, 'full') === 'true' ? '/full/' : '/get/width/1280/';
    const shot = `https://image.thum.io/get${T(req, 'full') === 'true' ? '/full' : ''}/width/1280/${url}`;
    ok(res, { endpoint: 'ssweb', url, engine: 'thum.io', screenshot: shot, full_page: T(req, 'full') === 'true', note: 'PNG, first render may take a few seconds' });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/ssweb/jpeg', async (req, res) => { try {
    const u = T(req, 'url'); if (!u) return res.status(400).json({ ok: false, error: 'Missing ?url=' });
    const url = u.startsWith('http') ? u : 'https://' + u;
    const w = Math.min(1920, parseInt(T(req, 'width')) || 1280);
    ok(res, { endpoint: 'ssweb/jpeg', url, engine: 'wordpress mshots', screenshot: `https://s.wordpress.com/mshots/v1/${encodeURIComponent(url)}?w=${w}&h=960`, width: w, note: 'JPEG — first fetch may return a placeholder while the shot renders' });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/ssweb/microlink', async (req, res) => { try {
    const u = T(req, 'url'); if (!u) return res.status(400).json({ ok: false, error: 'Missing ?url=' });
    const url = u.startsWith('http') ? u : 'https://' + u;
    const j = JSON.parse(await getText(`https://api.microlink.io/?url=${encodeURIComponent(url)}&screenshot=true&meta=false`));
    if (j.status !== 'success' || !j.data?.screenshot) throw new Error('microlink failed');
    ok(res, { endpoint: 'ssweb/microlink', url, engine: 'microlink', screenshot: j.data.screenshot.url });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  // ═══════════ ANIME (AniList) ═══════════
  const fmtMedia = m => ({ id: m.id, title: m.title?.romaji || m.title?.english, english: m.title?.english, format: m.format, status: m.status, episodes: m.episodes || m.chapters, score: m.averageScore, genres: m.genres, cover: m.coverImage?.large, site: `https://anilist.co/${m.type === 'MANGA' ? 'manga' : 'anime'}/${m.id}` });

  v1.get('/anime/search', async (req, res) => { try {
    const q = T(req, 'q'); if (!q) return res.status(400).json({ ok: false, error: 'Missing ?q=' });
    const d = await anilist(`query($s:String){Page(perPage:15){media(search:$s,type:ANIME){id title{romaji english} format status episodes averageScore genres coverImage{large}}}}`, { s: q });
    ok(res, { endpoint: 'anime/search', query: q, count: d.Page.media.length, results: d.Page.media.map(fmtMedia) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/anime/trending', async (req, res) => { try {
    const d = await anilist(`{Page(perPage:15){media(type:ANIME,sort:TRENDING_DESC){id title{romaji english} format status episodes averageScore genres coverImage{large}}}}`);
    ok(res, { endpoint: 'anime/trending', count: d.Page.media.length, results: d.Page.media.map(fmtMedia) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/anime/popular', async (req, res) => { try {
    const d = await anilist(`{Page(perPage:15){media(type:ANIME,sort:POPULARITY_DESC){id title{romaji english} format status episodes averageScore genres coverImage{large}}}}`);
    ok(res, { endpoint: 'anime/popular', count: d.Page.media.length, results: d.Page.media.map(fmtMedia) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/anime/top', async (req, res) => { try {
    const d = await anilist(`{Page(perPage:15){media(type:ANIME,sort:SCORE_DESC){id title{romaji english} format status episodes averageScore genres coverImage{large}}}}`);
    ok(res, { endpoint: 'anime/top', count: d.Page.media.length, results: d.Page.media.map(fmtMedia) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/anime/season', async (req, res) => { try {
    const season = (T(req, 'season') || 'WINTER').toUpperCase();
    const year = parseInt(T(req, 'year')) || new Date().getUTCFullYear() + 1;
    const d = await anilist(`query($s:MediaSeason,$y:Int){Page(perPage:15){media(season:$s,seasonYear:$y,type:ANIME,sort:POPULARITY_DESC){id title{romaji english} format status episodes averageScore genres coverImage{large}}}}`, { s: season, y: year });
    ok(res, { endpoint: 'anime/season', season, year, count: d.Page.media.length, results: d.Page.media.map(fmtMedia) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/anime/genre', async (req, res) => { try {
    const g = T(req, 'g'); if (!g) return res.status(400).json({ ok: false, error: 'Missing ?g= (e.g. Action, Romance, Isekai)' });
    const d = await anilist(`query($g:String){Page(perPage:15){media(genre:$g,type:ANIME,sort:POPULARITY_DESC){id title{romaji english} format status episodes averageScore genres coverImage{large}}}}`, { g: g.charAt(0).toUpperCase() + g.slice(1).toLowerCase() });
    ok(res, { endpoint: 'anime/genre', genre: g, count: d.Page.media.length, results: d.Page.media.map(fmtMedia) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/anime/character', async (req, res) => { try {
    const q = T(req, 'q'); if (!q) return res.status(400).json({ ok: false, error: 'Missing ?q=' });
    const d = await anilist(`query($s:String){Page(perPage:10){characters(search:$s){id name{full} image{large} media(perPage:1){nodes{title{romaji}}}}}}`, { s: q });
    ok(res, { endpoint: 'anime/character', query: q, count: d.Page.characters.length, results: d.Page.characters.map(c => ({ id: c.id, name: c.name?.full, image: c.image?.large, from: c.media?.nodes?.[0]?.title?.romaji })) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/anime/random', async (req, res) => { try {
    const d = await anilist(`{Media(id:@random(id_range:1,30000),type:ANIME){id title{romaji english} format status episodes averageScore genres coverImage{large}}}`);
    ok(res, { endpoint: 'anime/random', result: fmtMedia(d.Media) });
  } catch (e) {
    const d2 = await anilist(`{Page(perPage:1){media(type:ANIME,sort:TRENDING_DESC){id title{romaji english} format status episodes averageScore genres coverImage{large}}}}`).catch(() => null);
    if (!d2) return res.status(502).json({ ok: false, error: e.message });
    ok(res, { endpoint: 'anime/random', result: fmtMedia(d2.Page.media[0]) });
  } });

  // ═══════════ MANGA (AniList + MangaDex) ═══════════
  v1.get('/manga/search', async (req, res) => { try {
    const q = T(req, 'q'); if (!q) return res.status(400).json({ ok: false, error: 'Missing ?q=' });
    const d = await anilist(`query($s:String){Page(perPage:15){media(search:$s,type:MANGA){id title{romaji english} format status chapters averageScore genres coverImage{large}}}}`, { s: q });
    ok(res, { endpoint: 'manga/search', query: q, count: d.Page.media.length, results: d.Page.media.map(fmtMedia) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/manga/popular', async (req, res) => { try {
    const d = await anilist(`{Page(perPage:15){media(type:MANGA,sort:POPULARITY_DESC){id title{romaji english} format status chapters averageScore genres coverImage{large}}}}`);
    ok(res, { endpoint: 'manga/popular', count: d.Page.media.length, results: d.Page.media.map(fmtMedia) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/manga/top', async (req, res) => { try {
    const d = await anilist(`{Page(perPage:15){media(type:MANGA,sort:SCORE_DESC){id title{romaji english} format status chapters averageScore genres coverImage{large}}}}`);
    ok(res, { endpoint: 'manga/top', count: d.Page.media.length, results: d.Page.media.map(fmtMedia) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  // MangaDex: chapter lists + page images
  v1.get('/manga/dex-search', async (req, res) => { try {
    const q = T(req, 'q'); if (!q) return res.status(400).json({ ok: false, error: 'Missing ?q=' });
    const j = await mdGet(`/manga?title=${encodeURIComponent(q)}&limit=15&includes[]=cover_art&contentRating[]=safe&contentRating[]=suggestive`);
    const results = (j.data || []).map(m => {
      const title = m.attributes?.title?.en || Object.values(m.attributes?.title || {})[0] || '?';
      const cov = (m.relationships || []).find(r => r.type === 'cover_art')?.attributes?.fileName;
      return { id: m.id, title, year: m.attributes?.year, status: m.attributes?.status, tags: (m.attributes?.tags || []).slice(0, 5).map(t => t.attributes?.name?.en), cover: cov ? `https://uploads.mangadex.org/covers/${m.id}/${cov}.256.jpg` : null, dem: m.attributes?.originalLanguage };
    });
    ok(res, { endpoint: 'manga/dex-search', query: q, count: results.length, results });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/manga/chapters', async (req, res) => { try {
    const id = T(req, 'id'); if (!id) return res.status(400).json({ ok: false, error: 'Missing ?id= (MangaDex manga id from manga/dex-search)' });
    const limit = Math.min(50, parseInt(T(req, 'limit')) || 20);
    const j = await mdGet(`/chapter?manga=${encodeURIComponent(id)}&limit=${limit}&translatedLanguage[]=en&order[chapter]=desc&contentRating[]=safe&contentRating[]=suggestive&contentRating[]=erotica`);
    const chapters = (j.data || []).map(c => ({ id: c.id, chapter: c.attributes?.chapter, title: c.attributes?.title || null, pages: c.attributes?.pages, group: (c.relationships || []).find(r => r.type === 'scanlation_group')?.attributes?.name, at: c.attributes?.publishAt }));
    ok(res, { endpoint: 'manga/chapters', id, count: chapters.length, chapters });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/manga/pages', async (req, res) => { try {
    const id = T(req, 'id'); if (!id) return res.status(400).json({ ok: false, error: 'Missing ?id= (MangaDex chapter id from manga/chapters)' });
    const j = await mdGet(`/at-home/server/${encodeURIComponent(id)}`);
    const base = j?.baseUrl, hash = j?.chapter?.hash, pages = j?.chapter?.data || [];
    if (!base || !pages.length) throw new Error('no hosted pages for this chapter (official/external chapters like One Piece are not hosted on MangaDex) — pick a scanlation chapter');
    ok(res, { endpoint: 'manga/pages', chapter_id: id, page_count: pages.length, base_url: base, pages: pages.map(p => `${base}/data/${hash}/${p}`), note: 'direct page image URLs — be gentle, MangaDex rate-limits' });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/manga/random', async (req, res) => { try {
    const j = await mdGet('/manga/random?includes[]=cover_art&contentRating[]=safe');
    const m = j.data;
    const title = m.attributes?.title?.en || Object.values(m.attributes?.title || {})[0] || '?';
    const cov = (m.relationships || []).find(r => r.type === 'cover_art')?.attributes?.fileName;
    ok(res, { endpoint: 'manga/random', id: m.id, title, description: (m.attributes?.description?.en || '').slice(0, 300), status: m.attributes?.status, year: m.attributes?.year, cover: cov ? `https://uploads.mangadex.org/covers/${m.id}/${cov}.256.jpg` : null });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });
}
