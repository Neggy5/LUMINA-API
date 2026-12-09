// megapack2.js - LUMINA v5.8 pack: 82 new endpoints (weather, crypto, entertainment, knowledge, tools, animals)
// All upstreams probed live from this VPS 2026-11-02. Route builder mirrors megapack.js conventions.
import { execFile } from 'node:child_process';

let __req = null
const req = new Proxy({}, { get: (t, k) => __req ? __req[k] : undefined, has: (t, k) => __req ? k in __req : false })

function curlJ(args, t = 20000) {
  return new Promise((resolve, reject) => {
    execFile('curl', ['-sL', '--max-time', String(Math.round(t / 1000)), '-A', 'Mozilla/5.0 Chrome/131', ...args],
      { maxBuffer: 3e7 }, (err, out) => {
        if (err) return reject(err)
        try { resolve(JSON.parse(out)) } catch (e) { reject(new Error('bad json from upstream')) }
      })
  })
}

export function addMega2(v1, H) {
  const { ok, T, J } = H
  const g = (route, url, xform, t = 20000) => v1.get(route, async (realReq, res) => { try {
    __req = realReq
    const built = typeof url === 'function' ? url(req) : url
    if (!built) return res.status(400).json({ ok: false, error: 'missing required query parameter(s)' })
    const raw = built.startsWith('curl:') ? await curlJ(['-g', built.slice(5)], t) : await J(built, t)
    const out = typeof xform === 'function' ? xform(raw, req) : { data: raw }
    __req = null
    return ok(res, out)
  } catch (e) { __req = null; res.status(502).json({ ok: false, error: e.message }) } })
  const q = s => encodeURIComponent(s)
  const Q = k => (req.query && req.query[k]) || null

  // ============ WEATHER & EARTH (6) ============
  g('/m2/weather', () => {
    const lat = Q('lat') || '9.07', lon = Q('lon') || '7.49'
    return `curl:https://api.open-meteo.com/v1/forecast?latitude=${q(lat)}&longitude=${q(lon)}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code`
  }, r => ({ location: { lat: r.latitude, lon: r.longitude }, current: r.current }))
  g('/m2/weather/search', () => Q('city') ? `curl:https://geocoding-api.open-meteo.com/v1/search?name=${q(Q('city'))}&count=5` : null,
    r => (r.results || []).map(c => ({ name: c.name, country: c.country, lat: c.latitude, lon: c.longitude, timezone: c.timezone })))
  g('/m2/air-quality', () => {
    const lat = Q('lat') || '6.5', lon = Q('lon') || '3.3'
    return `curl:https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${q(lat)}&longitude=${q(lon)}&current=european_aqi,pm2_5,pm10`
  }, r => ({ coords: { lat: r.latitude, lon: r.longitude }, current: r.current }))
  g('/m2/marine', () => {
    const lat = Q('lat') || '6.5', lon = Q('lon') || '3.4'
    return `curl:https://marine-api.open-meteo.com/v1/marine?latitude=${q(lat)}&longitude=${q(lon)}&current=wave_height,sea_surface_temperature`
  }, r => ({ coords: { lat: r.latitude, lon: r.longitude }, current: r.current }))
  g('/m2/astro-forecast', () => {
    const lat = Q('lat') || '9.07', lon = Q('lon') || '7.49'
    return `curl:https://www.7timer.info/bin/astro.php?lon=${q(lon)}&lat=${q(lat)}&unit=metric&output=json`
  }, r => ({ product: r.product, init: r.init, series: (r.dataseries || []).slice(0, 7) }))
  g('/m2/space-weather', 'curl:https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json',
    r => Array.isArray(r) ? { latest: r[r.length - 1], columns: r[0] } : { data: r })

  // ============ CRYPTO & FINANCE (10) ============
  g('/m2/crypto/price', () => {
    const ids = Q('ids') || 'bitcoin', vs = Q('vs') || 'usd'
    return `curl:https://api.coingecko.com/api/v3/simple/price?ids=${q(ids)}&vs_currencies=${q(vs)}`
  })
  g('/m2/crypto/trending', 'curl:https://api.coingecko.com/api/v3/search/trending',
    r => ({ coins: (r.coins || []).slice(0, 7).map(c => ({ name: c.item.name, symbol: c.item.symbol, rank: c.item.market_cap_rank })) }))
  g('/m2/crypto/global', 'curl:https://api.coingecko.com/api/v3/global', r => r.data)
  g('/m2/crypto/fear-greed', 'curl:https://api.alternative.me/fng/?limit=1', r => r.data && r.data[0])
  g('/m2/crypto/blockchain-ticker', 'curl:https://blockchain.info/ticker',
    r => ({ usd: r.USD, eur: r.EUR, gbp: r.GBP }))
  g('/m2/binance/price', () => {
    const s = (Q('symbol') || 'BTCUSDT').toUpperCase()
    return `curl:https://api.binance.com/api/v3/ticker/price?symbol=${q(s)}`
  })
  g('/m2/binance/stats', () => {
    const s = (Q('symbol') || 'ETHUSDT').toUpperCase()
    return `curl:https://api.binance.com/api/v3/ticker/24hr?symbol=${q(s)}`
  }, r => ({ symbol: r.symbol, price: r.lastPrice, change24h: r.priceChangePercent, high: r.highPrice, low: r.lowPrice, volume: r.volume }))
  g('/m2/coinbase/spot', () => {
    const pair = (Q('pair') || 'BTC-USD').toUpperCase()
    return `curl:https://api.coinbase.com/v2/prices/${q(pair)}/spot`
  }, r => r.data)
  g('/m2/fx/rates', () => {
    const base = (Q('base') || 'USD').toUpperCase()
    return `curl:https://open.er-api.com/v6/latest/${q(base)}`
  }, r => ({ base: r.base_code, date: r.time_last_update_utc, rates: Object.fromEntries(Object.entries(r.rates || {}).filter(([k]) => ['USD','EUR','GBP','NGN','KES','ZAR','GHS','JPY','CNY','INR','CAD','AUD','BRL','BTC'].includes(k))) }))
  g('/m2/fx/convert', () => {
    const from = (Q('from') || 'USD').toUpperCase(), to = (Q('to') || 'NGN').toUpperCase()
    return `curl:https://open.er-api.com/v6/latest/${q(from)}`
  }, (r, req) => {
    const to = (req.query && req.query.to || 'NGN').toUpperCase()
    const amt = parseFloat(req.query && req.query.amount || '1') || 1
    const rate = (r.rates || {})[to]
    return rate ? { from: r.base_code, to, amount: amt, rate, result: amt * rate } : { error: `unsupported target ${to}` }
  })

  // ============ KNOWLEDGE & WORDS (9) ============
  g('/m2/dictionary', () => Q('word') ? `curl:https://api.dictionaryapi.dev/api/v2/entries/en/${q(Q('word'))}` : null,
    r => { const e = r[0]; return { word: e.word, phonetic: e.phonetic, meanings: (e.meanings || []).map(m => ({ part: m.partOfSpeech, defs: (m.definitions || []).slice(0, 2).map(d => d.definition) })) } })
  g('/m2/synonyms', () => Q('word') ? `curl:https://api.datamuse.com/words?rel_syn=${q(Q('word'))}` : null,
    r => r.slice(0, 10).map(w => w.word))
  g('/m2/rhymes', () => Q('word') ? `curl:https://api.datamuse.com/words?rel_rhy=${q(Q('word'))}` : null,
    r => r.slice(0, 10).map(w => w.word))
  g('/m2/books/search', () => Q('q') ? `curl:https://openlibrary.org/search.json?q=${q(Q('q'))}&limit=5` : null,
    r => (r.docs || []).map(b => ({ title: b.title, author: (b.author_name || [])[0], year: b.first_publish_year, key: b.key })))
  g('/m2/books/subject', () => Q('subject') ? `curl:https://openlibrary.org/subjects/${q(Q('subject'))}.json?limit=5` : null,
    r => (r.works || []).map(w => ({ title: w.title, authors: (w.authors || []).map(a => a.name) })))
  g('/m2/wiki/summary', () => Q('topic') ? `curl:https://en.wikipedia.org/api/rest_v1/page/summary/${q(Q('topic'))}` : null,
    r => ({ title: r.title, extract: r.extract, url: r.content_urls && r.content_urls.desktop && r.content_urls.desktop.page }))
  g('/m2/wiki/random', 'curl:https://en.wikipedia.org/api/rest_v1/page/random/summary',
    r => ({ title: r.title, extract: r.extract, url: r.content_urls && r.content_urls.desktop && r.content_urls.desktop.page }))
  g('/m2/trivia', () => {
    const n = Q('amount') || '1', cat = Q('category') || ''
    return `curl:https://opentdb.com/api.php?amount=${q(n)}${cat ? `&category=${q(cat)}` : ''}`
  }, r => (r.results || []).map(t => ({ q: t.question, answer: t.correct_answer, difficulty: t.difficulty, category: t.category })))
  g('/m2/trivia/categories', 'curl:https://opentdb.com/api_category.php', r => r.trivia_categories)

  // ============ SPACE (7) ============
  g('/m2/space/apod', 'curl:https://api.nasa.gov/planetary/apod?api_key=DEMO_KEY',
    r => ({ date: r.date, title: r.title, explanation: r.explanation, image: r.url, media: r.media_type }))
  g('/m2/space/neo', 'curl:https://api.nasa.gov/neo/rest/v1/feed?api_key=DEMO_KEY',
    r => ({ count: r.element_count, objects: Object.entries(r.near_earth_objects || {}).flatMap(([d, list]) => (list || []).slice(0, 3).map(o => ({ name: o.name, diameter_m: Math.round(o.estimated_diameter && o.estimated_diameter.meters && o.estimated_diameter.meters.estimated_diameter_max || 0), hazardous: o.is_potentially_hazardous_asteroid, close: d })) ) }))
  g('/m2/space/iss', 'curl:http://api.open-notify.org/iss-now.json',
    r => ({ latitude: r.iss_position.latitude, longitude: r.iss_position.longitude }))
  g('/m2/space/crew', 'curl:http://api.open-notify.org/astros.json',
    r => ({ people_in_space: r.number, people: (r.people || []).map(p => ({ name: p.name, craft: p.craft })) }))
  g('/m2/space/launches', 'curl:https://ll.thespacedevs.com/2.2.0/launch/upcoming/?limit=5&mode=list',
    r => (r.results || []).map(l => ({ name: l.name, provider: l.launch_service_provider && l.launch_service_provider.name, net: l.net, status: l.status && l.status.abbrev })))
  g('/m2/space/epic', 'curl:https://epic.gsfc.nasa.gov/api/natural',
    r => (Array.isArray(r) ? r.slice(0, 3) : []).map(i => ({ date: i.date, caption: i.caption, image: `https://epic.gsfc.nasa.gov/archive/natural/${i.date.slice(0,10).replaceAll('-','/')}/png/${i.image}.png` })))
  g('/m2/space/xkcd', 'curl:https://xkcd.com/info.0.json',
    r => ({ num: r.num, title: r.title, img: r.img, alt: r.alt }))

  // ============ ENTERTAINMENT & MEDIA (10) ============
  g('/m2/anime/top', () => `curl:https://api.jikan.moe/v4/top/anime?limit=5`,
    r => (r.data || []).map(a => ({ title: a.title, score: a.score, year: a.year, type: a.type })))
  g('/m2/anime/search', () => Q('q') ? `curl:https://api.jikan.moe/v4/anime?q=${q(Q('q'))}&limit=5` : null,
    r => (r.data || []).map(a => ({ title: a.title, score: a.score, year: a.year, episodes: a.episodes })))
  g('/m2/manga/search', () => Q('q') ? `curl:https://api.jikan.moe/v4/manga?q=${q(Q('q'))}&limit=5` : null,
    r => (r.data || []).map(m => ({ title: m.title, score: m.score, volumes: m.volumes })))
  g('/m2/tv/schedule', () => {
    const d = Q('date') || new Date().toISOString().slice(0, 10), c = Q('country') || 'US'
    return `curl:https://api.tvmaze.com/schedule?country=${q(c)}&date=${q(d)}`
  }, r => (Array.isArray(r) ? r.slice(0, 10) : []).map(e => ({ show: e.show && e.show.name, name: e.name, airtime: e.airtime, season: e.season, number: e.number })))
  g('/m2/tv/search', () => Q('q') ? `curl:https://api.tvmaze.com/search/shows?q=${q(Q('q'))}` : null,
    r => (Array.isArray(r) ? r : []).slice(0, 5).map(x => ({ name: x.show && x.show.name, rating: x.show && x.show.rating && x.show.rating.average, premiered: x.show && x.show.premiered })))
  g('/m2/games/free', () => {
    const p = Q('platform') || ''
    return `curl:https://www.freetogame.com/api/games${p ? `?platform=${q(p)}` : ''}`
  }, r => (Array.isArray(r) ? r : []).slice(0, 10).map(gm => ({ title: gm.title, genre: gm.genre, platform: gm.platform, publisher: gm.publisher })))
  g('/m2/games/deals', 'curl:https://www.cheapshark.com/api/1.0/deals?pageSize=10&sortBy=Savings',
    r => (Array.isArray(r) ? r : []).map(d => ({ title: d.title, normal: d.normalPrice, sale: d.salePrice, savings: Math.round(d.savings) + '%', store: d.storeID })))
  g('/m2/minecraft/status', () => Q('server') ? `curl:https://api.mcsrvstat.us/3/${q(Q('server'))}` : null,
    r => ({ online: r.online, players: r.players, version: r.version, motd: r.motd }))
  g('/m2/music/lyrics', () => (Q('artist') && Q('track')) ? `curl:https://api.lyrics.ovh/v1/${q(Q('artist'))}/${q(Q('track'))}` : null,
    r => ({ lyrics: (r.lyrics || '').slice(0, 1500) }))
  g('/m2/music/artist', () => Q('q') ? `curl:https://musicbrainz.org/ws/2/artist/?query=${q(Q('q'))}&fmt=json&limit=3` : null,
    r => (r.artists || []).map(a => ({ name: a.name, type: a.type, country: a.country, score: a.score })))

  // ============ FOOD, HEALTH & DISEASE (5) ============
  g('/m2/food/product', () => Q('barcode') ? `curl:https://world.openfoodfacts.org/api/v2/product/${q(Q('barcode'))}.json` : null,
    r => { const p = r.product || {}; return { name: p.product_name, brand: p.brands, ingredients: p.ingredients_text, nutriscore: p.nutriscore_grade, sugars: p.nutriments && p.nutriments.sugars_100g, kcal: p.nutriments && p.nutriments['energy-kcal_100g'] } })
  g('/m2/drink/cocktail', () => Q('name') ? `curl:https://www.thecocktaildb.com/api/json/v1/1/search.php?s=${q(Q('name'))}` : null,
    r => (r.drinks || []).slice(0, 5).map(d => ({ name: d.strDrink, glass: d.strGlass, category: d.strCategory, instructions: d.strInstructions && d.strInstructions.slice(0, 200) })))
  g('/m2/covid/country', () => Q('country') ? `curl:https://disease.sh/v3/covid-19/countries/${q(Q('country'))}` : null,
    r => ({ country: r.country, cases: r.cases, deaths: r.deaths, recovered: r.recovered, updated: r.updated }))
  g('/m2/covid/top', 'curl:https://disease.sh/v3/covid-19/countries?sort=cases&allowNull=true',
    r => (Array.isArray(r) ? r.slice(0, 10) : []).map(c => ({ country: c.country, cases: c.cases, deaths: c.deaths })))
  g('/m2/holidays', () => {
    const c = (Q('country') || 'NG').toUpperCase()
    return `curl:https://date.nager.at/api/v3/NextPublicHolidays/${q(c)}`
  }, r => (Array.isArray(r) ? r.slice(0, 5) : []).map(h => ({ date: h.date, name: h.name, local: h.localName })))

  // ============ RANDOM & FUN (11) ============
  g('/m2/advice', 'curl:https://api.adviceslip.com/advice', r => ({ id: r.slip && r.slip.id, advice: r.slip && r.slip.advice }))
  g('/m2/joke/any', 'curl:https://v2.jokeapi.dev/joke/Any',
    r => r.type === 'single' ? { joke: r.joke } : { setup: r.setup, punchline: r.delivery })
  g('/m2/joke/programming', 'curl:https://v2.jokeapi.dev/joke/Programming',
    r => r.type === 'single' ? { joke: r.joke } : { setup: r.setup, punchline: r.delivery })
  g('/m2/joke/chuck', 'curl:https://api.chucknorris.io/jokes/random', r => ({ joke: r.value }))
  g('/m2/joke/general', 'curl:https://official-joke-api.appspot.com/random_joke',
    r => ({ setup: r.setup, punchline: r.punchline, type: r.type }))
  g('/m2/joke/programming2', 'curl:https://official-joke-api.appspot.com/jokes/programming/random',
    r => Array.isArray(r) && r[0] ? { setup: r[0].setup, punchline: r[0].punchline } : {})
  g('/m2/quote/zen', 'curl:https://zenquotes.io/api/random', r => Array.isArray(r) && r[0] ? { quote: r[0].q, author: r[0].a } : {})
  g('/m2/quote/kanye', 'curl:https://api.kanye.rest', r => ({ quote: r.quote }))
  g('/m2/quote/breakingbad', 'curl:https://dummyjson.com/quotes/random', r => ({ quote: r.quote, author: r.author }))
  g('/m2/fact/useless', 'curl:https://uselessfacts.jsph.pl/api/v2/facts/random', r => ({ text: r.text }))
  g('/m2/fact/cat', 'curl:https://meowfacts.herokuapp.com/', r => Array.isArray(r.data) ? { fact: r.data[0] } : {})

  // ============ ANIMALS (8) ============
  const animal = (route, kind) => g(route, `curl:https://some-random-api.com/animal/${kind}`,
    r => ({ image: r.image, fact: r.fact }))
  animal('/m2/animal/panda', 'panda')
  animal('/m2/animal/redpanda', 'red_panda')
  animal('/m2/animal/koala', 'koala')
  animal('/m2/animal/bird', 'birb')
  animal('/m2/animal/raccoon', 'raccoon')
  animal('/m2/animal/kangaroo', 'kangaroo')
  g('/m2/animal/dog', 'curl:https://dog.ceo/api/breeds/image/random', r => ({ image: r.message }))
  g('/m2/animal/dog-breeds', 'curl:https://dog.ceo/api/breeds/list/all', r => ({ breeds: Object.keys(r.message || {}) }))

  // ============ DEVELOPER & WEB (10) ============
  g('/m2/dev/github-top', () => {
    const lang = Q('lang') || ''
    return `curl:https://api.github.com/search/repositories?q=stars:>50000${lang ? `+language:${q(lang)}` : ''}&sort=stars&order=desc&per_page=5`
  }, r => (r.items || []).map(x => ({ name: x.full_name, stars: x.stargazers_count, lang: x.language, desc: x.description && x.description.slice(0, 100) })))
  g('/m2/dev/github-emojis', 'curl:https://api.github.com/emojis', r => ({ count: Object.keys(r).length, sample: Object.entries(r).slice(0, 5).map(([k, v]) => ({ name: k, url: v })) }))
  g('/m2/dev/hn/top', 'curl:https://hacker-news.firebaseio.com/v0/topstories.json', r => ({ ids: (Array.isArray(r) ? r : []).slice(0, 10) }))
  g('/m2/dev/hn/item', () => Q('id') ? `curl:https://hacker-news.firebaseio.com/v0/item/${q(Q('id'))}.json` : null,
    r => ({ by: r.by, title: r.title, score: r.score, url: r.url, comments: r.descendants }))
  g('/m2/dev/devto', 'curl:https://dev.to/api/articles?per_page=5',
    r => (Array.isArray(r) ? r : []).map(a => ({ title: a.title, author: a.user && a.user.username, reactions: a.positive_reactions_count, url: a.url })))
  g('/m2/dev/npm-search', () => Q('q') ? `curl:https://registry.npmjs.org/-/v1/search?text=${q(Q('q'))}&size=5` : null,
    r => (r.objects || []).map(o => ({ name: o.package.name, desc: o.package.description, version: o.package.version })))
  g('/m2/dev/ip-lookup', () => {
    const ip = Q('ip') || ''
    if (!ip) return null
    return `curl:http://ip-api.com/json/${q(ip)}`
  }, r => ({ country: r.country, city: r.city, isp: r.isp, org: r.org, timezone: r.timezone }))
  v1.get('/m2/dev/qr', async (rq, res) => { const text = rq.query.text; if (!text) return res.status(400).json({ ok: false, error: 'missing ?text=' })
    return ok(res, { qr: 'https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=' + encodeURIComponent(text), format: 'png', size: '300x300' }) })
  g('/m2/dev/flags', 'curl:https://flagcdn.com/en/codes.json', r => ({ count: Object.keys(r).length, codes: Object.keys(r).slice(0, 20) }))

  // ============ USER & IDENTITY (6) ============
  g('/m2/user/random', 'curl:https://randomuser.me/api/',
    r => { const u = (r.results || [])[0] || {}; return { name: `${u.name && u.name.first} ${u.name && u.name.last}`, gender: u.gender, email: u.email, location: u.location && `${u.location.city}, ${u.location.country}`, picture: u.picture && u.picture.large } })
  g('/m2/user/gender', () => Q('name') ? `curl:https://api.genderize.io?name=${q(Q('name'))}` : null,
    r => ({ name: r.name, gender: r.gender, probability: r.probability }))
  g('/m2/user/nationality', () => Q('name') ? `curl:https://api.nationalize.io?name=${q(Q('name'))}` : null,
    r => ({ name: r.name, countries: (r.country || []).slice(0, 3).map(c => ({ code: c.country_id, probability: c.probability })) }))
  g('/m2/geo/countries-name', () => Q('name') ? `curl:https://countriesnow.space/api/v0.1/countries/population/q?country=${q(Q('name'))}` : null,
    r => ({ country: r.data && r.data.country, code: r.data && r.data.iso3, population: r.data && r.data.populationCounts && r.data.populationCounts[0] }))
  g('/m2/geo/cities', () => Q('country') ? `curl:https://countriesnow.space/api/v0.1/countries/cities/q?country=${q(Q('country'))}` : null,
    r => ({ country: Q('country'), cities: r.data }))
  g('/m2/geo/universities', () => {
    const c = Q('country') || 'Nigeria'
    return `curl:http://universities.hipolabs.com/search?country=${q(c)}`
  }, r => (Array.isArray(r) ? r : []).slice(0, 10).map(u => ({ name: u.name, domain: (u.domains || [])[0], web: (u.web_pages || [])[0] })))
  // ============ EXTRA (7) ============
  const curlText = (url, t = 20000) => new Promise((resolve, reject) => {
    execFile('curl', ['-sL', '--max-time', String(Math.round(t / 1000)), '-A', 'Mozilla/5.0 Chrome/131', url],
      { maxBuffer: 3e7 }, (err, out) => err ? reject(err) : resolve(out))
  })
  const rssParse = (raw, n = 5) => (raw.match(/<item>[\s\S]*?<\/item>/g) || []).slice(0, n).map(i => {
    const pick = re => { const m = i.match(re); return m ? m[1].replace('<![CDATA[', '').replace(']]>', '').replace(/\s+/g, ' ').trim() : '' }
    return { title: pick(/<title>([\s\S]*?)<\/title>/), link: pick(/<link>([\s\S]*?)<\/link>/) }
  })
  v1.get('/m2/news/bbc', async (rq, res) => { try { return ok(res, { source: 'BBC World', items: rssParse(await curlText('https://feeds.bbci.co.uk/news/world/rss.xml')) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  v1.get('/m2/news/npr', async (rq, res) => { try { return ok(res, { source: 'NPR', items: rssParse(await curlText('https://feeds.npr.org/1001/rss.xml')) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  g('/m2/music/deezer-search', () => Q('q') ? `curl:https://api.deezer.com/search?q=${q(Q('q'))}&limit=5` : null,
    r => (r.data || []).map(t => ({ title: t.title, artist: t.artist && t.artist.name, album: t.album && t.album.title, preview: t.preview })))
  g('/m2/time/world', () => {
    const tz = Q('tz') || 'Africa/Lagos'
    return `curl:https://timeapi.io/api/Time/current/zone?timeZone=${q(tz)}`
  }, r => ({ timezone: r.timeZone, datetime: r.dateTime, date: r.date, day_of_week: r.dayOfWeek, time: r.time }))
  g('/m2/history/onthisday', 'curl:https://history.muffinlabs.com/date',
    r => ({ date: r.date, events: ((r.data && r.data.Events) || []).slice(0, 5).map(e => ({ year: e.year, text: e.text && e.text.slice(0, 150) })) }))
  g('/m2/quote/qotd', 'curl:https://favqs.com/api/qotd',
    r => ({ quote: r.quote && r.quote.body, author: r.quote && r.quote.author }))
  g('/m2/crypto/coin-detail', () => {
    const id = Q('id') || 'bitcoin'
    return `curl:https://api.coingecko.com/api/v3/coins/${q(id)}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false`
  }, r => ({ name: r.name, symbol: r.symbol, price_usd: r.market_data && r.market_data.current_price && r.market_data.current_price.usd, change24h: r.market_data && r.market_data.price_change_percentage_24h, market_cap: r.market_data && r.market_data.market_cap && r.market_data.market_cap.usd, rank: r.market_cap_rank }))
}
