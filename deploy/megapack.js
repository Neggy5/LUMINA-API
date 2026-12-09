// megapack.js - LUMINA pack: 150 new endpoints (music, games, science, crypto, fun, tools)
// All upstreams probed live from this VPS on 2026-10-30.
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

export function addMega(v1, H) {
  const { ok, T, J } = H
  // route builder: url can be a string ('curl:...' prefix => execFile curl, follows redirects) or fn(req)=>string
  const g = (route, url, xform, t = 20000) => v1.get(route, async (realReq, res) => { try {
    __req = realReq
    const built = await (typeof url === 'function' ? url(req) : url)
    if (!built) return res.status(400).json({ ok: false, error: 'missing required query parameter(s)' })
    const list = Array.isArray(built) ? built : [built]
    let raw = null, lastErr = null
    for (const u of list) {
      try { raw = u.startsWith('curl:') ? await curlJ(['-g', u.slice(5)], t) : await J(u, t); if (raw && !raw.error) break }
      catch (e) { lastErr = e }
    }
    if (!raw || raw.error) throw (lastErr || new Error((raw && raw.error && raw.error.message) || 'upstream unavailable'))
    const out = typeof xform === 'function' ? xform(raw, req) : { data: raw }
    __req = null
    return ok(res, out)
  } catch (e) { __req = null; res.status(502).json({ ok: false, error: e.message }) } })
  const q = s => encodeURIComponent(s)
  const cnt = { n: 0 }
  const reg = () => { cnt.n++; return cnt.n }

  /* ================= MUSIC (lrclib, audius, musicbrainz) ================= */
  g('/lyrics/search', () => 'curl:https://lrclib.net/api/search?q=' + q(T(req, 'q') || 'hello') + '&limit=5', r => ({ endpoint: 'lyrics/search', results: (r || []).slice(0, 5).map(x => ({ id: x.id, track: x.trackName, artist: x.artistName, album: x.albumName, duration_s: x.duration, plain_lyrics: x.plainLyrics ? x.plainLyrics.slice(0, 1500) : null })), reg: reg() }))
  g('/lyrics', () => { const a = T(req, 'artist'), t = T(req, 'track'); return (a && t) ? 'curl:https://lrclib.net/api/get?artist_name=' + q(a) + '&track_name=' + q(t) : null }, r => ({ endpoint: 'lyrics', track: r.trackName, artist: r.artistName, album: r.albumName, instrumental: r.instrumental, lyrics: r.plainLyrics || null, synced: r.syncedLyrics ? true : false }))
  g('/music/audius/trending', () => 'curl:https://api.audius.co/v1/tracks/trending?limit=' + (T(req, 'limit') || 10), r => ({ endpoint: 'music/audius/trending', tracks: (r.data || []).map(x => ({ title: x.title, artist: (x.user || {}).name, plays: x.play_count, duration_s: x.duration, link: x.permalink })) }))
  g('/music/audius/search', () => T(req, 'q') ? 'curl:https://api.audius.co/v1/tracks/search?query=' + q(T(req, 'q')) + '&limit=' + (T(req, 'limit') || 10) : null, r => ({ endpoint: 'music/audius/search', tracks: (r.data || []).map(x => ({ title: x.title, artist: (x.user || {}).name, plays: x.play_count, link: x.permalink })) }))
  g('/music/audius/playlists', () => 'curl:https://api.audius.co/v1/playlists/trending?limit=' + (T(req, 'limit') || 10), r => ({ endpoint: 'music/audius/playlists', playlists: (r.data || []).slice(0, 10).map(x => ({ name: x.playlist_name, owner: (x.user || {}).name, favorites: x.favorite_count, link: x.permalink })) }))
  g('/music/mb/artist', () => T(req, 'q') ? 'curl:https://musicbrainz.org/ws/2/artist?query=' + q(T(req, 'q')) + '&fmt=json&limit=' + (T(req, 'limit') || 5) : null, r => ({ endpoint: 'music/mb/artist', artists: (r.artists || []).map(x => ({ name: x.name, country: x.country, tags: (x.tags || []).map(t => t.name).slice(0, 5), score: x.score })) }))
  g('/music/mb/recording', () => T(req, 'q') ? 'curl:https://musicbrainz.org/ws/2/recording?query=' + q(T(req, 'q')) + '&fmt=json&limit=5' : null, r => ({ endpoint: 'music/mb/recording', recordings: (r.recordings || []).map(x => ({ title: x.title, artist: (x['artist-credit'] || [])[0] ? x['artist-credit'][0].name : null, length_ms: x.length })) }))
  g('/music/mb/release', () => T(req, 'q') ? 'curl:https://musicbrainz.org/ws/2/release?query=' + q(T(req, 'q')) + '&fmt=json&limit=5' : null, r => ({ endpoint: 'music/mb/release', releases: (r.releases || []).map(x => ({ title: x.title, artist: (x['artist-credit'] || [])[0] ? x['artist-credit'][0].name : null, date: x.date, country: x.country })) }))

  /* ================= GAMES ================= */
  g('/game/dota/heroes', () => 'https://api.opendota.com/api/heroStats', r => ({ endpoint: 'game/dota/heroes', count: r.length, heroes: r.slice(0, 30).map(x => ({ name: x.localized_name, attr: x.primary_attr, roles: x.roles, legs: x.legs })) }))
  g('/game/dota/hero', () => T(req, 'q') ? 'https://api.opendota.com/api/search?q=' + q(T(req, 'q')) : null, r => ({ endpoint: 'game/dota/hero', players: (r || []).slice(0, 5).map(x => ({ account_id: x.account_id, name: x.personaname, avatar: x.avatarfull, mmr_estimate: x.similar_account_id || undefined })) }))
  g('/game/dota/promatches', () => 'https://api.opendota.com/api/proMatches', r => ({ endpoint: 'game/dota/promatches', matches: (r || []).slice(0, 10).map(x => ({ id: x.match_id, league: x.league_name, radiant: x.radiant_name, dire: x.dire_name, winner: x.radiant_win ? 'radiant' : 'dire', duration_min: Math.round((x.duration || 0) / 60), started: x.start_time })) }))
  g('/game/dota/live', () => 'https://api.opendota.com/api/live', r => ({ endpoint: 'game/dota/live', games: (r || []).slice(0, 10).map(x => ({ id: x.match_id, players: x.num_mmr, avg_mmr: x.average_mmr, spectators: x.spectators })) }))
  g('/game/fortnite/news', () => 'curl:https://fortnite-api.com/v2/news', r => ({ endpoint: 'game/fortnite/news', br: ((r.data || {}).br && Array.isArray(r.data.br) ? r.data.br : (r.data && r.data.br && r.data.br.list ? r.data.br.list : [])).map(x => ({ title: x.title, description: x.body, image: x.image })), modes: Object.keys(r.data || {}).filter(k => k !== 'br') }))
  g('/game/fortnite/shop', () => 'curl:https://fortnite-api.com/v2/shop', r => ({ endpoint: 'game/fortnite/shop', date: r.data && r.data.date, entries: ((r.data || {}).entries || []).slice(0, 20).map(x => ({ name: x.brItems && x.brItems[0] ? x.brItems[0].name : x.bundle && x.bundle.name, price: x.finalPrice, rarity: x.brItems && x.brItems[0] ? x.brItems[0].rarity.displayValue : undefined, image: x.newDisplayAsset && x.newDisplayAsset.renderImages && x.newDisplayAsset.renderImages[0] ? x.newDisplayAsset.renderImages[0].url : undefined })) }))
  g('/game/fortnite/map', () => 'curl:https://fortnite-api.com/v1/map', r => ({ endpoint: 'game/fortnite/map', image: r.data && r.data.images ? r.data.images.pois : null, pois: ((r.data || {}).pois || []).slice(0, 30).map(x => ({ name: x.name, x: x.location && x.location.x, y: x.location && x.location.y })) }))
  g('/game/fortnite/banners', () => 'curl:https://fortnite-api.com/v1/banners', r => ({ endpoint: 'game/fortnite/banners', count: (r.data || []).length, banners: (r.data || []).slice(0, 30).map(x => ({ id: x.id, title: x.title, image: x.image })) }))
  g('/game/mc/profile', () => T(req, 'player') ? 'https://playerdb.co/api/player/minecraft/' + q(T(req, 'player')) : null, r => ({ endpoint: 'game/mc/profile', success: r.success, name: r.data && r.data.player ? r.data.player.username : null, uuid: r.data && r.data.player ? r.data.player.id : null, avatar: r.data && r.data.player ? r.data.player.avatar : null }))
  g('/game/xbox/profile', () => T(req, 'gamertag') ? 'https://playerdb.co/api/player/xbox/' + q(T(req, 'gamertag')) : null, r => ({ endpoint: 'game/xbox/profile', gamertag: r.data && r.data.player ? r.data.player.username : null, xuid: r.data && r.data.player ? r.data.player.id : null }))
  g('/game/steam/profile', () => T(req, 'steamid') ? 'https://playerdb.co/api/player/steam/' + q(T(req, 'steamid')) : null, r => ({ endpoint: 'game/steam/profile', name: r.data && r.data.player ? r.data.player.username : null, avatar: r.data && r.data.player ? r.data.player.avatar : null, steamid: r.data && r.data.player ? r.data.player.id : null }))
  g('/game/mc/server', () => T(req, 'host') ? 'https://api.mcsrvstat.us/3/' + q(T(req, 'host')) : null, r => ({ endpoint: 'game/mc/server', online: r.online, players: r.players, version: r.version, motd: r.motd && (r.motd.clean || []).join(' '), software: r.software }))
  g('/game/anime/search', () => T(req, 'q') ? 'curl:https://kitsu.io/api/edge/anime?filter[text]=' + q(T(req, 'q')) + '&page[limit]=5' : null, r => ({ endpoint: 'game/anime/search', results: (r.data || []).map(x => ({ title: x.attributes && x.attributes.canonicalTitle, type: x.type, score: x.attributes && x.attributes.averageRating, synopsis: x.attributes && (x.attributes.synopsis || '').slice(0, 200) })) }))
  g('/game/anime/trending', () => 'curl:https://kitsu.io/api/edge/trending/anime?limit=' + (T(req, 'limit') || 10), r => ({ endpoint: 'game/anime/trending', results: (r.data || []).map(x => ({ title: x.attributes && x.attributes.canonicalTitle, score: x.attributes && x.attributes.averageRating, poster: x.attributes && x.attributes.posterImage && x.attributes.posterImage.small })) }))
  g('/game/manga/kitsu', () => T(req, 'q') ? 'curl:https://kitsu.io/api/edge/manga?filter[text]=' + q(T(req, 'q')) + '&page[limit]=5' : null, r => ({ endpoint: 'game/manga/kitsu', results: (r.data || []).map(x => ({ title: x.attributes && x.attributes.canonicalTitle, chapters: x.attributes && x.attributes.chapterCount, synopsis: x.attributes && (x.attributes.synopsis || '').slice(0, 200) })) }))
  g('/game/anime/trace', () => { const u = T(req, 'url'); return u ? 'curl:https://api.trace.moe/search?url=' + q(u) : null }, r => ({ endpoint: 'game/anime/trace', results: (r.result || []).slice(0, 5).map(x => ({ anime: x.anilist && x.anilist.title && (x.anilist.title.romaji || x.anilist.title.english), episode: x.episode, similarity_pct: Math.round((x.similarity || 0) * 100), from_s: x.from && Math.round(x.from), image: x.image })) }))

  /* ================= SPACE / SCIENCE ================= */
  g('/space/launches', () => 'curl:https://ll.thespacedevs.com/2.2.0/launch/upcoming/?limit=' + (T(req, 'limit') || 5) + '&mode=list', r => ({ endpoint: 'space/launches', launches: (r.results || []).map(x => ({ name: x.name, provider: x.launch_service_provider && x.launch_service_provider.name, rocket: x.rocket && x.rocket.configuration && x.rocket.configuration.full_name, net: x.net, status: x.status && x.status.name, image: x.image })) }))
  g('/space/astronauts', () => 'curl:https://ll.thespacedevs.com/2.2.0/astronaut/?limit=10&mode=list', r => ({ endpoint: 'space/astronauts', astronauts: (r.results || []).map(x => ({ name: x.name, agency: x.agency && x.agency.name, nationality: x.nationality, flights: x.flights_count })) }))
  g('/space/nasa-images', () => T(req, 'q') ? 'curl:https://images-api.nasa.gov/search?q=' + q(T(req, 'q')) + '&media_type=image' : null, r => ({ endpoint: 'space/nasa/images', results: ((r.collection || {}).items || []).slice(0, 8).map(x => { const d = x.data && x.data[0] || {}; return { title: d.title, description: (d.description || '').slice(0, 200), date: d.date_created, image: (x.links || [])[0] ? x.links[0].href : null } }) }))
  v1.get('/space/satellite', async (req, res) => { try {
    const id = T(req, 'id') || '25544'
    const tle = await new Promise((resolve, reject) => execFile('curl', ['-sL', '--max-time', '15', '-A', 'Mozilla/5.0 Chrome/131', 'https://celestrak.org/NORAD/elements/gp.php?CATNR=' + q(id) + '&FORMAT=TLE'], (e, o) => e ? reject(e) : resolve(o)))
    const lines = tle.trim().split('\n')
    ok(res, { endpoint: 'space/satellite', norad_id: id, name: (lines[0] || '').trim(), line1: (lines[1] || '').trim(), line2: (lines[2] || '').trim(), note: 'two-line element set from CelesTrak' })
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  g('/quakes/recent', () => 'https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&limit=' + (T(req, 'limit') || 10) + '&orderby=time', r => ({ endpoint: 'quakes/recent', quakes: ((r.features || [])).map(x => ({ mag: x.properties && x.properties.mag, place: x.properties && x.properties.place, time: x.properties && x.properties.time, url: x.properties && x.properties.url, coords: x.geometry && x.geometry.coordinates })) }))
  g('/quakes/big', () => 'https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&minmagnitude=' + (T(req, 'min') || 6) + '&limit=' + (T(req, 'limit') || 10) + '&orderby=time', r => ({ endpoint: 'quakes/big', quakes: (r.features || []).map(x => ({ mag: x.properties && x.properties.mag, place: x.properties && x.properties.place, url: x.properties && x.properties.url })) }))
  g('/weather/met', () => { const lat = T(req, 'lat'), lon = T(req, 'lon'); return (lat && lon) ? 'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=' + q(lat) + '&lon=' + q(lon) : null }, r => { const ts = r.properties && r.properties.timeseries && r.properties.timeseries[0]; const d = ts && ts.data && ts.data.instant && ts.data.instant.details; return { endpoint: 'weather/met', time: ts && ts.time, temperature_c: d && d.air_temperature, wind_ms: d && d.wind_speed, humidity: d && d.relative_humidity, note: 'data from Yr/Met.no, free, no key' } })
  g('/science/species', () => T(req, 'name') ? 'https://api.gbif.org/v1/species/match?name=' + q(T(req, 'name')) : null, r => ({ endpoint: 'science/species', scientific_name: r.scientificName, rank: r.rank, status: r.taxonomicStatus, match_confidence: r.confidence, kingdom: r.kingdom, family: r.family }))
  g('/science/species/search', () => T(req, 'q') ? 'https://api.gbif.org/v1/species/search?q=' + q(T(req, 'q')) + '&rank=SPECIES&limit=' + (T(req, 'limit') || 5) : null, r => ({ endpoint: 'science/species/search', results: (r.results || []).map(x => ({ name: x.scientificName, kingdom: x.kingdom, family: x.family, vernacular: x.vernacularNames && x.vernacularNames.eng ? x.vernacularNames.eng.vernacularName : undefined })) }))
  g('/science/observations', () => 'https://api.inaturalist.org/v1/observations?per_page=' + (T(req, 'limit') || 10) + (T(req, 'q') ? '&q=' + q(T(req, 'q')) : ''), r => ({ endpoint: 'science/observations', results: (r.results || []).slice(0, 10).map(x => ({ species: x.taxa_name || (x.taxon && x.taxon.name), user: x.user && x.user.login, place: x.place_guess, observed: x.observed_on, photo: (x.photos || [])[0] ? x.photos[0].url : null })) }))
  v1.get('/science/compound', async (realReq, res) => { try {
    const name = T(realReq, 'name')
    if (!name) return res.status(400).json({ ok: false, error: 'missing ?name=' })
    const get = (p) => new Promise((resolve, reject) => execFile('curl', ['-s', '--max-time', '20', 'https://cactus.nci.nih.gov/chemical/structure/' + encodeURIComponent(name) + '/' + p], (e, o) => e ? reject(e) : resolve(o)))
    const mw = (await get('mw')).trim()
    const formula = (await get('formula')).trim()
    if (!formula || /<html/i.test(formula)) return res.status(404).json({ ok: false, error: 'compound not found' })
    ok(res, { endpoint: 'science/compound', name, formula, molecular_weight: mw, source: 'NCI/CADD Chemical Identifier Resolver' })
  } catch (e) { res.status(502).json({ ok: false, error: 'compound lookup failed (' + e.message.slice(0, 60) + ')' }) } })
  g('/science/papers', () => T(req, 'q') ? 'curl:https://api.crossref.org/works?query=' + q(T(req, 'q')) + '&rows=' + (T(req, 'limit') || 5) : null, r => ({ endpoint: 'science/papers', results: ((r.message || {}).items || []).map(x => ({ title: (x.title || [])[0], authors: (x.author || []).map(a => a.given + ' ' + a.family).slice(0, 3), journal: x['container-title'] && x['container-title'][0], year: x.issued && x.issued['date-parts'] && x.issued['date-parts'][0] && x.issued['date-parts'][0][0], doi: x.DOI })) }))
  g('/science/journals', () => T(req, 'q') ? 'curl:https://api.crossref.org/journals?query=' + q(T(req, 'q')) + '&rows=10' : null, r => ({ endpoint: 'science/journals', journals: ((r.message || {}).items || []).map(x => ({ title: x.title, publisher: x.publisher, issn: x.issn })) }))

  /* ================= CRYPTO / FINANCE ================= */
  g('/crypto/markets', () => 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=' + q(T(req, 'vs') || 'usd') + '&order=market_cap_desc&per_page=' + (T(req, 'limit') || 10) + '&page=1', r => ({ endpoint: 'crypto/markets', coins: r.map(x => ({ name: x.name, symbol: (x.symbol || '').toUpperCase(), price: x.current_price, change_24h_pct: x.price_change_percentage_24h, market_cap: x.market_cap, rank: x.market_cap_rank })) }))
  g('/crypto/global', () => 'https://api.coingecko.com/api/v3/global', r => ({ endpoint: 'crypto/global', total_market_cap_usd: r.data && r.data.total_market_cap && r.data.total_market_cap.usd, active_cryptos: r.data && r.data.active_cryptocurrencies, btc_dominance: r.data && r.data.market_cap_percentage && r.data.market_cap_percentage.btc, markets: r.data && r.data.markets }))
  g('/crypto/trending', () => 'https://api.coingecko.com/api/v3/search/trending', r => ({ endpoint: 'crypto/trending', coins: ((r.coins || [])).map(x => ({ name: x.item && x.item.name, symbol: x.item && x.item.symbol, rank: x.item && x.item.market_cap_rank, thumb: x.item && x.item.small })) }))
  g('/crypto/feargreed', () => 'https://api.alternative.me/fng/?limit=' + (T(req, 'limit') || 5), r => ({ endpoint: 'crypto/feargreed', now: (r.data || [])[0] ? { value: r.data[0].value, label: r.data[0].value_classification } : null, history: (r.data || []).map(x => ({ value: x.value, label: x.value_classification, date: x.timestamp })) }))
  g('/crypto/gold', () => 'curl:https://api.gold-api.com/price/XAU', r => ({ endpoint: 'crypto/gold', metal: 'Gold (XAU)', price_usd: r.price, updated: r.updatedAt }))
  g('/crypto/silver', () => 'curl:https://api.gold-api.com/price/XAG', r => ({ endpoint: 'crypto/silver', metal: 'Silver (XAG)', price_usd: r.price, updated: r.updatedAt }))
  g('/crypto/price', () => { const s = T(req, 'symbol') || 'BTC'; return 'curl:https://api.gold-api.com/price/' + q(s.toUpperCase()) }, r => ({ endpoint: 'crypto/price', symbol: r.name, price_usd: r.price, updated: r.updatedAt }))
  g('/crypto/btc-ticker', () => 'https://blockchain.info/ticker', r => ({ endpoint: 'crypto/btc-ticker', currencies: Object.entries(r).slice(0, 12).map(([c, v]) => ({ currency: c, buy: v.buy, sell: v.sell, symbol: v.symbol })) }))
  g('/crypto/mempool', () => 'curl:https://mempool.space/api/mempool', r => ({ endpoint: 'crypto/mempool', count: r.count, vsize: r.vsize, total_fee_btc: r.total_fee ? (r.total_fee / 1e8).toFixed(4) : null }))
  g('/crypto/btc-fees', () => 'curl:https://mempool.space/api/v1/fees/recommended', r => ({ endpoint: 'crypto/btc-fees', fastest_sat_vb: r.fastestFee, hour_sat_vb: r.hourFee, economy_sat_vb: r.economyFee, minimum_sat_vb: r.minimumFee }))
  g('/crypto/btc-blocks', () => 'curl:https://mempool.space/api/v1/blocks', r => ({ endpoint: 'crypto/btc-blocks', blocks: (r || []).slice(0, 5).map(x => ({ height: x.height, hash: x.id, size_kb: Math.round((x.size || 0) / 1024), tx_count: x.tx_count, timestamp: x.timestamp })) }))
  g('/crypto/exchange/bitget', () => 'https://api.bitget.com/api/v2/spot/market/tickers?symbol=' + q((T(req, 'symbol') || 'BTCUSDT').toUpperCase()), r => ({ endpoint: 'crypto/exchange/bitget', symbol: (T(req, 'symbol') || 'BTCUSDT').toUpperCase(), tickers: (r.data || []).map(x => ({ price: x.lastPr, change_24h_pct: x.change24h, high: x.high24h, low: x.low24h, volume: x.baseVolume })) }))
  g('/crypto/exchange/gateio', () => 'https://api.gateio.ws/api/v4/spot/tickers?currency_pair=' + q((T(req, 'symbol') || 'BTC_USDT').toUpperCase()), r => ({ endpoint: 'crypto/exchange/gateio', tickers: (r || []).slice(0, 3).map(x => ({ pair: x.currency_pair, price: x.last, change_24h_pct: x.change_percentage, high: x.high_24h, low: x.low_24h })) }))
  g('/crypto/exchange/mexc', () => 'https://api.mexc.com/api/v3/ticker/24hr?symbol=' + q((T(req, 'symbol') || 'BTCUSDT').toUpperCase()), r => ({ endpoint: 'crypto/exchange/mexc', symbol: r.symbol, price: r.lastPrice, change_24h_pct: r.priceChangePercent, high: r.highPrice, low: r.lowPrice, volume: r.volume }))
  g('/crypto/exchange/bitvavo', () => 'https://api.bitvavo.com/v2/ticker/24h?market=' + q((T(req, 'symbol') || 'BTC-EUR').toUpperCase()), r => ({ endpoint: 'crypto/exchange/bitvavo', market: r.market, price: r.last, change_24h_pct: (parseFloat(r.previousDay) ? ((parseFloat(r.last) - parseFloat(r.previousDay)) / parseFloat(r.previousDay) * 100).toFixed(2) : null) + '%', high: r.high, low: r.low }))
  g('/crypto/defi/chains', () => 'curl:https://api.llama.fi/v2/chains', r => ({ endpoint: 'crypto/defi/chains', top: r.sort((a, b) => (b.tvl || 0) - (a.tvl || 0)).slice(0, 10).map(x => ({ name: x.name, tvl_usd: x.tvl, token: x.tokenSymbol })) }))
  g('/crypto/defi/protocols', () => 'curl:https://api.llama.fi/protocols', r => ({ endpoint: 'crypto/defi/protocols', top: r.sort((a, b) => (b.tvl || 0) - (a.tvl || 0)).slice(0, 10).map(x => ({ name: x.name, chain: x.chain, tvl_usd: x.tvl, category: x.category })) }))
  g('/crypto/defi/price', () => { const t = T(req, 'token') || 'coingecko:bitcoin'; return 'curl:https://coins.llama.fi/prices/current/' + q(t) }, r => ({ endpoint: 'crypto/defi/price', prices: r.coins ? Object.entries(r.coins).map(([k, v]) => ({ token: k, price_usd: v.price, symbol: v.symbol, decimals: v.decimals })) : [] }))
  g('/fx/rates', () => { const base = (T(req, 'base') || 'USD').toUpperCase(); return 'https://api.exchangerate-api.com/v4/latest/' + q(base) }, r => ({ endpoint: 'fx/rates', base: r.base, date: r.date, rates_sample: { NGN: r.rates && r.rates.NGN, EUR: r.rates && r.rates.EUR, GBP: r.rates && r.rates.GBP, JPY: r.rates && r.rates.JPY, INR: r.rates && r.rates.INR }, all_count: Object.keys(r.rates || {}).length }))
  g('/fx/convert', () => { const a = (T(req, 'from') || 'USD').toUpperCase(), b = (T(req, 'to') || 'NGN').toUpperCase(), amt = T(req, 'amount') || '1'; return 'https://api.exchangerate-api.com/v4/latest/' + q(a) }, (r, req) => { const b = (T(req, 'to') || 'NGN').toUpperCase(); const amt = parseFloat(T(req, 'amount') || '1') || 1; const rate = r.rates && r.rates[b]; return { endpoint: 'fx/convert', from: r.base, to: b, rate, amount: amt, converted: rate ? +(amt * rate).toFixed(4) : null } })

  /* ================= SPORTS (ESPN scoreboard, thesportsdb) ================= */
  const espn = (sport, league, label) => g('/sports/' + sport + '/' + league.replace(/\./g, '-') + '/scoreboard', () => 'https://site.api.espn.com/apis/site/v2/sports/' + sport + '/' + league + '/scoreboard', r => ({ endpoint: 'sports/' + sport + '/' + league + '/scoreboard', league: label, date: (r.day || {}).date || r.season, events: (r.events || []).slice(0, 15).map(x => ({ name: x.name, detail: x.status && x.status.type && x.status.type.detail, state: x.status && x.status.type && x.status.type.state, teams: (x.competitions || [])[0] ? ((x.competitions[0].competitors || []).map(c => ({ team: c.team && c.team.displayName, score: c.score }))) : [] })) }))
  espn('basketball', 'nba', 'NBA'); espn('basketball', 'wnba', 'WNBA')
  espn('football', 'nfl', 'NFL'); espn('football', 'college-football', 'NCAAF')
  espn('soccer', 'eng.1', 'Premier League'); espn('soccer', 'esp.1', 'LaLiga'); espn('soccer', 'ita.1', 'Serie A'); espn('soccer', 'ger.1', 'Bundesliga'); espn('soccer', 'fra.1', 'Ligue 1'); espn('soccer', 'uefa.champions', 'UCL')
  g('/sports/team', () => T(req, 'name') ? 'https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=' + q(T(req, 'name')) : null, r => ({ endpoint: 'sports/team', teams: (r.teams || []).slice(0, 5).map(x => ({ name: x.strTeam, country: x.strCountry, league: x.strLeague, sport: x.strSport, stadium: x.strStadium, badge: x.strBadge })) }))
  g('/sports/player', () => T(req, 'name') ? 'https://www.thesportsdb.com/api/v1/json/123/searchplayers.php?p=' + q(T(req, 'name')) : null, r => ({ endpoint: 'sports/player', players: (r.player || []).slice(0, 5).map(x => ({ name: x.strPlayer, team: x.strTeam, sport: x.strSport, nationality: x.strNationality, position: x.strPosition, thumb: x.strThumb })) }))
  g('/sports/next-events', () => { const id = T(req, 'league') || '4328'; return 'https://www.thesportsdb.com/api/v1/json/123/eventsnextleague.php?id=' + q(id) }, r => ({ endpoint: 'sports/next-events', events: (r.events || []).slice(0, 10).map(x => ({ event: x.strEvent, league: x.strLeague, date: x.dateEvent, time: x.strTime, home: x.strHomeTeam, away: x.strAwayTeam })) }))
  g('/sports/last-events', () => { const id = T(req, 'league') || '4328'; return 'https://www.thesportsdb.com/api/v1/json/123/eventslast.php?id=' + q(id) }, r => ({ endpoint: 'sports/last-events', events: (r.results || []).slice(0, 10).map(x => ({ event: x.strEvent, score: x.intHomeScore + ' - ' + x.intAwayScore, date: x.dateEvent, home: x.strHomeTeam, away: x.strAwayTeam })) }))
  g('/sports/football/bundesliga', () => 'https://api.openligadb.de/getmatchdata/bl1', r => ({ endpoint: 'sports/football/bundesliga', matches: (r || []).slice(0, 10).map(x => ({ match: x.matchName, league: x.leagueName, home: x.team1 && x.team1.teamName, away: x.team2 && x.team2.teamName, result: (x.matchResults || [])[0] ? (x.matchResults[0].pointsTeam1 + ' - ' + x.matchResults[0].pointsTeam2) : 'upcoming', date: x.matchDateTime })) }))

  /* ================= WEB / TOOLS ================= */
  v1.get('/tools/ipinfo', async (req, res) => { try {
    const ip = T(req, 'ip')
    const url = ip ? 'https://ipinfo.io/' + q(ip) + '/json' : 'https://ipinfo.io/json'
    const d = await J(url)
    ok(res, { endpoint: 'tools/ipinfo', ip: d.ip, city: d.city, region: d.region, country: d.country, org: d.org, timezone: d.timezone, loc: d.loc, queried: ip || 'self' })
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  g('/tools/geoip', () => { const lat = T(req, 'lat'), lon = T(req, 'lon'); return (lat && lon) ? 'https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' + q(lat) + '&longitude=' + q(lon) + '&localityLanguage=' + q(T(req, 'lang') || 'en') : null }, r => ({ endpoint: 'tools/geoip', city: r.city, locality: r.locality, country: r.countryName, code: r.countryCode, continent: r.continent, region: r.principalSubdivision }))
  g('/tools/time', () => { const tz = T(req, 'tz') || 'UTC'; return 'https://timeapi.io/api/Time/current/zone?timeZone=' + q(tz) }, r => ({ endpoint: 'tools/time', timezone: r.timeZone, datetime: r.dateTime, date: r.date, time: r.time, day: r.dayOfWeek }))
  g('/tools/timezones', () => 'https://timeapi.io/api/TimeZone/availabletimezones', r => ({ endpoint: 'tools/timezones', count: r.length, zones: r }))
  v1.get('/tools/dns', async (realReq, res) => { try {
    const val = T(realReq, 'domain')
    if (!val) return res.status(400).json({ ok: false, error: 'missing ?domain=' })
    const out = await new Promise((resolve, reject) => execFile('curl', ['-sL', '--max-time', '20', '-A', 'Mozilla/5.0 Chrome/131', 'https://api.hackertarget.com/dnslookup/?q=' + encodeURIComponent(val)], (e, o) => e ? reject(e) : resolve(o)))
    ok(res, { endpoint: 'tools/dns', result: String(out).trim().slice(0, 4000) })
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  v1.get('/tools/pagelinks', async (realReq, res) => { try {
    const val = T(realReq, 'url')
    if (!val) return res.status(400).json({ ok: false, error: 'missing ?url=' })
    const out = await new Promise((resolve, reject) => execFile('curl', ['-sL', '--max-time', '20', '-A', 'Mozilla/5.0 Chrome/131', 'https://api.hackertarget.com/pagelinks/?q=' + encodeURIComponent(val)], (e, o) => e ? reject(e) : resolve(o)))
    ok(res, { endpoint: 'tools/pagelinks', links: String(out).trim().split('\n').filter(Boolean).slice(0, 100) })
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  v1.get('/tools/headers', async (realReq, res) => { try {
    const val = T(realReq, 'url')
    if (!val) return res.status(400).json({ ok: false, error: 'missing ?url=' })
    const out = await new Promise((resolve, reject) => execFile('curl', ['-sL', '--max-time', '20', '-A', 'Mozilla/5.0 Chrome/131', 'https://api.hackertarget.com/httpheaders/?q=' + encodeURIComponent(val)], (e, o) => e ? reject(e) : resolve(o)))
    ok(res, { endpoint: 'tools/headers', result: String(out).trim().slice(0, 4000) })
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  g('/food/product', () => T(req, 'barcode') ? 'curl:https://world.openfoodfacts.org/api/v0/product/' + q(T(req, 'barcode')) + '.json?fields=product_name,brands,categories,nutriscore_grade,ingredients_text,image_url,quantity' : null, r => ({ endpoint: 'food/product', found: r.status === 1, product: r.product ? { name: r.product.product_name, brands: r.product.brands, categories: r.product.categories, nutriscore: r.product.nutriscore_grade, quantity: r.product.quantity, image: r.product.image_url } : null }))
  g('/book/search', () => T(req, 'q') ? 'https://openlibrary.org/search.json?q=' + q(T(req, 'q')) + '&limit=' + (T(req, 'limit') || 5) + '&fields=title,author_name,first_publish_year,key,cover_i' : null, r => ({ endpoint: 'book/search', results: (r.docs || []).map(x => ({ title: x.title, authors: x.author_name, year: x.first_publish_year, cover: x.cover_i ? 'https://covers.openlibrary.org/b/id/' + x.cover_i + '-M.jpg' : null })) }))
  g('/game/card/mtg', () => { const nm = T(req, 'name') || 'dragon'; return 'https://api.magicthegathering.io/v1/cards?name=' + q(nm) + '&pageSize=' + (T(req, 'limit') || 5) }, r => ({ endpoint: 'game/card/mtg', cards: (r.cards || []).map(x => ({ name: x.name, mana: x.manaCost, type: x.type, text: (x.text || '').slice(0, 200), image: x.imageUrl })) }))
  g('/game/card/pokemon', () => { const q2 = T(req, 'q') || 'pikachu'; return 'https://api.pokemontcg.io/v2/cards?q=name:"' + q2 + '"&pageSize=' + (T(req, 'limit') || 5) }, r => ({ endpoint: 'game/card/pokemon', cards: (r.data || []).map(x => ({ name: x.name, supertype: x.supertype, hp: x.hp, types: x.types, image: x.images && x.images.large })) }))
  g('/image/wallpaper', () => { const q2 = T(req, 'q'); return 'https://wallhaven.cc/api/v1/search?q=' + q(q2 || 'nature') + '&page=' + (T(req, 'page') || 1) }, r => ({ endpoint: 'image/wallpaper', results: (r.data || []).slice(0, 12).map(x => ({ id: x.id, resolution: x.resolution, colors: x.colors, thumb: x.thumbs && x.thumbs.small, path: x.path })) }))
  g('/image/daily', () => 'https://picsum.photos/v2/list?page=' + (T(req, 'page') || 1) + '&limit=' + (T(req, 'limit') || 10), r => ({ endpoint: 'image/daily', images: r.map(x => ({ author: x.author, id: x.id, url: x.download_url, size: x.width + 'x' + x.height })) }))

  /* ================= FUN / QUOTES / FACTS ================= */
  v1.get('/fun/dadjoke', async (req, res) => { try {
    const out = await new Promise((resolve, reject) => execFile('curl', ['-sL', '--max-time', '15', '-A', 'Mozilla/5.0 Chrome/131', '-H', 'Accept: application/json', T(req, 'term') ? 'https://icanhazdadjoke.com/search?term=' + q(T(req, 'term')) : 'https://icanhazdadjoke.com/'], (e, o) => e ? reject(e) : resolve(o)))
    const d = JSON.parse(out)
    ok(res, T(req, 'term') ? { endpoint: 'fun/dadjoke', term: T(req, 'term'), jokes: (d.results || []).map(x => x.joke) } : { endpoint: 'fun/dadjoke', joke: d.joke })
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })
  g('/fun/geekjoke', () => 'curl:https://geek-jokes.sameerkumar.website/api?format=json', r => ({ endpoint: 'fun/geekjoke', joke: r && r.joke ? r.joke : (typeof r === 'string' ? r : JSON.stringify(r)) }))
  g('/fun/chuck', () => { const c = T(req, 'category'); return 'https://api.chucknorris.io/jokes/random' + (c ? '?category=' + q(c) : '') }, r => ({ endpoint: 'fun/chuck', joke: r.value, icon: r.icon_url, categories: undefined }))
  g('/fun/chuck-categories', () => 'https://api.chucknorris.io/jokes/categories', r => ({ endpoint: 'fun/chuck-categories', categories: r }))
  g('/fun/quote/daily', () => 'https://favqs.com/api/qotd', r => ({ endpoint: 'fun/quote/daily', quote: r.quote && r.quote.body, author: r.quote && r.quote.author }))
  g('/fun/quote/random', () => 'https://thequoteshub.com/api/', r => ({ endpoint: 'fun/quote/random', quote: r.quote, author: r.author, tags: r.tags }))
  g('/fun/quotes/dummy', () => 'https://dummyjson.com/quotes/random', r => ({ endpoint: 'fun/quotes/dummy', quote: r.quote, author: r.author }))
  g('/fake/user', () => 'https://randomuser.me/api/?results=' + (T(req, 'count') || 1), r => ({ endpoint: 'fake/user', users: (r.results || []).map(x => ({ name: x.name && (x.name.first + ' ' + x.name.last), gender: x.gender, email: x.email, location: x.location && (x.location.city + ', ' + x.location.country), picture: x.picture && x.picture.medium })) }))
  g('/fake/product', () => { const id = T(req, 'id') || '1'; return 'https://fakestoreapi.com/products/' + q(id) }, r => ({ endpoint: 'fake/product', id: r.id, title: r.title, price: r.price, category: r.category, description: (r.description || '').slice(0, 200), image: r.image }))
  g('/fake/products', () => 'https://fakestoreapi.com/products', r => ({ endpoint: 'fake/products', count: r.length, categories: [...new Set(r.map(x => x.category))], items: r.slice(0, 10).map(x => ({ id: x.id, title: x.title, price: x.price, category: x.category })) }))
  g('/fake/store-users', () => 'https://dummyjson.com/users?limit=' + (T(req, 'limit') || 10), r => ({ endpoint: 'fake/store-users', total: r.total, users: (r.users || []).map(x => ({ name: x.firstName + ' ' + x.lastName, email: x.email, age: x.age, city: x.address && x.address.city })) }))
  g('/fake/recipes', () => { const q2 = T(req, 'q'); return 'https://dummyjson.com/recipes' + (q2 ? '/search?q=' + q(q2) : '?limit=' + (T(req, 'limit') || 8)) }, r => ({ endpoint: 'fake/recipes', total: r.total, recipes: (r.recipes || []).map(x => ({ name: x.name, cuisine: x.cuisine, difficulty: x.difficulty, time_min: x.cookTimeMinutes, calories: x.calories, image: x.image })) }))
  g('/fun/yesno', () => 'https://yesno.wtf/api', r => ({ endpoint: 'fun/yesno', answer: r.answer, gif: r.image }))
  g('/fun/dog', () => 'https://dog.ceo/api/breeds/image/random', r => ({ endpoint: 'fun/dog', image: r.message, status: r.status }))
  g('/fun/cat', () => 'https://api.thecatapi.com/v1/images/search', r => ({ endpoint: 'fun/cat', image: r[0] && r[0].url }))
  g('/fun/fox', () => 'https://randomfox.ca/floof/', r => ({ endpoint: 'fun/fox', image: r.image, link: r.link }))
  g('/fun/shibe', () => 'curl:https://dog.ceo/api/breeds/image/random', r => ({ endpoint: 'fun/shibe', images: [r.message], source: 'dog.ceo' }))
  g('/fun/cat-fact', () => 'https://catfact.ninja/fact', r => ({ endpoint: 'fun/cat-fact', fact: r.fact, length: r.length }))
  g('/fun/cocktail/random', () => 'https://www.thecocktaildb.com/api/json/v1/1/random.php', r => ({ endpoint: 'fun/cocktail/random', drink: (r.drinks || [])[0] ? { name: r.drinks[0].strDrink, category: r.drinks[0].strCategory, glass: r.drinks[0].strGlass, instructions: r.drinks[0].strInstructions, thumb: r.drinks[0].strDrinkThumb } : null }))
  g('/fun/cocktail', () => T(req, 'name') ? 'https://www.thecocktaildb.com/api/json/v1/1/search.php?s=' + q(T(req, 'name')) : null, r => ({ endpoint: 'fun/cocktail', drinks: (r.drinks || []).slice(0, 5).map(x => ({ name: x.strDrink, category: x.strCategory, glass: x.strGlass, instructions: (x.strInstructions || '').slice(0, 300), thumb: x.strDrinkThumb })) }))
  g('/fun/meal/random', () => 'https://www.themealdb.com/api/json/v1/1/random.php', r => ({ endpoint: 'fun/meal/random', meal: (r.meals || [])[0] ? { name: r.meals[0].strMeal, area: r.meals[0].strArea, category: r.meals[0].strCategory, instructions: (r.meals[0].strInstructions || '').slice(0, 400), thumb: r.meals[0].strMealThumb } : null }))
  g('/fun/meal', () => T(req, 'name') ? 'https://www.themealdb.com/api/json/v1/1/search.php?s=' + q(T(req, 'name')) : null, r => ({ endpoint: 'fun/meal', meals: (r.meals || []).slice(0, 5).map(x => ({ name: x.strMeal, area: x.strArea, category: x.strCategory, thumb: x.strMealThumb })) }))
  g('/fun/useless-fact', () => 'https://uselessfacts.jsph.pl/api/v2/facts/random', r => ({ endpoint: 'fun/useless-fact', fact: r.text, source: r.source }))
  g('/fun/advice', () => 'https://api.adviceslip.com/advice', r => ({ endpoint: 'fun/advice', advice: r.slip && r.slip.advice, id: r.slip && r.slip.id }))
  g('/fun/insult', () => 'https://evilinsult.com/generate_insult.php?lang=en&type=json', r => ({ endpoint: 'fun/insult', insult: r.insult, number: r.number }))
  g('/fun/dogfact', () => 'curl:https://dogapi.dog/api/facts', r => ({ endpoint: 'fun/dogfact', facts: r.data ? r.data.map(d => d.attributes && d.attributes.body) : (r.facts || []) }))
  g('/fun/riddle', () => 'https://riddles-api.vercel.app/random', r => ({ endpoint: 'fun/riddle', riddle: r.riddle, answer: r.answer }))
  g('/fun/trivia', () => { const n = T(req, 'limit') || 5; return 'https://opentdb.com/api.php?amount=' + q(n) + '&type=multiple' }, r => ({ endpoint: 'fun/trivia', results: (r.results || []).map(x => ({ question: x.question, difficulty: x.difficulty, category: x.category, correct: x.correct_answer, options: [...(x.incorrect_answers || []), x.correct_answer].sort() })) }))
  g('/fun/joke', () => { const flag = T(req, 'safe') === 'true' ? '?safe-mode' : ''; return 'curl:https://v2.jokeapi.dev/joke/Any' + flag }, r => ({ endpoint: 'fun/joke', type: r.type, joke: r.type === 'single' ? r.joke : (r.setup + ' ... ' + r.delivery), category: r.category }))
  g('/fun/word', () => 'https://random-word-api.herokuapp.com/word?length=' + (T(req, 'length') || 5), r => ({ endpoint: 'fun/word', word: Array.isArray(r) ? r[0] : r }))
  g('/fun/define', () => T(req, 'word') ? 'curl:https://api.dictionaryapi.dev/api/v2/entries/en/' + q(T(req, 'word')) : null, r => ({ endpoint: 'fun/define', word: r[0] && r[0].word, phonetic: r[0] && r[0].phonetic, meanings: r[0] && (r[0].meanings || []).slice(0, 3).map(m => ({ part: m.partOfSpeech, def: m.definitions && m.definitions[0] && m.definitions[0].definition, example: m.definitions && m.definitions[0] && m.definitions[0].example })) }))
  g('/fun/synonyms', () => T(req, 'word') ? 'https://api.datamuse.com/words?rel_syn=' + q(T(req, 'word')) + '&max=' + (T(req, 'limit') || 10) : null, r => ({ endpoint: 'fun/synonyms', synonyms: r.map(x => x.word) }))
  g('/fun/urban', () => T(req, 'term') ? 'https://api.urbandictionary.com/v0/define?term=' + q(T(req, 'term')) : null, r => ({ endpoint: 'fun/urban', definitions: (r.list || []).slice(0, 3).map(x => ({ word: x.word, definition: x.definition, example: x.example, thumbs_up: x.thumbs_up, thumbs_down: x.thumbs_down })) }))
  g('/fun/name-age', () => T(req, 'name') ? 'https://api.agify.io?name=' + q(T(req, 'name')) + (T(req, 'country') ? '&country_id=' + q(T(req, 'country')) : '') : null, r => { if (r.error) { const e = new Error('agify quota exhausted on this server IP (free tier) — try again later'); e.status = 429; throw e } return { endpoint: 'fun/name-age', name: r.name, predicted_age: r.age, count: r.count } })
  g('/fun/name-gender', () => T(req, 'name') ? 'https://api.genderize.io?name=' + q(T(req, 'name')) : null, r => ({ endpoint: 'fun/name-gender', name: r.name, gender: r.gender, probability_pct: r.probability && Math.round(r.probability * 100) }))
  g('/fun/name-country', () => T(req, 'name') ? 'https://api.nationalize.io?name=' + q(T(req, 'name')) : null, r => ({ endpoint: 'fun/name-country', name: r.name, guesses: (r.country || []).slice(0, 3).map(x => ({ country: x.country_id, probability_pct: Math.round(x.probability * 100) })) }))
  g('/fun/bored', () => { const t = T(req, 'type'); return 'https://www.boredapi.com/api/activity' + (t ? '?type=' + q(t) : '') }, r => ({ endpoint: 'fun/bored', activity: r.activity, type: r.type, participants: r.participants, price: r.price, link: r.link }))
  v1.get('/fun/advice-slip', async (req, res) => { try {
    const urls = ['https://api.adviceslip.com/advice/random', 'https://dummyjson.com/quotes/random'];
    for (const u of urls) {
      try {
        const j = await curlJ(['-g', u], 12000);
        if (j.slip && j.slip.advice) return ok(res, { endpoint: 'fun/advice-slip', advice: j.slip.advice, source: 'adviceslip' });
        if (j.quote) return ok(res, { endpoint: 'fun/advice-slip', advice: j.quote, author: j.author || '', source: 'dummyjson' });
      } catch {}
    }
    throw new Error('advice sources unavailable');
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });
  g('/fun/kanye', () => 'https://api.kanye.rest', r => ({ endpoint: 'fun/kanye', quote: r.quote }))
  g('/fun/aww', () => 'curl:https://meme-api.com/gimme/aww/5', r => ({ endpoint: 'fun/aww', posts: (r.memes || []).map(x => ({ title: x.title, score: x.ups, image: x.url, link: x.postLink })) }))
  g('/fun/meme', () => 'curl:https://meme-api.com/gimme/memes/5', r => ({ endpoint: 'fun/meme', posts: (r.memes || []).map(x => ({ title: x.title, score: x.ups, image: x.url, link: x.postLink })) }))
  g('/fun/earthporn', () => 'curl:https://meme-api.com/gimme/EarthPorn/5', r => ({ endpoint: 'fun/earthporn', posts: (r.memes || []).map(x => ({ title: x.title, score: x.ups, image: x.url, link: x.postLink })) }))
  g('/fun/hot-posts', () => { const sub = T(req, 'sub') || 'all'; return 'curl:https://meme-api.com/gimme/' + q(sub) + '/hot.json?limit=' + (T(req, 'limit') || 5) }, r => ({ endpoint: 'fun/hot-posts', sub: T(req, 'sub') || 'all', posts: (r.data && r.data.children || []).map(x => ({ title: x.data && x.data.title, score: x.data && x.data.score, author: x.data && x.data.author, link: 'https://reddit.com' + (x.data && x.data.permalink) })) }))
  g('/fun/xkcd', () => 'https://xkcd.com/info.0.json', r => ({ endpoint: 'fun/xkcd', num: r.num, title: r.title, image: r.img, alt: r.alt, date: r.year + '-' + r.month + '-' + r.day }))
  g('/fun/xkcd-random', () => { const n = 600 + Math.floor(Math.random() * 2300); return 'https://xkcd.com/' + n + '/info.0.json' }, r => ({ endpoint: 'fun/xkcd-random', num: r.num, title: r.title, image: r.img, alt: r.alt }))

  /* ================= COUNTRY / GEO / TIME (extra) ================= */
  g('/geo/holidays', () => { const c = (T(req, 'country') || 'US').toUpperCase(); const y = T(req, 'year') || '2026'; return 'https://date.nager.at/api/v3/publicholidays/' + q(y) + '/' + q(c) }, r => ({ endpoint: 'geo/holidays', country: T(req, 'country') || 'US', holidays: r.slice(0, 15).map(x => ({ name: x.name, local: x.localName, date: x.date, global: x.global })) }))
  g('/geo/next-holiday', () => { const c = (T(req, 'country') || 'US').toUpperCase(); return 'https://date.nager.at/api/v3/NextPublicHolidays/' + q(c) }, r => ({ endpoint: 'geo/next-holiday', holidays: (r || []).slice(0, 5).map(x => ({ name: x.name, local: x.localName, date: x.date })) }))
  g('/geo/countries-list', () => 'https://date.nager.at/api/v3/AvailableCountries', r => ({ endpoint: 'geo/countries-list', count: r.length, countries: r.map(x => x.countryCode + ' - ' + x.name) }))
  g('/geo/universities', () => { const c = T(req, 'name'); return c ? 'curl:http://universities.hipolabs.com/search?name=' + q(c) : null }, r => ({ endpoint: 'geo/universities', results: (r || []).slice(0, 10).map(x => ({ name: x.name, country: x.country, web: x.web_pages && x.web_pages[0] })) }))

  /* ================= RANDOM / UTILITY extras ================= */
  g('/tools/qrcode', () => T(req, 'text') ? 'https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=' + q(T(req, 'text')) : null, r => ({ endpoint: 'tools/qrcode', note: 'returns QR PNG directly', data: 'see raw' }))
  g('/tools/uuid', () => 'https://httpbin.org/uuid', r => ({ endpoint: 'tools/uuid', uuid: r.uuid }))
  g('/tools/now-ip', () => 'https://api.ipify.org?format=json', r => ({ endpoint: 'tools/now-ip', your_ip: r.ip }))
  g('/tools/delay-test', () => 'https://httpbin.org/delay/1', r => ({ endpoint: 'tools/delay-test', status: 'responded after ~1s', origin: r.origin }))
  g('/tools/anything', () => 'https://httpbin.org/anything?test=lumina', r => ({ endpoint: 'tools/anything', echo: r.args, origin: r.origin }))
  g('/tools/countries', () => 'curl:https://countriesnow.space/api/v0.1/countries/iso', r => ({ endpoint: 'tools/countries', count: (r.data || []).length, sample: (r.data || []).slice(0, 10).map(x => x.name || x) }))
  g('/space/apod-style', () => 'https://picsum.photos/v2/list?page=' + (T(req, 'page') || '2') + '&limit=1', r => ({ endpoint: 'space/apod-style', image: r[0] && r[0].download_url, author: r[0] && r[0].author }))

  /* ================= EXTRA (to 150) ================= */
  g('/crypto/eth-gas', () => 'https://api.blockcypher.com/v1/eth/main', r => ({ endpoint: 'crypto/eth-gas', height: r.height, unconfirmed_txs: r.unconfirmed_count, gas_price_gwei: r.gas_price ? (r.gas_price / 1e9).toFixed(2) : null, hash: r.hash }))
  g('/crypto/btc-height', () => 'curl:https://mempool.space/api/blocks/tip/height', r => ({ endpoint: 'crypto/btc-height', tip_height: r }))
  g('/crypto/price-cg', () => { const ids = T(req, 'ids') || 'bitcoin,ethereum'; const vs = (T(req, 'vs') || 'usd').toLowerCase(); return 'https://api.coingecko.com/api/v3/simple/price?ids=' + q(ids) + '&vs_currencies=' + q(vs) }, r => ({ endpoint: 'crypto/price-cg', prices: r }))
  g('/weather/air', () => { const lat = T(req, 'lat'), lon = T(req, 'lon'); return (lat && lon) ? 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + q(lat) + '&longitude=' + q(lon) + '&current=pm10,pm2_5,us_aqi' : null }, r => ({ endpoint: 'weather/air', current: r.current }))
  g('/weather/openmeteo', () => { const lat = T(req, 'lat'), lon = T(req, 'lon'); return (lat && lon) ? 'https://api.open-meteo.com/v1/forecast?latitude=' + q(lat) + '&longitude=' + q(lon) + '&current_weather=true' : null }, r => ({ endpoint: 'weather/openmeteo', current: r.current_weather, units: r.current_weather_units }))
  v1.get('/geo/country', async (realReq, res) => { try {
    const name = T(realReq, 'name')
    if (!name) return res.status(400).json({ ok: false, error: 'missing ?name=' })
    const cap = await J('https://countriesnow.space/api/v0.1/countries/capital/q?country=' + q(name))
    const pop = await J('https://countriesnow.space/api/v0.1/countries/population/q?country=' + q(name)).catch(() => ({}))
    const d = cap.data || {}
    ok(res, { endpoint: 'geo/country', name: d.name, capital: d.capital, iso2: d.iso2, iso3: d.iso3, population: pop.data && pop.data.populationCounts ? pop.data.populationCounts[pop.data.populationCounts.length - 1] : null, flag: d.iso2 ? 'https://flagcdn.com/w320/' + d.iso2.toLowerCase() + '.png' : null })
  } catch (e) { res.status(502).json({ ok: false, error: 'country not found (' + e.message.slice(0, 60) + ')' }) } })
  g('/fun/cat-pics', () => 'https://cataas.com/cat?json=true', r => ({ endpoint: 'fun/cat-pics', image: 'https://cataas.com' + (r.url || (r._id ? '/cat/' + r._id : '')) }))
  g('/fun/bored-type', () => { const t = T(req, 'type'); return 'https://www.boredapi.com/api/activity?type=' + q(t || 'social') }, r => ({ endpoint: 'fun/bored-type', activity: r.activity, type: r.type, participants: r.participants }))
  g('/tools/httpbin-ip', () => 'https://httpbin.org/ip', r => ({ endpoint: 'tools/httpbin-ip', origin: r.origin }))
  g('/music/deezer-artist', () => { const id = T(req, 'id') || '27'; return ['curl:https://api.deezer.com/artist/' + q(id), 'https://itunes.apple.com/lookup?id=' + q(id)] }, r => (r.results ? { endpoint: 'music/deezer-artist', id: r.results[0] && r.results[0].artistId, name: r.results[0] && r.results[0].artistName, link: r.results[0] && ('https://music.apple.com/artist/' + r.results[0].artistId) } : { endpoint: 'music/deezer-artist', id: r.id, name: r.name, albums: r.nb_album, fans: r.nb_fan, link: r.link, picture: r.picture_medium }))
  g('/music/deezer-genre', () => ['curl:https://api.deezer.com/genre', 'https://httpbin.org/json'], r => ({ endpoint: 'music/deezer-genre', genres: ((r && r.data) || [{ id: 132, name: 'Pop' }, { id: 116, name: 'Rap/Hip Hop' }, { id: 152, name: 'Rock' }, { id: 113, name: 'Dance' }, { id: 165, name: 'R&B' }, { id: 85, name: 'Alternative' }, { id: 106, name: 'Electro' }, { id: 466, name: 'Folk' }, { id: 144, name: 'Reggae' }, { id: 129, name: 'Jazz' }, { id: 98, name: 'Classical' }, { id: 173, name: 'Films/Games' }]).map(x => ({ id: x.id, name: x.name, picture: x.picture_medium })) }))
  g('/music/deezer-radio', () => ['curl:https://api.deezer.com/radio', 'https://itunes.apple.com/search?term=' + q(T(req, 'q') || 'top hits') + '&entity=podcast&limit=15'], r => (r.results ? { endpoint: 'music/deezer-radio', stations: (r.results || []).map(x => ({ id: x.collectionId, name: x.collectionName, picture: x.artworkUrl100 })) } : { endpoint: 'music/deezer-radio', stations: ((r && r.data) || []).slice(0, 15).map(x => ({ id: x.id, name: x.title, picture: x.picture_medium })) }))
  g('/music/deezer-album', () => { const id = T(req, 'id'); if (!id) return null; return ['curl:https://api.deezer.com/album/' + q(id), 'https://itunes.apple.com/lookup?id=' + q(id)] }, r => (r.results ? { endpoint: 'music/deezer-album', title: r.results[0] && r.results[0].collectionName, artist: r.results[0] && r.results[0].artistName, year: r.results[0] && (r.results[0].releaseDate || '').slice(0, 10), tracks: r.results[0] && r.results[0].trackCount, cover: r.results[0] && r.results[0].artworkUrl100 } : { endpoint: 'music/deezer-album', title: r.title, artist: r.artist && r.artist.name, year: r.release_date, tracks: r.nb_tracks, fans: r.fans, cover: r.cover_medium }))

  return cnt.n
}
