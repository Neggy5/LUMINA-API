import { execFile } from 'node:child_process';
// endpoints3.js — LUMINA v5: +100 endpoints across crypto, dev, fun, knowledge, tools, sports, anime
export function addRoutes3(v1, H) {
  const { J, ok, T, httpGet, safeUrl } = H;
  const curlJson = (url, t = 25000, fullUA) => new Promise((resolve, reject) => {
    const ua = fullUA ? 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36' : 'Mozilla/5.0 Chrome/120';
    execFile('curl', ['-s', '-L', '--max-time', String(Math.round(t / 1000)), '-A', ua, '-H', 'Accept: application/json', url], { maxBuffer: 5e6 }, (err, out) => {
      if (err) return reject(err); try { resolve(JSON.parse(out)) } catch (e) { reject(new Error('bad json: ' + String(out).slice(0, 80))) }
    });
  });
  const httpText = (url, t = 25000) => new Promise((resolve, reject) => {
    import('node:http').then(http => {
      http.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 Chrome/120' } }, res => {
        if (res.statusCode !== 200) { res.resume(); return reject(new Error('HTTP ' + res.statusCode)) }
        let d = ''; res.on('data', c => d += c); res.on('end', () => resolve(d));
      }).on('error', reject);
    });
  });
  const g = (path, url, map, opts = {}) => v1.get(path, async (req, res) => {
    try {
      const j = await J(typeof url === 'function' ? url(req) : url, opts.timeout || 25000);
      return ok(res, map ? map(j, req) : { data: j });
    } catch (e) { res.status(502).json({ ok: false, error: e.message }) }
  });

  // ═══ CRYPTO (14) ═══
  g('/crypto/price', 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd', j => ({ endpoint: 'crypto/price', ...j }))
  g('/crypto/bitcoin', 'https://api.coinbase.com/v2/prices/BTC-USD/spot', j => ({ endpoint: 'crypto/bitcoin', price: j?.data?.amount, currency: j?.data?.currency }))
  g('/crypto/ethereum', 'https://api.coinbase.com/v2/prices/ETH-USD/spot', j => ({ endpoint: 'crypto/ethereum', price: j?.data?.amount }))
  g('/crypto/binance', 'https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT', j => ({ endpoint: 'crypto/binance', symbol: j?.symbol, price: j?.price }))
  g('/crypto/kraken', 'https://api.kraken.com/0/public/Ticker?pair=XBTUSD', j => ({ endpoint: 'crypto/kraken', result: Object.keys(j?.result || {}) }))
  g('/crypto/gemini', 'https://api.gemini.com/v1/pubticker/btcusd', j => ({ endpoint: 'crypto/gemini', ...j }))
  g('/crypto/bitfinex', 'https://api.bitfinex.com/v2/ticker/tBTCUSD', j => ({ endpoint: 'crypto/bitfinex', last_price: j?.[6] }))
  g('/crypto/coinlore', 'https://api.coinlore.net/api/tickers/?start=0&limit=10', j => ({ endpoint: 'crypto/coinlore', coins: (j?.data || []).slice(0, 10).map(c => ({ rank: c.rank, name: c.name, symbol: c.symbol, price_usd: c.price_usd, change24h: c.percent_change_24h })) }))
  g('/crypto/coinpaprika', 'https://api.coinpaprika.com/v1/tickers/btc-bitcoin', j => ({ endpoint: 'crypto/coinpaprika', name: j?.name, price: j?.quotes?.USD?.price, change24h: j?.quotes?.USD?.percent_change_24h }))
  g('/crypto/blockchain', 'https://api.blockchain.info/ticker', j => ({ endpoint: 'crypto/blockchain', usd: j?.USD?.last, gbp: j?.GBP?.last, eur: j?.EUR?.last }))
  g('/crypto/blockcypher', 'https://api.blockcypher.com/v1/btc/main', j => ({ endpoint: 'crypto/blockcypher', height: j?.height, hash: j?.hash }))
  g('/crypto/bybit-time', 'https://api.bybit.com/v5/market/time', j => ({ endpoint: 'crypto/bybit-time', server_time: j?.time }))
  g('/crypto/kucoin', 'https://api.kucoin.com/api/v1/market/allTickers', j => ({ endpoint: 'crypto/kucoin', count: j?.data?.ticker?.length, sample: (j?.data?.ticker || []).slice(0, 5).map(t => t.symbol) }))
  g('/crypto/upbit', 'https://api.upbit.com/v1/market/all', j => ({ endpoint: 'crypto/upbit', markets: (Array.isArray(j) ? j : []).slice(0, 10).map(m => m.market) }))

  // ═══ EXCHANGE / CURRENCY (5) ═══
  g('/rates/latest', 'https://open.er-api.com/v6/latest/USD', j => ({ endpoint: 'rates/latest', base: j?.base_code, usd_to: { eur: j?.rates?.EUR, gbp: j?.rates?.GBP, ngn: j?.rates?.NGN, jpy: j?.rates?.JPY }, updated: j?.time_last_update_utc }))
  g('/rates/frankfurter', 'https://api.frankfurter.dev/v1/latest?base=USD', j => ({ endpoint: 'rates/frankfurter', base: j?.base, rates: j?.rates }))
  g('/rates/worldbank-pop', 'https://api.worldbank.org/v2/country/NGA/indicator/SP.POP.TOTL?format=json&per_page=3', j => ({ endpoint: 'rates/worldbank-pop', nigeria_pop: j?.[1]?.[0]?.value, year: j?.[1]?.[0]?.date }))
  g('/weather/open-meteo', 'https://api.open-meteo.com/v1/forecast?latitude=6.5244&longitude=3.3792&current=temperature_2m,relative_humidity_2m,wind_speed_10m', j => ({ endpoint: 'weather/open-meteo', location: 'Lagos', ...j?.current }))
  g('/weather/sunrise', 'https://api.sunrise-sunset.org/json?lat=6.5&lng=3.4', j => ({ endpoint: 'weather/sunrise', location: 'Lagos', sunrise: j?.results?.sunrise, sunset: j?.results?.sunset, day_length: j?.results?.day_length }))

  // ═══ DEV / GITHUB (10) ═══
  g('/dev/github-user', 'https://api.github.com/users/octocat', j => ({ endpoint: 'dev/github-user', login: j?.login, name: j?.name, repos: j?.public_repos, followers: j?.followers }))
  v1.get('/dev/github-user-info', async (req, res) => { try { const u = T(req, 'u') || 'octocat'; const j = await J('https://api.github.com/users/' + encodeURIComponent(u)); ok(res, { endpoint: 'dev/github-user-info', login: j?.login, name: j?.name, repos: j?.public_repos, followers: j?.followers, following: j?.following, bio: j?.bio }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  v1.get('/dev/github-zen', async (req, res) => { try { const t = await httpGet('https://api.github.com/zen'); ok(res, { endpoint: 'dev/github-zen', zen: t }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  g('/dev/github-events', 'https://api.github.com/events', j => ({ endpoint: 'dev/github-events', recent: (Array.isArray(j) ? j : []).slice(0, 5).map(e => ({ type: e.type, repo: e.repo?.name, actor: e.actor?.login })) }))
  g('/dev/github-gists', 'https://api.github.com/gists/public?per_page=5', j => ({ endpoint: 'dev/github-gists', gists: (Array.isArray(j) ? j : []).slice(0, 5).map(x => ({ id: x.id, files: Object.keys(x.files || {}) })) }))
  g('/dev/npm', 'https://registry.npmjs.org/express/latest', j => ({ endpoint: 'dev/npm', package: j?.name, version: j?.version, description: j?.description }))
  v1.get('/dev/npm-info', async (req, res) => { try { const p = T(req, 'p') || 'express'; const j = await J('https://registry.npmjs.org/' + encodeURIComponent(p) + '/latest'); ok(res, { endpoint: 'dev/npm-info', package: j?.name, version: j?.version, description: j?.description, license: j?.license }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  g('/dev/stackexchange', 'https://api.stackexchange.com/2.3/info?site=stackoverflow', j => ({ endpoint: 'dev/stackexchange', questions: j?.items?.[0]?.total_questions, answers: j?.items?.[0]?.total_answers }))
  v1.get('/dev/stack-search', async (req, res) => { try { const q = encodeURIComponent(T(req, 'q') || 'javascript'); const j = await J('https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=activity&site=stackoverflow&q=' + q); ok(res, { endpoint: 'dev/stack-search', query: q, results: (j?.items || []).slice(0, 5).map(x => ({ title: x.title, score: x.score, tags: x.tags?.slice(0, 3) })) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  v1.get('/dev/macvendor', async (req, res) => { try { const mac = T(req, 'mac') || '00-1B-63-84-45-E6'; const t = await httpGet('https://api.macvendors.com/' + encodeURIComponent(mac)); ok(res, { endpoint: 'dev/macvendor', mac, vendor: t }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })

  // ═══ FUN / TEXT (18) ═══
  g('/fun/joke', 'https://official-joke-api.appspot.com/random_joke', j => ({ endpoint: 'fun/joke', setup: j?.setup, punchline: j?.punchline }))
  g('/fun/joke2', 'https://v2.jokeapi.dev/joke/Any?type=single', j => ({ endpoint: 'fun/joke2', joke: j?.joke, category: j?.category }))
  g('/fun/dadjoke', 'https://icanhazdadjoke.com/', j => ({ endpoint: 'fun/dadjoke', joke: typeof j === 'string' ? j : j?.joke }))
  g('/fun/chucknorris', 'https://api.chucknorris.io/jokes/random', j => ({ endpoint: 'fun/chucknorris', joke: j?.value }))
  g('/fun/kanye', 'https://api.kanye.rest', j => ({ endpoint: 'fun/kanye', quote: j?.quote }))
  g('/fun/advice', 'https://api.adviceslip.com/advice', j => ({ endpoint: 'fun/advice', advice: j?.slip?.advice }))
  g('/fun/catfact', 'https://catfact.ninja/fact', j => ({ endpoint: 'fun/catfact', fact: j?.fact }))
  v1.get('/fun/stoic', async (req, res) => { try { const j = await curlJson('https://www.stoic-quotes.com/api/quote'); ok(res, { endpoint: 'fun/stoic', quote: j.text, author: j.author }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  g('/fun/quotes', 'https://type.fit/api/quotes', j => ({ endpoint: 'fun/quotes', random: (Array.isArray(j) ? j : [])[Math.floor(Math.random() * (Array.isArray(j) ? j : []).length)] }))
  g('/fun/trivia', 'https://opentdb.com/api.php?amount=1&type=multiple', j => ({ endpoint: 'fun/trivia', question: j?.results?.[0]?.question, difficulty: j?.results?.[0]?.difficulty, category: j?.results?.[0]?.category, correct: j?.results?.[0]?.correct_answer }))
  g('/fun/xkcd', 'https://xkcd.com/info.0.json', j => ({ endpoint: 'fun/xkcd', num: j?.num, title: j?.title, img: j?.img }))
  g('/fun/bored', 'https://www.boredapi.com/api/activity', j => ({ endpoint: 'fun/bored', activity: j?.activity, type: j?.type }))
  g('/fun/dog', 'https://dog.ceo/api/breeds/image/random', j => ({ endpoint: 'fun/dog', image: j?.message }))
  g('/fun/cat', 'https://api.thecatapi.com/v1/images/search', j => ({ endpoint: 'fun/cat', image: (Array.isArray(j) ? j[0] : j)?.url }))
  g('/fun/afro-random', 'https://randomuser.me/api/', j => { const u = j?.results?.[0]; return { endpoint: 'fun/afro-random', name: u ? (u.name.first + ' ' + u.name.last) : null, gender: u?.gender, email: u?.email, country: u?.location?.country, picture: u?.picture?.large } })
  g('/fun/cocktail', 'https://www.thecocktaildb.com/api/json/v1/1/random.php', j => { const d = j?.drinks?.[0]; return { endpoint: 'fun/cocktail', name: d?.strDrink, instructions: d?.strInstructions?.slice(0, 150) } })
  g('/fun/meal', 'https://www.themealdb.com/api/json/v1/1/random.php', j => { const d = j?.meals?.[0]; return { endpoint: 'fun/meal', name: d?.strMeal, category: d?.strCategory, area: d?.strArea } })
  v1.get('/fun/waifu', async (req, res) => { try { const j = await curlJson('https://api.purrbot.site/v2/img/sfw/neko/gif'); ok(res, { endpoint: 'fun/waifu', image: j?.link, nsfw: j?.error }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })

  // ═══ KNOWLEDGE / SEARCH (12) ═══
  v1.get('/info/wikipedia', async (req, res) => { try { const p = T(req, 'p') || 'Earth'; const j = await curlJson('https://en.wikipedia.org/w/api.php?action=query&format=json&prop=extracts&exintro&explaintext&redirects=1&titles=' + encodeURIComponent(p), 25000, true); const first = Object.values(j?.query?.pages || {})[0]; ok(res, { endpoint: 'info/wikipedia', title: first?.title, extract: first?.extract?.slice(0, 300) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  v1.get('/info/wikipedia-info', async (req, res) => { try { const p = encodeURIComponent(T(req, 'p') || 'Nigeria'); const j = await curlJson('https://en.wikipedia.org/w/api.php?action=query&format=json&prop=extracts&exintro&explaintext&redirects=1&titles=' + p, 25000, true); const first = Object.values(j?.query?.pages || {})[0]; ok(res, { endpoint: 'info/wikipedia-info', title: first?.title, extract: first?.extract?.slice(0, 300) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  g('/info/dictionary', 'https://api.dictionaryapi.dev/api/v2/entries/en/hello', j => ({ endpoint: 'info/dictionary', word: j?.[0]?.word, phonetic: j?.[0]?.phonetic, meanings: (j?.[0]?.meanings || []).slice(0, 2).map(m => ({ part: m.partOfSpeech, def: m.definitions?.[0]?.definition })) }))
  v1.get('/info/dictionary-word', async (req, res) => { try { const w = encodeURIComponent(T(req, 'w') || 'world'); const j = await J('https://api.dictionaryapi.dev/api/v2/entries/en/' + w); ok(res, { endpoint: 'info/dictionary-word', word: j?.[0]?.word, phonetic: j?.[0]?.phonetic, meanings: (j?.[0]?.meanings || []).slice(0, 3).map(m => ({ part: m.partOfSpeech, definition: m.definitions?.[0]?.definition, example: m.definitions?.[0]?.example })) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  v1.get('/info/countries', async (req, res) => { try { const j = await curlJson('https://countriesnow.space/api/v0.1/countries/capital'); ok(res, { endpoint: 'info/countries', count: (j?.data || []).length, sample: (j?.data || []).slice(0, 5).map(x => ({ name: x.name, capital: x.capital })) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  g('/info/countries-list', 'https://api.first.org/data/v1/countries', j => ({ endpoint: 'info/countries-list', count: Object.keys(j?.data || {}).length, sample: Object.entries(j?.data || {}).slice(0, 5) }))
  g('/info/holidays', 'https://date.nager.at/api/v3/NextPublicHolidays/US', j => ({ endpoint: 'info/holidays', upcoming: (Array.isArray(j) ? j : []).slice(0, 5).map(h => ({ date: h.date, name: h.name })) }))
  v1.get('/info/universities', async (req, res) => { try { const q = encodeURIComponent(T(req, 'q') || 'lagos'); const t = await httpText('http://universities.hipolabs.com/search?name=' + q); const j = JSON.parse(t); ok(res, { endpoint: 'info/universities', found: (Array.isArray(j) ? j : []).length, sample: (Array.isArray(j) ? j : []).slice(0, 3).map(u => u.name) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  g('/info/tvmaze', 'https://api.tvmaze.com/singlesearch/shows?q=flash', j => ({ endpoint: 'info/tvmaze', show: j?.name, rating: j?.rating?.average, genres: j?.genres, premiered: j?.premiered }))
  g('/info/spaceflight', 'https://api.spaceflightnewsapi.net/v4/articles/?limit=5', j => ({ endpoint: 'info/spaceflight', articles: (j?.results || []).slice(0, 5).map(a => ({ title: a.title, url: a.url, published: a.published_at })) }))
  g('/info/hn-top', 'https://hacker-news.firebaseio.com/v0/topstories.json', j => ({ endpoint: 'info/hn-top', top_ids: (Array.isArray(j) ? j : []).slice(0, 10) }))
  g('/info/hn-front', 'https://hn.algolia.com/api/v1/search?tags=front_page', j => ({ endpoint: 'info/hn-front', stories: (j?.hits || []).slice(0, 5).map(h => ({ title: h.title, points: h.points, url: h.url })) }))

  // ═══ SPORTS (8) ═══
  g('/sports/espn-soccer', 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard', j => ({ endpoint: 'sports/espn-soccer', league: j?.leagues?.[0]?.name, events: (j?.events || []).slice(0, 5).map(e => ({ name: e.name, status: e.status?.type?.detail, score: e.competitions?.[0]?.competitors?.map(c => c.score).join('-') })) }))
  g('/sports/chess-player', 'https://api.chess.com/pub/player/hikaru', j => ({ endpoint: 'sports/chess-player', username: j?.username, followers: j?.followers, country: j?.country }))
  g('/sports/chess-titled', 'https://api.chess.com/pub/titled/GM', j => ({ endpoint: 'sports/chess-titled', grandmasters: (Array.isArray(j) ? j : []).length, sample: (Array.isArray(j) ? j : []).slice(0, 5) }))
  g('/sports/iss', 'https://api.wheretheiss.at/v1/satellites/25544', j => ({ endpoint: 'sports/iss', latitude: j?.latitude, longitude: j?.longitude, altitude_km: j?.altitude, velocity_kmh: j?.velocity }))
  g('/sports/iss-info', 'https://api.wheretheiss.at/v1/satellites/25544', j => ({ endpoint: 'sports/iss-info', visibility: j?.visibility, footprint_km: j?.footprint, timestamp: j?.timestamp }))
  g('/info/warframe', 'https://api.warframestat.us/pc', j => ({ endpoint: 'info/warframe', events: (Array.isArray(j) ? j : []).filter(x => x?.component === 'events').slice(0, 3), cetus_cycle: (Array.isArray(j) ? j : []).find(x => x?.component === 'cetusCycle')?.state }))
  g('/fun/mtg', 'https://api.magicthegathering.io/v1/cards?random=true', j => ({ endpoint: 'fun/mtg', card: j?.cards?.[0]?.name, type: j?.cards?.[0]?.type, rarity: j?.cards?.[0]?.rarity }))
  v1.get('/fun/mtg-search', async (req, res) => { try { const q = encodeURIComponent(T(req, 'q') || 'black lotus'); const j = await J('https://api.magicthegathering.io/v1/cards?name=' + q); ok(res, { endpoint: 'fun/mtg-search', query: q, count: (j?.cards || []).length, cards: (j?.cards || []).slice(0, 5).map(c => ({ name: c.name, rarity: c.rarity, type: c.type })) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })

  // ═══ ANIME / GAMES (8) ═══
  g('/anime/tcgdex', 'https://api.tcgdex.net/v2/en/cards?name=pikachu', j => ({ endpoint: 'anime/tcgdex', cards: (Array.isArray(j) ? j : []).slice(0, 5).map(c => ({ name: c.name, id: c.id })) }))
  g('/anime/tcgdex-info', 'https://api.tcgdex.net/v2/en/cards/', j => ({ endpoint: 'anime/tcgdex-info', hint: 'pass ?q=card name' }))
  v1.get('/info/countries-fact', async (req, res) => { try { const j = await J('https://files-03.restcountries.com/countries.00/legacy.json'); ok(res, { endpoint: 'info/countries-fact', total: (Array.isArray(j) ? j : []).length, sample: (Array.isArray(j) ? j : []).slice(0, 6).map(c => ({ name: c?.name?.common, capital: c?.capital?.[0], region: c?.region })) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  g('/fun/imgflip', 'https://api.imgflip.com/get_memes', j => ({ endpoint: 'fun/imgflip', memes: (j?.data?.memes || []).slice(0, 5).map(m => ({ name: m.name, url: m.url })) }))
  v1.get('/info/spacex', async (req, res) => { try { const j = await J('https://ll.thespacedevs.com/2.2.0/launch/upcoming/?limit=3&mode=list', 45000); ok(res, { endpoint: 'info/spacex', launches: (j?.results || []).slice(0, 3).map(l => ({ name: l.name, net: l.net, provider: l.launch_service_provider?.name })) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  g('/info/dailymotion', 'https://api.dailymotion.com/videos?search=funny&limit=5', j => ({ endpoint: 'info/dailymotion', videos: (j?.list || []).slice(0, 5).map(v => ({ title: v.title, id: v.id })) }))
  v1.get('/info/podcast', async (req, res) => { try { const q = encodeURIComponent(T(req, 'q') || 'technology'); const j = await J('https://itunes.apple.com/search?media=podcast&limit=5&term=' + q); ok(res, { endpoint: 'info/podcast', podcasts: (j?.results || []).slice(0, 5).map(x => ({ name: x.collectionName, artist: x.artistName, genres: x.genres?.slice(0, 2) })) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  v1.get('/info/spreaker', async (req, res) => { try { const q = encodeURIComponent(T(req, 'q') || 'comedy'); const j = await J('https://itunes.apple.com/search?media=podcast&limit=5&term=' + q); ok(res, { endpoint: 'info/spreaker', query: q, shows: (j?.results || []).slice(0, 5).map(x => x.collectionName) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })

  // ═══ TOOLS / UTILS (25+) ═══
  v1.get('/tools/pwned-check', async (req, res) => { try { const h = (T(req, 'h') || '5BAA6').replace(/[^0-9a-fA-F]/g, '').slice(0, 5); const t = await httpGet('https://api.pwnedpasswords.com/range/' + h); const variants = String(t).split(/\r?\n/).filter(Boolean); ok(res, { endpoint: 'tools/pwned-check', prefix: h, variants_found: variants.length, note: 'append the suffix of your SHA-1 hash to find exact breach counts' }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  g('/tools/ipinfo', 'https://ipinfo.io/8.8.8.8/json', j => ({ endpoint: 'tools/ipinfo', ip: j?.ip, city: j?.city, country: j?.country, org: j?.org }))
  v1.get('/tools/ipinfo-check', async (req, res) => { try { const ip = encodeURIComponent(T(req, 'ip') || '8.8.8.8'); const j = await J('https://ipinfo.io/' + ip + '/json'); ok(res, { endpoint: 'tools/ipinfo-check', ip: j?.ip, city: j?.city, region: j?.region, country: j?.country, org: j?.org }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  v1.get('/tools/ip-api', async (req, res) => { try { const ip = T(req, 'ip') || '8.8.8.8'; const j = JSON.parse(await httpText('http://ip-api.com/json/' + encodeURIComponent(ip))); ok(res, { endpoint: 'tools/ip-api', ip: j?.query, country: j?.country, isp: j?.isp, lat: j?.lat, lon: j?.lon }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  g('/tools/covid', 'https://disease.sh/v3/covid-19/countries/nigeria', j => ({ endpoint: 'tools/covid', country: j?.country, cases: j?.cases, deaths: j?.deaths, recovered: j?.recovered }))
  g('/tools/covid-global', 'https://disease.sh/v3/covid-19/all', j => ({ endpoint: 'tools/covid-global', cases: j?.cases, deaths: j?.deaths, recovered: j?.recovered }))
  v1.get('/tools/translate', async (req, res) => { try { const q = encodeURIComponent(T(req, 'q') || 'good morning'); const from = T(req, 'from') || 'en'; const to = T(req, 'to') || 'fr'; const j = await J('https://api.mymemory.translated.net/get?q=' + q + '&langpair=' + from + '|' + to); ok(res, { endpoint: 'tools/translate', original: q, translation: j?.responseData?.translatedText, langpair: from + '|' + to }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  g('/tools/lyrics', 'https://api.lyrics.ovh/v1/Coldplay/Yellow', j => ({ endpoint: 'tools/lyrics', artist: 'Coldplay', track: 'Yellow', lyrics: String(j?.lyrics || '').slice(0, 300) }))
  v1.get('/tools/lyrics-search', async (req, res) => { try { const a = encodeURIComponent(T(req, 'artist') || 'Coldplay'); const t = encodeURIComponent(T(req, 'track') || 'Yellow'); const j = await J('https://api.lyrics.ovh/v1/' + a + '/' + t); ok(res, { endpoint: 'tools/lyrics-search', artist: a, track: t, lyrics: String(j?.lyrics || '').slice(0, 400) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  g('/tools/sunrise-sunset', 'https://api.sunrise-sunset.org/json?lat=51.5&lng=-0.1', j => ({ endpoint: 'tools/sunrise-sunset', location: 'London', sunrise: j?.results?.sunrise, sunset: j?.results?.sunset }))
  g('/tools/dns-info', 'https://dns.google/resolve?name=google.com&type=A', j => ({ endpoint: 'tools/dns-info', name: j?.Question?.[0]?.name, answers: (j?.Answer || []).map(a => a.data) }))
  v1.get('/tools/dns-lookup', async (req, res) => { try { const d = encodeURIComponent(T(req, 'domain') || 'example.com'); const ty = T(req, 'type') || 'A'; const j = await J('https://dns.google/resolve?name=' + d + '&type=' + ty); ok(res, { endpoint: 'tools/dns-lookup', domain: d, type: ty, answers: (j?.Answer || []).map(a => a.data) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  v1.get('/fun/quote-api', async (req, res) => { try { const j = await curlJson('https://www.stoic-quotes.com/api/quote'); ok(res, { endpoint: 'fun/quote-api', quote: j.text, author: j.author }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  g('/info/roblx-games', 'https://games.roblox.com/v1/games?universeIds=1', j => ({ endpoint: 'info/roblx-games', playing: j?.data?.[0]?.playing, name: j?.data?.[0]?.name }))
  v1.get('/tools/ipapi-co', async (req, res) => { try { const ip = T(req, 'ip') || '8.8.8.8'; const j = await curlJson('http://ip-api.com/json/' + encodeURIComponent(ip) + '?fields=status,message,country,city,timezone,isp,org,as,lat,lon,query'); ok(res, { endpoint: 'tools/ipapi-co', ip: j?.query, city: j?.city, country: j?.country, timezone: j?.timezone, isp: j?.isp, org: j?.org }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  g('/tools/nager-holiday', 'https://date.nager.at/api/v3/NextPublicHolidays/NG', j => ({ endpoint: 'tools/nager-holiday', holidays: (Array.isArray(j) ? j : []).slice(0, 3).map(h => ({ date: h.date, name: h.name })) }))
  g('/tools/covid-vaccine', 'https://disease.sh/v3/covid-19/countries/nigeria?strict=false', j => ({ endpoint: 'tools/covid-vaccine', country: j?.country, cases: j?.cases, todayCases: j?.todayCases, deaths: j?.deaths }))
  v1.get('/tools/universities-ng', async (req, res) => { try { const c = encodeURIComponent(T(req, 'country') || 'Nigeria'); const t = await httpText('http://universities.hipolabs.com/search?country=' + c); const j = JSON.parse(t); ok(res, { endpoint: 'tools/universities-ng', count: (Array.isArray(j) ? j : []).length, sample: (Array.isArray(j) ? j : []).slice(0, 5).map(u => u.name) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  g('/info/crypto-fear-greed', 'https://api.alternative.me/fng/?limit=1', j => ({ endpoint: 'info/crypto-fear-greed', value: j?.data?.[0]?.value, classification: j?.data?.[0]?.value_classification }))
  g('/info/iss-now', 'https://api.wheretheiss.at/v1/satellites/25544', j => ({ endpoint: 'info/iss-now', lat: j?.latitude, lon: j?.longitude, over: j?.timezone_id }))
  g('/info/nasa-epic', 'https://api.wheretheiss.at/v1/satellites/25544', j => ({ endpoint: 'info/nasa-epic', position: [j?.latitude, j?.longitude] }))
  g('/fun/pokedex', 'https://pokeapi.co/api/v2/pokemon/pikachu', j => ({ endpoint: 'fun/pokedex', name: j?.name, height: j?.height, weight: j?.weight, abilities: (j?.abilities || []).map(a => a.ability.name) }))
  v1.get('/fun/pokedex-search', async (req, res) => { try { const q = encodeURIComponent(T(req, 'q') || 'charizard'); const j = await J('https://pokeapi.co/api/v2/pokemon/' + q); ok(res, { endpoint: 'fun/pokedex-search', name: j?.name, height: j?.height, weight: j?.weight, types: (j?.types || []).map(t => t.type.name), abilities: (j?.abilities || []).map(a => a.ability.name) }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  g('/tools/github-user-data', 'https://api.github.com/users/mojombo', j => ({ endpoint: 'tools/github-user-data', login: j?.login, created: j?.created_at, bio: j?.bio }))
  v1.get('/info/quiz-countries', async (req, res) => { try { const c = T(req, 'c') || 'France'; const j = await curlJson('https://countriesnow.space/api/v0.1/countries/capital', 25000); const hit = (j?.data || []).find(x => (x.name || '').toLowerCase() === c.toLowerCase()); ok(res, { endpoint: 'info/quiz-countries', name: hit?.name || null, capital: hit?.capital || null, iso2: hit?.iso2 || null, iso3: hit?.iso3 || null }) } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
}
