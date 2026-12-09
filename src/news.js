// news.js — LUMINA: local (Nigeria) + international news with images, from RSS feeds
import { execFile } from 'node:child_process';

export function addNews(v1, H) {
  const { ok, T } = H;

  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

  const fetchFeed = (url, t = 25000) => new Promise((resolve, reject) => {
    execFile('curl', ['-s', '-L', '--max-time', String(Math.round(t / 1000)), '-A', UA, url], { maxBuffer: 10e6 }, (err, out) => {
      if (err) return reject(err); resolve(String(out));
    });
  });

  const ogImage = (url, t = 12000) => new Promise(resolve => {
    execFile('curl', ['-s', '-L', '--max-time', String(Math.round(t / 1000)), '-A', UA, url], { maxBuffer: 3e6 }, (err, out) => {
      if (err) return resolve(null);
      const m = /property="og:image" content="([^"]+)"/.exec(String(out)) || /content="([^"]+)" property="og:image"/.exec(String(out));
      resolve(m ? m[1] : null);
    });
  });
  const cdata = s => (s || '').replace(/^<!\[CDATA\[/, '').replace(/\]\]>$/, '').trim();
  const esc = s => (s || '').replace(/&#8217;|&rsquo;/g, "'").replace(/&#821[01];|&ndash;|&#[0-9]+;/g, m => /&#8211;|&ndash;/.test(m) ? '–' : '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
  const stripTags = s => esc((s || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');

  const firstImg = (item) => {
    const candidates = [
      /<media:content[^>]+url="([^"]+)"[^>]*medium="image"/.exec(item),
      /<media:thumbnail[^>]+url="([^"]+)"[^>]*width="(\d{3,})"/.exec(item),
      /<media:thumbnail[^>]+url="([^"]+)"/.exec(item),
      /<media:content[^>]+url="([^"]+)"[^>]*type="image[^"]*"/.exec(item),
      /<enclosure[^>]+url="([^"]+)"[^>]*type="image[^"]*"/.exec(item),
      /<enclosure[^>]+url="([^"]+)"/.exec(item),
      /<img[^>]+src="([^"]+)"/.exec(item),
    ];
    for (const c of candidates) if (c && c[1] && !/\.gif$|pixel|spacer|punch-logo|logo_aje|logo\./i.test(c[1])) return c[1];
    return null;
  };

  const parseRss = (xml, source) => {
    const items = [];
    for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
      const it = m[1];
      const title = cdata((/<title>([\s\S]*?)<\/title>/.exec(it) || [])[1]);
      if (!title) continue;
      const linkM = /&lt;link&gt;([^&]+)&lt;|<link>([\s\S]*?)<\/link>/.exec(it) || /&lt;guid[^&]*&gt;([^&]+)&lt;|<guid[^>]*>([\s\S]*?)<\/guid>/.exec(it) || [];
      const link = (linkM[1] || linkM[2] || '').trim();
      const desc = stripTags(cdata((/<description>([\s\S]*?)<\/description>/.exec(it) || [])[1]));
      const pub = (/<pubDate>([\s\S]*?)<\/pubDate>/.exec(it) || /&lt;pubDate&gt;([^&]+)&lt;/.exec(it) || [])[1] || null;
      let ts = null;
      if (pub) { const d = new Date(pub); ts = isNaN(d) ? pub : d.toISOString() }
      items.push({
        title: esc(title), source, url: link,
        description: desc.slice(0, 300), published: ts,
        image: firstImg(it),
      });
    }
    return items.filter(x => x.url);
  };

  const SOURCES = {
    // ── Nigeria (local) ──
    punch: { url: 'https://punchng.com/feed/', name: 'The Punch', region: 'nigeria' },
    vanguard: { url: 'https://www.vanguardngr.com/feed/', name: 'Vanguard', region: 'nigeria' },
    channels: { url: 'https://www.channelstv.com/feed/', name: 'Channels TV', region: 'nigeria' },
    // ── International ──
    bbc: { url: 'https://feeds.bbci.co.uk/news/rss.xml', name: 'BBC News', region: 'international' },
    sky: { url: 'https://feeds.skynews.com/feeds/rss/home.xml', name: 'Sky News', region: 'international' },
    latimes: { url: 'https://www.latimes.com/world-nation/rss2.0.xml', name: 'LA Times World', region: 'international' },
    france24: { url: 'https://www.france24.com/en/rss', name: 'France 24', region: 'international' },
    abc: { url: 'https://abcnews.go.com/abcnews/topstories', name: 'ABC News (US)', region: 'international' },
    nypost: { url: 'https://nypost.com/feed/', name: 'NY Post', region: 'international' },
  };

  const getOne = async (key) => {
    const s = SOURCES[key];
    const xml = await fetchFeed(s.url);
    const items = parseRss(xml, s.name);
    const missing = items.filter(a => !a.image).slice(0, 15);
    await Promise.all(missing.map(async a => { a.image = await ogImage(a.url) }));
    return items;
  };

  // one endpoint per source
  for (const [key, s] of Object.entries(SOURCES)) {
    v1.get(`/news/${key}`, async (req, res) => { try {
      const items = await getOne(key);
      ok(res, { endpoint: `news/${key}`, source: s.name, region: s.region, count: items.length, articles: items.slice(0, 25), note: 'all articles include image where available' });
    } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });
  }

  // combined: everything
  v1.get('/news/all', async (req, res) => { try {
    const region = T(req, 'region');
    const keys = Object.keys(SOURCES).filter(k => !region || SOURCES[k].region === region);
    const settled = await Promise.allSettled(keys.map(getOne));
    const articles = [];
    settled.forEach((r, i) => { if (r.status === 'fulfilled') articles.push(...r.value.slice(0, 15)) });
    articles.sort((a, b) => (b.published || '').localeCompare(a.published || ''));
    ok(res, { endpoint: 'news/all', region: region || 'all', sources: keys.length, count: articles.length, articles: articles.slice(0, 80), note: 'all articles include image where available' });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/news/nigeria', async (req, res) => { try {
    const settled = await Promise.allSettled(['punch', 'vanguard', 'channels'].map(getOne));
    const articles = [];
    settled.forEach(r => { if (r.status === 'fulfilled') articles.push(...r.value) });
    articles.sort((a, b) => (b.published || '').localeCompare(a.published || ''));
    ok(res, { endpoint: 'news/nigeria', count: articles.length, articles: articles.slice(0, 60) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/news/world', async (req, res) => { try {
    const settled = await Promise.allSettled(['bbc', 'sky', 'latimes', 'france24', 'abc', 'nypost'].map(getOne));
    const articles = [];
    settled.forEach(r => { if (r.status === 'fulfilled') articles.push(...r.value.slice(0, 15)) });
    articles.sort((a, b) => (b.published || '').localeCompare(a.published || ''));
    ok(res, { endpoint: 'news/world', count: articles.length, articles: articles.slice(0, 80) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  // search across all feeds
  v1.get('/news/search', async (req, res) => { try {
    const q = (T(req, 'q') || '').toLowerCase();
    if (!q) return res.status(400).json({ ok: false, error: 'Missing ?q=' });
    const region = T(req, 'region');
    const keys = Object.keys(SOURCES).filter(k => !region || SOURCES[k].region === region);
    const settled = await Promise.allSettled(keys.map(getOne));
    const articles = [];
    settled.forEach(r => { if (r.status === 'fulfilled') articles.push(...r.value) });
    const hits = articles.filter(a => a.title.toLowerCase().includes(q) || a.description.toLowerCase().includes(q));
    ok(res, { endpoint: 'news/search', query: T(req, 'q'), count: hits.length, articles: hits.slice(0, 40) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });
}
