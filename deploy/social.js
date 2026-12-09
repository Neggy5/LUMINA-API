// social.js — LUMINA social media scrapers: TikTok, Instagram, Snapchat, Twitter/X, Facebook, YouTube
// addSocial(v1, H) — H: { J, ok, T, safeUrl, UA }
import crypto from 'crypto';

let H = null; // helper bag injected by addSocial

const UA_B = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36', Accept: '*/*' };

// JSON fetch helper (uses H.httpGet when provided, else native fetch)
async function J(url, t = 45000) {
  if (H && H.J) return H.J(url, t);
  const txt = await (H && H.httpGet ? H.httpGet(url, t, UA_B) : httpGet2(url, t));
  return JSON.parse(txt);
}
async function httpGet2(url, t) {
  const r = await fetch(url, { headers: UA_B, signal: AbortSignal.timeout(t) });
  return r.text();
}

async function getHtml(url, extra = {}) {
  if (H && H.httpGet) {
    try {
      const t = await H.httpGet(url, 25000, { ...UA_B, ...extra });
      return { status: 200, html: t, finalUrl: url };
    } catch (e) {
      if (!/^HTTP 3/.test(e.message)) throw e;  // only redirect falls through to fetch
    }
  }
  const r = await fetch(url, { headers: { ...UA_B, ...extra }, redirect: 'follow', signal: AbortSignal.timeout(25000) });
  const t = await r.text();
  return { status: r.status, html: t, finalUrl: r.url };
}

export function addSocial(v1, HH) {
  H = HH;
  const { ok, T, safeUrl, UA } = HH;

  // ═══ SNAPCHAT ═══ spotlight/stories via SSR mediaUrl extraction (verified working)
  v1.get('/snapchat', async (req, res) => {
    const u = safeUrl(T(req, 'url'));
    if (!u || !/snapchat\.com/.test(u)) return res.status(400).json({ ok: false, error: 'Missing/bad Snapchat ?url= (spotlight or story link)' });
    try {
      const { html } = await getHtml(u);
      const media = [...new Set((html.match(/"mediaUrl":"(https:\/\/cf-st\.sc-cdn\.net[^"]+)"/g) || []).map(x => x.slice(12, -1)))];
      const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1]?.replace(/[^\x20-\x7E]/g, '').trim() || null;
      const thumb = (html.match(/"thumbnail":"(https:[^"]+)"/) || [])[1] || null;
      if (!media.length) return ok(res, { ok: false, error: 'No media found — link may be expired or private' });
      ok(res, {
        platform: 'snapchat', title, thumbnail: thumb,
        media_count: media.length, download_url: media[0],
        all_qualities: media,
        note: 'Direct MP4 (cf-st.sc-cdn.net) — verified downloadable',
      });
    } catch (e) { res.status(502).json({ ok: false, error: 'Snapchat scrape failed: ' + e.message }) }
  });

  v1.get('/snapchat/download', async (req, res) => {
    const u = safeUrl(T(req, 'url'));
    if (!u || !/snapchat\.com/.test(u)) return res.status(400).json({ ok: false, error: 'Missing/bad Snapchat ?url=' });
    try {
      const { html } = await getHtml(u);
      const media = [...new Set((html.match(/"mediaUrl":"(https:\/\/cf-st\.sc-cdn\.net[^"]+)"/g) || []).map(x => x.slice(12, -1)))];
      if (!media.length) return res.status(404).json({ ok: false, error: 'No media found' });
      const r = await fetch(media[0], { headers: UA_B, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error('upstream ' + r.status);
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > 80e6) throw new Error('file too large (>80MB)');
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Disposition', 'attachment; filename="snapchat.mp4"');
      return res.send(buf);
    } catch (e) { res.status(502).json({ ok: false, error: e.message }) }
  });

  // ═══ INSTAGRAM ═══ oembed metadata (always works) + best-effort media via public mirrors
  v1.get('/instagram/info', async (req, res) => {
    const u = safeUrl(T(req, 'url'));
    if (!u || !/instagram\.com/.test(u)) return res.status(400).json({ ok: false, error: 'Missing/bad Instagram ?url= (post/reel/tv link)' });
    try {
      const { html, finalUrl } = await getHtml(u);
      const title = (html.match(/<meta property="og:title" content="([^"]*)"/) || [])[1] || null;
      const desc = (html.match(/<meta property="og:description" content="([^"]*)"/) || [])[1] || null;
      const image = (html.match(/<meta property="og:image" content="([^"]*)"/) || [])[1] || null;
      const video = (html.match(/<meta property="og:video" content="([^"]*)"/) || [])[1] || null;
      const likes = (html.match(/([\d,]+)\s*likes/) || [])[1] || null;
      const shortcode = u.match(/\/(p|reel|tv)\/([\w-]+)/)?.[2] || null;
      ok(res, {
        platform: 'instagram', shortcode, title, description: desc, thumbnail: image,
        is_video: !!video || /reel|tv\//.test(u), likes,
        page_url: finalUrl,
        hint: video ? 'og:video found — try /instagram/media' : 'if this is a video post and no direct URL appeared, Instagram is rate-limiting — retry in a few minutes',
      });
    } catch (e) { res.status(502).json({ ok: false, error: 'Instagram scrape failed: ' + e.message }) }
  });

  v1.get('/instagram/media', async (req, res) => {
    const u = safeUrl(T(req, 'url'));
    if (!u || !/instagram\.com/.test(u)) return res.status(400).json({ ok: false, error: 'Missing/bad Instagram ?url=' });
    try {
      // strategy 1: og:video tag
      const { html } = await getHtml(u);
      let video = (html.match(/<meta property="og:video" content="([^"]*)"/) || [])[1] || null;
      let videoSecure = (html.match(/<meta property="og:video:secure_url" content="([^"]*)"/) || [])[1] || null;
      let image = (html.match(/<meta property="og:image" content="([^"]*)"/) || [])[1] || null;
      // strategy 2: __a=1 legacy json / inline video_urls
      if (!video) {
        const vu = html.match(/"video_url":"(https:[^"]+?)"/);
        if (vu) video = vu[1].replace(/\\u0026/g, '&').replace(/\\\//g, '/');
      }
      if (!video && image) return ok(res, { platform: 'instagram', type: 'image', download_url: image, note: 'this post is an image — use the URL directly' });
      if (!video) return ok(res, { ok: false, error: 'No video URL exposed by Instagram right now (rate-limit or login-wall). Retry shortly or use the og:image.' });
      ok(res, { platform: 'instagram', type: 'video', download_url: video, thumbnail: image });
    } catch (e) { res.status(502).json({ ok: false, error: e.message }) }
  });

  // ═══ TIKTOK (full: video HD + audio + stats — upgrades existing /download/tiktok) ═══
  v1.get('/tiktok', async (req, res) => {
    const u = safeUrl(T(req, 'url'));
    if (!u || !/tiktok\.com/.test(u)) return res.status(400).json({ ok: false, error: 'Missing/bad TikTok ?url=' });
    try {
      const j = await J('https://www.tikwm.com/api/?url=' + encodeURIComponent(u) + '&hd=1', 45000);
      if (j.code !== 0) throw new Error(j.msg || 'failed');
      const d = j.data;
      const fix = x => (x ? (x.startsWith('//') ? 'https:' + x : x) : null);
      ok(res, {
        platform: 'tiktok', id: d.id, title: (d.title || '').slice(0, 120),
        author: { nickname: d.author?.nickname, username: d.author?.unique_id, avatar: fix(d.author?.avatar) },
        stats: { plays: d.play_count, likes: d.digg_count, comments: d.comment_count, shares: d.share_count },
        duration: d.duration,
        cover: fix(d.cover), origin_cover: fix(d.origin_cover),
        video_sd: fix(d.play), video_hd: fix(d.hdplay), audio: fix(d.music),
        no_watermark: !!d.play,
      });
    } catch (e) { res.status(502).json({ ok: false, error: 'TikTok scrape failed: ' + e.message }) }
  });

  v1.get('/tiktok/download', async (req, res) => {
    const u = safeUrl(T(req, 'url'));
    if (!u || !/tiktok\.com/.test(u)) return res.status(400).json({ ok: false, error: 'Missing/bad TikTok ?url=' });
    try {
      const j = await J('https://www.tikwm.com/api/?url=' + encodeURIComponent(u) + '&hd=1', 60000);
      if (j.code !== 0 || !j.data?.play) throw new Error('no video');
      const v = j.data.hdplay || j.data.play;
      const r = await fetch(v.startsWith('//') ? 'https:' + v : v, { headers: UA_B, signal: AbortSignal.timeout(60000) });
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > 80e6) throw new Error('file too large');
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Disposition', 'attachment; filename="tiktok.mp4"');
      return res.send(buf);
    } catch (e) { res.status(502).json({ ok: false, error: e.message }) }
  });

  // ═══ TWITTER / X (full metadata + all media — upgrades /download/twitter) ═══
  v1.get('/twitter', async (req, res) => {
    const u = safeUrl(T(req, 'url'));
    if (!u || !/twitter\.com|x\.com/.test(u)) return res.status(400).json({ ok: false, error: 'Missing/bad X/Twitter ?url=' });
    try {
      const m = u.match(/(?:twitter\.com|x\.com)\/(\w+)\/status\/(\d+)/);
      if (!m) return res.status(400).json({ ok: false, error: 'Could not parse tweet URL' });
      const j = await J('https://api.fxtwitter.com/' + m[1] + '/status/' + m[2], 30000);
      const t = j?.tweet;
      if (!t) return res.status(404).json({ ok: false, error: 'Tweet not found or deleted' });
      const media = (t.media?.all || []).map(x => ({ type: x.type, url: x.url, thumbnail: x.thumbnailUrl || null }));
      const vids = (t.media?.videos || []).map(x => ({ type: 'video', url: x.url, format: x.format || null }));
      ok(res, {
        platform: 'twitter', id: t.id, text: (t.text || '').slice(0, 280),
        author: t.author ? { name: t.author.name, username: t.author.screen_name, avatar: t.author.avatar_url } : null,
        created: t.created_at || null, likes: t.likes || null, retweets: t.retweets || null, replies: t.replies || null,
        media_count: media.length + vids.length,
        media: vids.length ? vids : media,
        best_video: vids[0]?.url || (t.media?.videos?.[0]?.url) || null,
        source: 'fxtwitter',
      });
    } catch (e) { res.status(502).json({ ok: false, error: 'Twitter scrape failed: ' + e.message }) }
  });

  // ═══ FACEBOOK (full: title + thumb + multiple qualities — upgrades /download/facebook) ═══
  v1.get('/facebook', async (req, res) => {
    const u = safeUrl(T(req, 'url'));
    if (!u || !/facebook\.com|fb\.watch/.test(u)) return res.status(400).json({ ok: false, error: 'Missing/bad Facebook ?url=' });
    try {
      // normalize any FB URL to /watch/?v=<id> form (that's what Omegatech accepts)
      const vid = u.match(/(?:watch\/?\?v=|reel\/)(\d{8,})/)?.[1] || (u.match(/\/(\d{8,})(?:\?|\/|$)/) || [])[1];
      const target = vid ? 'https://www.facebook.com/watch/?v=' + vid : u;
      const j = await J('https://api.omegatech.app/api/download/Facebook?action=resolve&url=' + encodeURIComponent(target), 45000);
      const d = j?.data;
      if (!d?.directUrl) throw new Error('no media — video may be private');
      ok(res, {
        platform: 'facebook', title: d.title || null, thumbnail: d.thumbnail || null,
        resolution: d.resolution || null, download_url: d.directUrl,
      });
    } catch (e) { res.status(502).json({ ok: false, error: 'Facebook scrape failed: ' + e.message }) }
  });

  // ═══ YOUTUBE (multi-quality — Omegatech backend) ═══
  v1.get('/youtube', async (req, res) => {
    const u = safeUrl(T(req, 'url'));
    if (!u || !/youtu\.be|youtube\.com/.test(u)) return res.status(400).json({ ok: false, error: 'Missing/bad YouTube ?url=' });
    const quality = (T(req, 'quality') || '').trim();
    try {
      let api = 'https://api.omegatech.app/api/download/youtube?action=download&url=' + encodeURIComponent(u);
      if (quality) api += '&quality=' + encodeURIComponent(quality);
      const j = await J(api, 60000);
      const d = j?.data;
      if (!d?.url) throw new Error('no stream returned');
      ok(res, {
        platform: 'youtube', video_id: d.id || null, title: d.title || null,
        requested_quality: quality || 'default', sizeMB: d.sizeMB || null,
        type: d.type || null, download_url: d.url,
      });
    } catch (e) { res.status(502).json({ ok: false, error: 'YouTube scrape failed: ' + e.message }) }
  });

  v1.get('/youtube/search', async (req, res) => {
    const q = T(req, 'q');
    if (!q) return res.status(400).json({ ok: false, error: 'Missing ?q= search term' });
    try {
      const h = H && H.httpGet
        ? await H.httpGet('https://inv.nadeko.net/search?q=' + encodeURIComponent(q), 25000, UA_B)
        : await (await fetch('https://inv.nadeko.net/search?q=' + encodeURIComponent(q), { headers: UA_B, signal: AbortSignal.timeout(25000) })).text();
      const cards = h.split('<a tabindex="-1" href="/watch?v=').slice(1);
      const results = []; const seen = new Set();
      for (const c of cards) {
        const vid = c.slice(0, 11);
        if (seen.has(vid)) continue; seen.add(vid);
        const t = c.match(new RegExp('<a href="/watch\?v=' + vid + '">\s*<p[^>]*>(.*?)</p>', 's'))
          || c.match(/<p dir="auto">([^<]{5,})<\/p>/);
        const dur = c.match('<p class="length">([^<]+)</p>');
        const clean = x => x ? x.replace(/<[^>]+>/g, '').trim() : null;
        results.push({ videoId: vid, url: 'https://youtube.com/watch?v=' + vid, title: clean(t?.[1]), duration: dur?.[1] || null });
        if (results.length >= 15) break;
      }
      ok(res, { query: q, count: results.length, results });
    } catch (e) { res.status(502).json({ ok: false, error: 'YouTube search failed: ' + e.message }) }
  });
}
