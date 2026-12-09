// LUMINA API v2 — docs page (premium theme, matches landing)
// Generates /docs from endpoint catalog with interactive playground
export function buildDocsHTML(BASE, KEY) {
  const CATS = [
    ['🤖 AI', [
      ['ai/chat', 'Ask the LUMINA AI anything — smart chain with automatic failover.', [['q', 'Your question / prompt']]],
      ['ai/gpt', 'Direct GPT-style chat endpoint (same engine, alias route).', [['q', 'Your question / prompt']]],
      ['ai/summarize', 'Summarize long text into 2-3 sentences.', [['text', 'Text to summarize (min 50 chars)']]],
      ['ai/translate', 'Translate text between 100+ languages.', [['q', 'Text to translate'], ['to', 'Target language code (e.g. fr, ig, yo)'], ['from', 'Source language (default: auto)']]],
      ['ai/image', 'Generate an AI image from a text prompt (Flux engine).', [['prompt', 'Image description']]],
    ]],
    ['🎵 Media & Downloads', [
      ['play', 'Search YouTube and download the song as real MP3 audio bytes.', [['q', 'Song name']]],
      ['play/info', 'Search YouTube, get title, size and direct download URL (JSON).', [['q', 'Song name']]],
      ['ytmp3', 'YouTube URL → MP3 audio file (raw bytes).', [['url', 'YouTube video link']]],
      ['ytmp4', 'YouTube URL → MP4 video file (raw bytes).', [['url', 'YouTube video link']]],
      ['aio', 'All-in-one media resolver: YouTube, TikTok, X/Twitter, Facebook, Instagram & more → direct download URL.', [['url', 'Any video link']]],
      ['aio/file', 'Same as /aio but streams the actual file bytes back.', [['url', 'Any video link']]],
      ['yt/search', 'Search YouTube — returns up to 8 results with titles & links.', [['q', 'Search query']]],
    ]],
    ['🕸️ Web', [
      ['scrape', 'Extract clean readable text from ANY public web page (JS pages supported).', [['url', 'Page URL'], ['max', 'Max chars (default 3000, max 10000)']]],
      ['web/wiki', 'Wikipedia summary for any topic.', [['q', 'Topic']]],
      ['web/shorten', 'Create a short link on api.zukoxmd.my.id.', [['url', 'Long URL']]],
      ['web/qrcode', 'Generate a QR code image URL for any text/link.', [['text', 'Text or link to encode']]],
    ]],
    ['📸 Screenshot (ssweb)', [
      ['ssweb', 'Website screenshot URL (thum.io engine).', [['url', 'Site to capture'], ['full', 'true = full page']]],
      ['ssweb/jpeg', 'Website screenshot as JPEG (WordPress mshots).', [['url', 'Site to capture'], ['width', 'Width (default 1280, max 1920)']]],
      ['ssweb/microlink', 'Website screenshot via Microlink (PNG).', [['url', 'Site to capture']]],
    ]],
    ['🌸 Anime (AniList)', [
      ['anime/search', 'Search anime by title.', [['q', 'Anime name']]],
      ['anime/trending', 'Currently trending anime.', []],
      ['anime/popular', 'Most popular anime of all time.', []],
      ['anime/top', 'Highest-rated anime.', []],
      ['anime/season', 'Anime for a season (WINTER/SPRING/SUMMER/FALL + year).', [['season', 'WINTER|SPRING|SUMMER|FALL'], ['year', 'Year (default next)']]],
      ['anime/genre', 'Popular anime by genre (Action, Romance, Isekai...).', [['g', 'Genre']]],
      ['anime/character', 'Search anime characters (name, image, series).', [['q', 'Character name']]],
      ['anime/random', 'Random anime pick.', []],
    ]],
    ['📖 Manga (AniList + MangaDex)', [
      ['manga/search', 'Search manga (AniList metadata).', [['q', 'Manga name']]],
      ['manga/popular', 'Most popular manga.', []],
      ['manga/top', 'Highest-rated manga.', []],
      ['manga/dex-search', 'Search MangaDex (real chapters, covers).', [['q', 'Manga name']]],
      ['manga/chapters', 'Chapter list for a MangaDex manga id.', [['id', 'MangaDex manga id'], ['limit', 'Max chapters (default 20)']]],
      ['manga/pages', 'Direct page image URLs for a MangaDex chapter id.', [['id', 'MangaDex chapter id']]],
      ['manga/random', 'Random manga from MangaDex.', []],
    ]],
        ['🎬 Movies DB (scraped catalogs)', [
      ['moviesdb', 'Index of the self-hosted scraped catalogs (FZMovies, Waptrick, Runflix).', []],
      ['moviesdb/fzmovies', 'Browse the FZMovies catalog (122 titles with download links). ?category=movie|tv-series|korean-series|sa-series&page=1', [['category', 'movie'], ['page', '1']], ],
      ['moviesdb/waptrick', 'Waptrick catalog (126 items). ?category=games|applications|mp3_music', [['category', 'games']], ],
      ['moviesdb/runflix', 'Runflix full catalog (2,217 movie & TV records). ?page=1&limit=30&type=movie', [['page', '1'], ['type', 'movie']], ],
      ['moviesdb/runflix/search', 'Search the Runflix catalog by title.', [['q', 'love']], ],
      ['moviesdb/runflix/trending', 'Top-rated titles from the Runflix catalog.', []],
      ['moviesdb/runflix/title', 'Full record for one title by id.', [['id', '123456']], ],
      ['moviesdb/search', 'Unified search across all three scraped catalogs.', [['q', 'love']], ],
    ]],
['🎬 CineSubz (Sinhala Sub Movies & TV)', [
      ['cinesubz/latest', 'Latest movies & TV added on CineSubz (?page=2 for more).', [['page', '1']], ],
      ['cinesubz/movies', 'Browse all movies (?page=).', [['page', '1']], ],
      ['cinesubz/tvshows', 'Browse all TV shows (?page=).', [['page', '1']], ],
      ['cinesubz/search', 'Search CineSubz catalog ?q=title.', [['q', 'avatar']], ],
      ['cinesubz/movie', 'Movie details: title, poster, quality rows + gated download links ?slug=.', [['slug', 'jana-nayagan-2026-sinhala-subtitles']], ],
      ['cinesubz/episodes', 'Episode list for a TV show ?slug=.', [['slug', 'game-of-thrones-2011-sinhala-subtitles']], ],
      ['cinesubz/episode', 'Episode details + download links ?slug=.', [['slug', 'game-of-thrones-s01-e01']], ],
    ], ],
    ['🎬 AI Video Generation', [
      ['videogen/own/generate', 'OUR OWN generator (no key): topic -> narrated MP4 (2-4 min).', [['topic', 'a zen garden in the rain'], ['scenes', '4']]],
      ['videogen/own/status', 'Poll own-generator job.', [['job', 'JOB_ID']]],
      ['videogen/own/video', 'Download finished MP4 from own generator.', [['job', 'JOB_ID']]],
      ['videogen/providers', 'List all video-AI providers + how to get each free key.', []],
      ['videogen/paxsenix/veo-3.1', 'Generate video with Veo-3.1 via PaxSenix (free key, 30/min).', [['key', 'YOUR_PAXSENIX_KEY'], ['prompt', 'a cat dancing']]],
      ['videogen/paxsenix/grok-video', 'Generate video with Grok Video (PaxSenix).', [['key', 'YOUR_PAXSENIX_KEY'], ['prompt', 'drone shot over mountains']]],
      ['videogen/kvid/submit', 'Submit async txt2vid/img2vid job (KVID: wan/seedance/veo3.1).', [['key', 'YOUR_KVID_KEY'], ['prompt', 'sunset over ocean'], ['model', 'wan']]],
      ['videogen/kvid/status', 'Poll KVID job status/result.', [['key', 'YOUR_KVID_KEY'], ['jobId', 'job_xxx']]],
      ['videogen/nanogpt', 'Video via NanoGPT (veo3/sora/kling/wan models).', [['key', 'YOUR_NANOGPT_KEY'], ['prompt', 'neon city at night']]],
      ['videogen/vadoo', 'Topic->faceless video with voice+theme (Vadoo viral API).', [['key', 'YOUR_VADOO_KEY'], ['topic', 'Random AI Story']]],
    ], ],
    ['🎓 UniAbuja Portal', [
      ['uniabuja/status', 'Is the University of Abuja portal + transcript system up?', []],
      ['uniabuja/application-guide', 'Full application guide: undergraduate, postgraduate, distance learning (cached 6h).', []],
      ['uniabuja/application-guide/undergraduate', 'Undergraduate screening registration steps (JAMB + Remita payment).', []],
      ['uniabuja/application-guide/postgraduate', 'Postgraduate application steps.', []],
      ['uniabuja/application-guide/distance-learning', 'Distance Learning Centre application steps.', []],
      ['uniabuja/application-guide/institute-of-education', 'Institute of Education application info.', []],
      ['uniabuja/links', 'All official University of Abuja portal links + helpdesk contact.', []],
      ['uniabuja/portals', 'All 37 application portals (Undergraduate, Postgraduate, MBA, Remedial, DLC, centres...).', []],
    ], ],
    ['🌍 Mega Pack (Music/Games/Science/Crypto)', [
      ['lyrics/search', 'Search song lyrics (LRCLIB).', [['q', 'hello']]],
      ['lyrics', 'Get full lyrics for artist + track.', [['artist', 'Adele'], ['track', 'Hello']]],
      ['music/audius/trending', 'Trending tracks on Audius decentralized music.', [['limit', '10']]],
      ['music/audius/search', 'Search Audius tracks.', [['q', 'lofi']]],
      ['music/audius/playlists', 'Trending Audius playlists.', [['limit', '10']]],
      ['music/mb/artist', 'MusicBrainz artist search.', [['q', 'adele']]],
      ['music/mb/recording', 'MusicBrainz recording search.', [['q', 'hello']]],
      ['music/mb/release', 'MusicBrainz release/album search.', [['q', '25']]],
      ['music/deezer-artist', 'Deezer artist info (fans, albums).', [['id', '27']]],
      ['music/deezer-genre', 'Deezer genre list.', []],
      ['music/deezer-radio', 'Deezer radio stations.', []],
      ['music/deezer-album', 'Deezer album details.', [['id', '302127']]],
      ['game/dota/heroes', 'Dota 2 hero stats (OpenDota).', []],
      ['game/dota/hero', 'Dota 2 pro player search.', [['q', 'sumail']]],
      ['game/dota/promatches', 'Recent Dota 2 pro matches.', []],
      ['game/dota/live', 'Live Dota 2 games right now.', []],
      ['game/fortnite/news', 'Fortnite news (BR + modes).', []],
      ['game/fortnite/shop', 'Current Fortnite item shop.', []],
      ['game/fortnite/map', 'Fortnite map + POIs.', []],
      ['game/fortnite/banners', 'Fortnite banners.', []],
      ['game/mc/profile', 'Minecraft player profile (name, UUID, skin).', [['player', 'Notch']]],
      ['game/xbox/profile', 'Xbox gamertag lookup.', [['gamertag', 'Hello']]],
      ['game/steam/profile', 'Steam profile lookup.', [['steamid', '76561197960287930']]],
      ['game/mc/server', 'Minecraft server status (players, MOTD, version).', [['host', 'mc.hypixel.net']]],
      ['game/anime/search', 'Kitsu anime search.', [['q', 'frieren']]],
      ['game/anime/trending', 'Kitsu trending anime.', [['limit', '10']]],
      ['game/manga/kitsu', 'Kitsu manga search.', [['q', 'berserk']]],
      ['game/anime/trace', 'Reverse-image anime search (trace.moe) — which anime is this frame from?', [['url', 'https://….jpg']]],
      ['game/card/mtg', 'Magic: The Gathering card search.', [['name', 'dragon']]],
      ['game/card/pokemon', 'Pokemon TCG card search.', [['q', 'pikachu']]],
      ['space/launches', 'Upcoming rocket launches (LaunchLibrary).', [['limit', '5']]],
      ['space/astronauts', 'Astronauts currently in space.', []],
      ['space/nasa-images', 'NASA image library search.', [['q', 'mars']]],
      ['space/satellite', 'Satellite TLE orbit data (CelesTrak). ISS by default.', [['id', '25684']]],
      ['quakes/recent', 'Latest earthquakes worldwide (USGS).', [['limit', '10']]],
      ['quakes/big', 'Significant earthquakes (min magnitude).', [['min', '6']]],
      ['weather/met', 'Weather forecast by lat/lon (Met.no/Yr).', [['lat', '6.5'], ['lon', '3.4']]],
      ['weather/air', 'Air quality: PM10, PM2.5, US AQI by coordinates.', [['lat', '6.5'], ['lon', '3.4']]],
      ['weather/openmeteo', 'Current weather by coordinates (Open-Meteo).', [['lat', '6.5'], ['lon', '3.4']]],
      ['science/species', 'Species lookup by scientific name (GBIF).', [['name', 'Puma concolor']]],
      ['science/species/search', 'Species search (GBIF).', [['q', 'lion']]],
      ['science/observations', 'Recent wildlife observations (iNaturalist).', [['q', 'tiger']]],
      ['science/compound', 'Chemical compound properties (PubChem).', [['name', 'caffeine']]],
      ['science/papers', 'Academic paper search (Crossref).', [['q', 'artificial intelligence']]],
      ['science/journals', 'Academic journal search (Crossref).', [['q', 'sports']]],
      ['crypto/markets', 'Top crypto prices by market cap (CoinGecko).', [['limit', '10'], ['vs', 'usd']]],
      ['crypto/global', 'Global crypto market stats.', []],
      ['crypto/trending', 'Trending coins (CoinGecko).', []],
      ['crypto/feargreed', 'Bitcoin Fear & Greed Index.', [['limit', '5']]],
      ['crypto/gold', 'Gold price (XAU) in USD.', []],
      ['crypto/silver', 'Silver price (XAG) in USD.', []],
      ['crypto/price', 'Spot price for gold/silver/BTC/ETH etc (gold-api).', [['symbol', 'BTC']]],
      ['crypto/btc-ticker', 'BTC prices across world currencies (blockchain.info).', []],
      ['crypto/mempool', 'Bitcoin mempool status.', []],
      ['crypto/btc-fees', 'Recommended BTC transaction fees (mempool.space).', []],
      ['crypto/btc-blocks', 'Latest Bitcoin blocks.', []],
      ['crypto/btc-height', 'Current Bitcoin block height.', []],
      ['crypto/eth-gas', 'Ethereum network stats + gas price.', []],
      ['crypto/price-cg', 'Simple price check for any coins (CoinGecko).', [['ids', 'bitcoin,ethereum'], ['vs', 'usd']]],
      ['crypto/exchange/bitget', 'Bitget spot ticker.', [['symbol', 'BTCUSDT']]],
      ['crypto/exchange/gateio', 'Gate.io spot ticker.', [['symbol', 'BTC_USDT']]],
      ['crypto/exchange/mexc', 'MEXC spot ticker.', [['symbol', 'BTCUSDT']]],
      ['crypto/exchange/bitvavo', 'Bitvavo (EUR) ticker.', [['symbol', 'BTC-EUR']]],
      ['crypto/defi/chains', 'DeFi TVL by chain (DefiLlama).', []],
      ['crypto/defi/protocols', 'Top DeFi protocols by TVL.', []],
      ['crypto/defi/price', 'Token price via DefiLlama.', [['token', 'coingecko:bitcoin']]],
      ['fx/rates', 'Live FX rates for any base currency.', [['base', 'USD']]],
      ['fx/convert', 'Currency conversion.', [['from', 'USD'], ['to', 'NGN'], ['amount', '100']]],
      ['sports/nba/scoreboard', 'NBA scoreboard for today.', []],
      ['sports/wnba/scoreboard', 'WNBA scoreboard.', []],
      ['sports/nfl/scoreboard', 'NFL scoreboard.', []],
      ['sports/college-football/scoreboard', 'NCAAF scoreboard.', []],
      ['sports/soccer/scoreboard', 'Premier League scoreboard.', []],
      ['sports/soccer-la-liga/scoreboard', 'LaLiga scoreboard.', []],
      ['sports/soccer-serie-a/scoreboard', 'Serie A scoreboard.', []],
      ['sports/soccer-bundesliga/scoreboard', 'Bundesliga scoreboard.', []],
      ['sports/soccer-ligue-1/scoreboard', 'Ligue 1 scoreboard.', []],
      ['sports/soccer-ucl/scoreboard', 'Champions League scoreboard.', []],
      ['sports/team', 'Sports team search (TheSportsDB).', [['name', 'Arsenal']]],
      ['sports/player', 'Sports player search.', [['name', 'Ronaldo']]],
      ['sports/next-events', 'Next events in a league.', [['league', '4328']]],
      ['sports/last-events', 'Recent results in a league.', [['league', '4328']]],
      ['sports/football/bundesliga', 'Bundesliga matches (OpenLigaDB).', []],
      ['tools/ipinfo', 'IP info: self or any IP (ipinfo.io).', [['ip', '8.8.8.8']]],
      ['tools/geoip', 'Reverse geocode coordinates to city/country.', [['lat', '6.5'], ['lon', '3.4']]],
      ['tools/time', 'Current time in any timezone.', [['tz', 'Africa/Lagos']]],
      ['tools/timezones', 'List all IANA timezones.', []],
      ['tools/dns', 'DNS records for a domain (HackerTarget).', [['domain', 'google.com']]],
      ['tools/pagelinks', 'Extract all links from a page (HackerTarget).', [['url', 'https://example.com']]],
      ['tools/headers', 'HTTP headers of a site (HackerTarget).', [['url', 'https://example.com']]],
      ['tools/uuid', 'Random UUID generator.', []],
      ['tools/now-ip', 'Your current public IP.', []],
      ['tools/httpbin-ip', 'Echo caller IP (httpbin).', []],
      ['tools/delay-test', 'Latency test endpoint (~1s response).', []],
      ['tools/anything', 'Echo request args/origin.', []],
      ['tools/countries', 'ISO country list (CountriesNow).', []],
      ['food/product', 'Food product lookup by barcode (OpenFoodFacts).', [['barcode', '3017620422003']]],
      ['book/search', 'Book search (Open Library).', [['q', 'tolkien']]],
      ['image/wallpaper', 'Wallpaper search (Wallhaven).', [['q', 'mountain']]],
      ['image/daily', 'Curated photo list (Picsum).', [['limit', '10']]],
      ['fun/dadjoke', 'Random dad joke or search by term.', [['term', 'dog']]],
      ['fun/geekjoke', 'Geek joke.', []],
      ['fun/chuck', 'Chuck Norris joke (optional category).', [['category', 'dev']]],
      ['fun/chuck-categories', 'Chuck Norris joke categories.', []],
      ['fun/quote/daily', 'Quote of the day (FavQs).', []],
      ['fun/quote/random', 'Random quote (QuotesHub).', []],
      ['fun/quotes/dummy', 'Random quote (DummyJSON).', []],
      ['fake/user', 'Random fake user profiles.', [['count', '3']]],
      ['fake/product', 'Fake store product.', [['id', '1']]],
      ['fake/products', 'Fake store catalog.', []],
      ['fake/store-users', 'Fake store users.', [['limit', '10']]],
      ['fake/recipes', 'Recipes with calories/time (DummyJSON).', [['q', 'pizza']]],
      ['fun/yesno', 'Yes/No answer with GIF.', []],
      ['fun/dog', 'Random dog picture.', []],
      ['fun/cat', 'Random cat picture.', []],
      ['fun/cat-pics', 'Random cat picture (cataas).', []],
      ['fun/fox', 'Random fox picture.', []],
      ['fun/shibe', 'Random shibe pictures.', [['count', '3']]],
      ['fun/cat-fact', 'Random cat fact.', []],
      ['fun/dogfact', 'Random dog fact.', []],
      ['fun/cocktail/random', 'Random cocktail recipe.', []],
      ['fun/cocktail', 'Cocktail search by name.', [['name', 'margarita']]],
      ['fun/meal/random', 'Random meal recipe.', []],
      ['fun/meal', 'Meal search by name.', [['name', 'arrabiata']]],
      ['fun/useless-fact', 'Useless fact.', []],
      ['fun/advice', 'Random advice.', []],
      ['fun/advice-slip', 'Random advice (adviceslip).', []],
      ['fun/insult', 'Evil insult generator.', []],
      ['fun/riddle', 'Random riddle with answer.', []],
      ['fun/trivia', 'Trivia questions with options.', [['limit', '5']]],
      ['fun/joke', 'Random joke (JokeAPI, optional safe mode).', [['safe', 'true']]],
      ['fun/word', 'Random word by length.', [['length', '5']]],
      ['fun/define', 'Dictionary definition.', [['word', 'serendipity']]],
      ['fun/synonyms', 'Synonyms for a word.', [['word', 'fast']]],
      ['fun/urban', 'Urban Dictionary definition.', [['term', 'based']]],
      ['fun/name-age', 'Predict age from a first name.', [['name', 'michael']]],
      ['fun/name-gender', 'Predict gender from a first name.', [['name', 'michael']]],
      ['fun/name-country', 'Predict nationality from a first name.', [['name', 'chinedu']]],
      ['fun/bored', 'Random activity suggestion.', [['type', 'social']]],
      ['fun/bored-type', 'Activity by type.', [['type', 'relaxation']]],
      ['fun/kanye', 'Random Kanye West quote.', []],
      ['fun/aww', 'Top r/aww posts today.', []],
      ['fun/meme', 'Top r/memes posts today.', []],
      ['fun/earthporn', 'Top r/EarthPorn posts today.', []],
      ['fun/hot-posts', 'Hot posts from any subreddit.', [['sub', 'technology']]],
      ['fun/xkcd', 'Latest xkcd comic.', []],
      ['fun/xkcd-random', 'Random xkcd comic.', []],
      ['geo/holidays', 'Public holidays by country/year.', [['country', 'NG'], ['year', '2026']]],
      ['geo/next-holiday', 'Next upcoming holidays for a country.', [['country', 'US']]],
      ['geo/countries-list', 'List of countries with holiday data.', []],
      ['geo/universities', 'Universities by country.', [['country', 'nigeria']]],
      ['geo/country', 'Country info by name (RestCountries).', [['name', 'nigeria']]],
    ], ],
    ['💄 AI Face Swap (Live3D)', [
      ['faceswap', 'AI face swap between two face photos ?source=&face= (30-120s).', [['source', 'https://…/face1.jpg'], ['face', 'https://…/face2.jpg']], ],
      ['faceswap/health', 'Check the face-swap bridge status.', [], ],
    ], ],
    ['🧰 Tools', [
      ['tools/define', 'Dictionary definition with phonetics & examples.', [['word', 'English word']]],
      ['tools/urbandict', 'Urban Dictionary definitions (slang).', [['word', 'Slang term']]],
      ['tools/base64', 'Base64 encode/decode.', [['text', 'Input'], ['mode', 'encode (default) | decode']]],
      ['tools/hash', 'MD5 + SHA1 + SHA256 of any text at once.', [['text', 'Input']]],
      ['tools/uuid', 'Generate a random UUID v4.', []],
      ['tools/password', 'Generate a strong random password.', [['length', 'Length (default 16, max 64)']]],
      ['tools/ip', 'Look up any IP: country, city, ISP, timezone.', [['ip', 'IP address']]],
      ['tools/geo', 'Geocode any place name → latitude/longitude.', [['q', 'Place name']]],
      ['tools/time', 'Current time in any timezone (default Africa/Lagos).', [['tz', 'IANA timezone']]],
      ['tools/count', 'Count characters, words and lines of text.', [['text', 'Input']]],
    ]],
    ['📊 Info & Data', [
      ['info/weather', 'Live weather for any city (temp, wind, condition).', [['city', 'City name']]],
      ['info/fx', 'Foreign exchange rates & conversion (supports NGN, GHS, KES...).', [['from', 'Base currency (default USD)'], ['to', 'Target currency (default NGN)'], ['amount', 'Amount to convert']]],
      ['info/crypto', 'Live crypto prices in USD (bitcoin, ethereum, ...).', [['ids', 'Comma-separated coin ids']]],
      ['info/github', 'GitHub user profile stats.', [['user', 'GitHub username']]],
      ['info/github/repos', "GitHub user's 5 most recently updated repos.", [['user', 'GitHub username']]],
      ['info/ip', 'Your public IP address.', []],
      ['info/number', 'Fun fact about any number.', [['n', 'A number']]],
      ['info/agify', 'Predict the age of a name.', [['name', 'First name']]],
      ['info/nationalize', 'Predict the nationality of a name.', [['name', 'First name']]],
    ]],
    ['🎉 Fun & Media', [
      ['fun/quote', 'Random inspirational quote.', []],
      ['fun/joke', 'Random clean joke (setup + punchline).', []],
      ['fun/joke2', 'Random joke, second provider.', []],
      ['fun/advice', 'Random life advice.', []],
      ['fun/meme', 'Random meme with title & image URL.', []],
      ['fun/dog', 'Random dog picture.', []],
      ['fun/cat', 'Random cat picture.', []],
      ['fun/riddle', 'Random riddle with answer.', []],
      ['fun/truth', 'Random truth-or-dare truth question.', []],
      ['fun/dare', 'Random dare challenge.', []],
      ['fun/ship', 'Ship two names — love percentage meter.', [['a', 'First name'], ['b', 'Second name']]],
      ['fun/iq', 'Rate an IQ (for fun).', []],
    ]],
    ['⬇️ More Downloads', [
      ['download/tiktok', 'TikTok video: HD video + audio + author info.', [['url', 'TikTok link']]],
      ['download/facebook', 'Facebook video direct download URL.', [['url', 'Facebook link']]],
      ['download/twitter', 'X/Twitter video from any tweet.', [['url', 'Tweet link']]],
    ]],
    ['🔑 Account', [
      ['stats', "Your key's usage: calls made, plan, limits.", []],
      ['stats/today', "Today's usage: used/remaining against your daily limit.", []],
      ['stats/endpoints', 'List every live endpoint path on the API.', []],
      ['ping', 'Simple connectivity check — returns pong + server time.', []],
    ]],
    ['🎬 Movies', [
      ['movie/search', 'Search any movie by title (IMDb data: rating, poster, year).', [['q', 'Movie title']]],
      ['movie/popular', 'Currently popular movies catalog.', [['page', 'Page number (100 per page)']]],
      ['movie/top', 'Top-rated movies catalog.', [['page', 'Page number']]],
      ['movie/trending', 'Trending movies right now.', []],
      ['movie/info', 'Full movie details: cast, director, runtime, awards, trailer, poster.', [['id', 'IMDb id (e.g. tt4154796)']]],
      ['movie/watch', 'Where to watch a movie: streaming providers, trailer, JustWatch link.', [['id', 'IMDb id']]],
      ['movie/random', 'Random movie suggestion.', []],
      ['movie/genre', 'Browse movies by genre (Action, Comedy, Horror...).', [['genre', 'Genre name']]],
      ['movie/scrape', 'Scrape any movie site: extracts direct video links (.mp4/.m3u8), embedded players, subtitles.', [['url', 'Movie page URL']]],
      ['movie/download', 'Proxy-download a direct video link (≤80MB) — returns the file bytes.', [['url', 'Direct video URL (.mp4/.mkv/.m3u8)']], ],
    ]],
['🅼 MovieBox', [
    ['moviebox/search', 'Search MovieBox titles.', [['q', 'Search keyword'], ['page', 'Page number']]],
    ['moviebox/trending', 'What is trending on MovieBox now.', [['page', 'Page'], ['perPage', 'Results per page']]],
    ['moviebox/catalog', 'Browse the full MovieBox catalog by type.', [['type', 'movie or series'], ['page', 'Page'], ['perPage', 'Results per page'], ['genre', 'Optional genre filter']]],
    ['moviebox/info', 'Title info + trailer + direct play URL.', [['id', 'subjectId'], ['slug', 'detailPath slug'], ['q', 'Or search by title']]],
    ['moviebox/play', 'Direct stream URL (mp4).', [['id', 'subjectId'], ['slug', 'detailPath slug'], ['q', 'Or search by title']]],
    ['moviebox/related', 'Recommended titles for a subject.', [['id', 'subjectId'], ['page', 'Page'], ['perPage', 'Results per page']]],
    ['moviebox/suggest', 'Search suggestions as you type.', [['q', 'Partial title']]],
    ['moviebox/everyone-search', 'What everyone is searching right now.', []],
    ['moviebox/rankings', 'Streaming platforms available on MovieBox.', []],
      ['moviebox/download', 'FULL movie download links (1080p/720p/480p/360p, real files not previews).', [['q', 'Movie title'], ['id', 'subjectId']]],
  ]],

    ['📺 Series', [
      ['series/search', 'Search any TV series by title.', [['q', 'Series title']]],
      ['series/popular', 'Currently popular series catalog.', [['page', 'Page number']]],
      ['series/top', 'Top-rated series catalog.', [['page', 'Page number']]],
      ['series/trending', 'Trending series right now.', []],
      ['series/info', 'Full series details: cast, rating, seasons overview.', [['id', 'IMDb id (e.g. tt0944947)']]],
      ['series/episodes', 'Every episode by season: titles, air dates, overviews, thumbnails.', [['id', 'IMDb id']]],
      ['series/random', 'Random series suggestion.', []],
    ]],
    ['🤖 AI Extra', [
      ['ai/chat2', 'Friendly short-answer chatbot (second style).', [['q', 'Your message']]],
      ['ai/code', 'Generate clean code for any request.', [['q', 'What to code']]],
      ['ai/debug', 'Find and fix bugs in code.', [['q', 'Code to debug']]],
      ['ai/email', 'Write a professional email.', [['q', 'Email topic']]],
      ['ai/essay', 'Short 150-word essay on any topic.', [['q', 'Essay topic']]],
      ['ai/poem', 'Poem about anything.', [['q', 'Poem topic']]],
      ['ai/story', 'Very short story (100 words).', [['q', 'Story idea']]],
      ['ai/song', 'Song lyrics (verse + chorus).', [['q', 'Song idea']]],
      ['ai/tweet', 'One viral-style tweet (max 280 chars).', [['q', 'Tweet topic']]],
      ['ai/youtube-title', '5 catchy YouTube titles.', [['q', 'Video topic']]],
      ['ai/caption', '3 Instagram captions with emojis.', [['q', 'Caption topic']]],
      ['ai/hashtags', '10 relevant hashtags.', [['q', 'Topic']]],
      ['ai/grammar', 'Fix grammar and spelling.', [['q', 'Text to correct']]],
      ['ai/simplify', 'Explain like you are 10.', [['q', 'Complex text']]],
      ['ai/ideas', '5 creative ideas about anything.', [['q', 'Topic']]],
      ['ai/sentiment', 'Classify text sentiment: positive/negative/neutral.', [['q', 'Text to analyze']]],
      ['ai/summarize-url', 'Summarize any web page in 3 sentences.', [['url', 'Page URL']]],
      ['ai/quote', 'Original inspirational quote on a topic.', [['topic', 'Quote topic']]],
      ['ai/emoji-story', 'Retell a story mostly in emojis.', [['q', 'Story']]],
    ]],
    ['🎨 Images', [
      ['image/flux', 'Generate AI art from a prompt (Flux engine).', [['prompt', 'Image description']]],
      ['image/photo', 'Real photo by keyword (LoremFlickr).', [['keyword', 'Photo keyword (e.g. lagos, cat)']]],
      ['image/avatar', 'Generated avatar (13 DiceBear styles).', [['seed', 'Any seed text (optional)']]],
      ['image/robohash', 'Robot/monster avatar from any seed.', [['seed', 'Any seed text (optional)']]],
      ['image/picsum', 'Random high-quality photo by size.', [['w', 'Width'], ['h', 'Height'], ['seed', 'Seed (optional)']]],
      ['image/placeholder', 'Custom placeholder image.', [['w', 'Width'], ['h', 'Height'], ['bg', 'Hex bg color'], ['text', 'Text on image']]],
    ]],
    ['📊 Data Extra', [
      ['info/weather2', 'Detailed weather: feels-like, humidity, wind (wttr.in).', [['city', 'City name']]],
      ['info/air', 'Air quality: AQI, PM2.5, PM10 for any place.', [['q', 'Place name (or lat/lon)']]],
      ['info/holiday', 'Next 5 public holidays for any country.', [['country', 'Country code (NG, US...)']]],
      ['info/npm', 'npm package info: version, description, license.', [['package', 'Package name']]],
      ['info/pypi', 'PyPI package info.', [['package', 'Package name']]],
      ['info/iss', 'Live ISS location + map link.', []],
      ['info/space-people', 'People currently in space.', []],
      ['info/catfact', 'Random cat fact.', []],
      ['info/dogfact', 'Random dog fact.', []],
      ['info/word', 'Random word.', []],
      ['info/meal', 'Random meal with recipe.', []],
      ['info/cocktail', 'Random cocktail recipe.', []],
      ['info/uni', 'Universities in any country.', [['country', 'Country name']]],
      ['info/gender', 'Predict gender of a name.', [['name', 'First name']]],
      ['info/lyrics', 'Song lyrics (LRCLIB database).', [['track', 'Track name'], ['artist', 'Artist (optional)']]],
      ['info/country', 'Full country info: capital, population, currency, languages.', [['name', 'Country name']]],
      ['info/timezone', 'Exact time for any timezone (WorldTimeAPI).', [['tz', 'IANA timezone (e.g. Asia/Tokyo)']]],
      ['info/bible', 'Bible verse lookup.', [['verse', 'Reference (e.g. John 3:16)']]],
      ['info/dogbreed', 'Dog breeds list or photo by breed.', [['breed', 'Breed name (optional)']]],
      ['info/color', 'Color converter: hex → rgb/hsl + brightness.', [['hex', 'Hex color (e.g. ff7a59)']]],
      ['info/github-org', 'GitHub organization stats.', [['org', 'Org name']]],
      ['info/reddit', 'Reddit post info from any reddit URL.', [['url', 'Reddit link']]],
    ]],
    ['🧰 Tools Extra', [
      ['tools/case', 'Text case converter: upper/lower/title/camel/snake/kebab.', [['text', 'Input'], ['mode', 'Case mode']]],
      ['tools/reverse', 'Reverse any text.', [['text', 'Input']]],
      ['tools/slug', 'URL slug generator.', [['text', 'Input']]],
      ['tools/random', 'Random number in a range.', [['min', 'Min'], ['max', 'Max']]],
      ['tools/coin', 'Flip a coin.', []],
      ['tools/dice', 'Roll dice (custom sides & count).', [['sides', 'Sides (default 6)'], ['count', 'Number of dice']]],
      ['tools/timestamp', 'Unix timestamp ⇄ date converter.', [['ts', 'Unix timestamp (optional)']]],
      ['tools/urlencode', 'URL encode/decode.', [['text', 'Input'], ['mode', 'encode | decode']]],
      ['tools/json', 'JSON validator + pretty printer.', [['text', 'JSON string']]],
      ['tools/regex', 'Test a regex against text — all matches.', [['text', 'Text'], ['pattern', 'Regex pattern']]],
      ['tools/lorem', 'Lorem ipsum generator.', [['words', 'Word count (default 30)']]],
      ['tools/morse', 'Morse code encoder/decoder.', [['text', 'Input'], ['mode', 'encode | decode']]],
      ['tools/roman', 'Number → Roman numerals.', [['n', 'Number (1-3999)']]],
      ['tools/binary', 'Text ⇄ binary converter.', [['text', 'Input'], ['mode', 'encode | decode']]],
      ['tools/caesar', 'Caesar cipher encoder/decoder.', [['text', 'Input'], ['shift', 'Shift (default 3)'], ['mode', 'encode | decode']]],
      ['tools/echo', 'Echo back your text.', [['text', 'Input']]],
    ]],
    ['🕸️ Web Extra', [
      ['web/status', 'Check if any website is up + response time.', [['url', 'Site URL']]],
      ['web/headers', 'Show your request headers as the API sees them.', []],
      ['web/meta', 'Page metadata: title, description, og:image.', [['url', 'Page URL']]],
      ['web/title', 'Just the page title of any URL.', [['url', 'Page URL']]],
      ['web/archive', 'Wayback Machine snapshot lookup.', [['url', 'Page URL']]],
      ['web/rss', 'Read any RSS/Atom feed — latest items.', [['url', 'Feed URL']]],
      ['web/links', 'Extract all links from a page.', [['url', 'Page URL']]],
      ['web/dns', 'DNS records for any domain (A/AAAA via Cloudflare).', [['domain', 'Domain name']]],
      ['web/myip', 'Your IP + country, city, ISP.', []],
      ['web/robots', 'Read any site’s robots.txt.', [['url', 'Site URL']]],
    ]],
    ['🎉 Fun Extra', [
      ['fun/8ball', 'Magic 8-ball answers your yes/no question.', [['q', 'Your question']]],
      ['fun/pickup', 'Cheesy pickup line.', []],
      ['fun/insult', 'Playful insult (PG-13).', []],
      ['fun/compliment', 'Wholesome compliment.', []],
      ['fun/useless', 'Useless but fun fact.', []],
      ['fun/bored', 'Activity suggestion when bored.', []],
      ['fun/fox', 'Random fox picture.', []],
      ['fun/shibe', 'Random shiba inu picture.', []],
      ['fun/username', 'Cool random username idea.', []],
      ['fun/emoji', 'Random emoji blast.', [['count', 'How many (default 5)']]],
      ['fun/wyr', 'Would-you-rather question.', []],
      ['fun/roast', 'Light-hearted roast.', []],
      ['fun/lucky', 'Lucky number, color & message of the day.', []],
      ['fun/zodiac', 'Zodiac sign dates + daily vibe.', [['sign', 'Sign name (optional)']]],
      ['fun/mood', 'Random mood + soundtrack match.', []],
    ]],
    ['⬇️ Downloads Extra', [
      ['download/youtube-info', 'YouTube video metadata + thumbnail (oEmbed).', [['url', 'YouTube link']]],
      ['download/yt-thumbnail', 'All thumbnail sizes for a YouTube video.', [['url', 'YouTube link']]],
      ['download/tiktok-audio', 'TikTok sound/audio direct URL.', [['url', 'TikTok link']]],
      ['download/direct', 'Proxy-download any file (≤60MB).', [['url', 'Direct file URL']]],
      ['aio/audio', 'Extract just the audio track from any supported link.', [['url', 'Video link']]],
      ['aio/info', 'Check if a link is supported by the aio downloader.', [['url', 'Any video link']]],
      ['download/x-info', 'X/Twitter tweet info: text, author, media count.', [['url', 'Tweet link']]],
      ['download/fb-info', 'Facebook video info + thumbnail.', [['url', 'Facebook link']]],
    ]],
['🌐 Social Media', [
    ['tiktok', 'TikTok video: full metadata + HD no-watermark download links + audio.', [['url', 'TikTok video URL'], ], ],
    ['tiktok/download', 'Stream a TikTok video directly (proxy download, ≤80MB).', [['url', 'TikTok video URL'], ], ],
    ['instagram/info', 'Instagram post/reel metadata: thumbnail, caption, likes, shortcode.', [['url', 'Instagram post URL'], ], ],
    ['instagram/media', 'Instagram media extraction: og:video/og:image direct URL when exposed.', [['url', 'Instagram post URL'], ], ],
    ['twitter', 'X/Twitter tweet: text, author, stats, images and direct MP4 video links.', [['url', 'Tweet URL (x.com or twitter.com)'], ], ],
    ['facebook', 'Facebook video: direct HD download URL (watch, videos/, reel/ links).', [['url', 'Facebook video URL'], ], ],
    ['snapchat', 'Snapchat Spotlight/story: direct MP4 (cf-st CDN) + all media variants.', [['url', 'Snapchat spotlight/story URL'], ], ],
    ['snapchat/download', 'Stream a Snapchat spotlight video directly (proxy download, ≤80MB).', [['url', 'Snapchat spotlight URL'], ], ],
    ['youtube', 'YouTube video download: choose quality (e.g. 360/720), returns googlevideo URL + size.', [['url', 'YouTube video URL'], ['quality', 'e.g. 360, 720, 1080']], ],
    ['youtube/search', 'YouTube search: top 15 results with videoId, title, duration.', [['q', 'Search query'], ], ],
    ]],
['₿ Crypto', [
    ['crypto/price', 'Live endpoint — try it in the playground.', [], ],
    ['crypto/bitcoin', 'Live endpoint — try it in the playground.', [], ],
    ['crypto/ethereum', 'Live endpoint — try it in the playground.', [], ],
    ['crypto/binance', 'Live endpoint — try it in the playground.', [], ],
    ['crypto/kraken', 'Live endpoint — try it in the playground.', [], ],
    ['crypto/gemini', 'Live endpoint — try it in the playground.', [], ],
    ['crypto/bitfinex', 'Live endpoint — try it in the playground.', [], ],
    ['crypto/coinlore', 'Live endpoint — try it in the playground.', [], ],
    ['crypto/coinpaprika', 'Live endpoint — try it in the playground.', [], ],
    ['crypto/blockchain', 'Live endpoint — try it in the playground.', [], ],
    ['crypto/blockcypher', 'Live endpoint — try it in the playground.', [], ],
    ['crypto/bybit-time', 'Live endpoint — try it in the playground.', [], ],
    ['crypto/kucoin', 'Live endpoint — try it in the playground.', [], ],
    ['crypto/upbit', 'Live endpoint — try it in the playground.', [], ],
], ],
['💱 Exchange Rates', [
    ['rates/latest', 'Live endpoint — try it in the playground.', [], ],
    ['rates/frankfurter', 'Live endpoint — try it in the playground.', [], ],
    ['rates/worldbank-pop', 'Live endpoint — try it in the playground.', [], ],
], ],
['🌦 Weather', [
    ['weather/open-meteo', 'Live endpoint — try it in the playground.', [], ],
    ['weather/sunrise', 'Live endpoint — try it in the playground.', [], ],
], ],
['👨‍💻 Dev Tools', [
    ['dev/github-user', 'Live endpoint — try it in the playground.', [], ],
    ['dev/github-user-info', 'Live endpoint — try it in the playground.', [], ],
    ['dev/github-zen', 'Live endpoint — try it in the playground.', [], ],
    ['dev/github-events', 'Live endpoint — try it in the playground.', [], ],
    ['dev/github-gists', 'Live endpoint — try it in the playground.', [], ],
    ['dev/npm', 'Live endpoint — try it in the playground.', [], ],
    ['dev/npm-info', 'Live endpoint — try it in the playground.', [], ],
    ['dev/stackexchange', 'Live endpoint — try it in the playground.', [], ],
    ['dev/stack-search', 'Live endpoint — try it in the playground.', [], ],
    ['dev/macvendor', 'Live endpoint — try it in the playground.', [], ],
], ],
['🎉 Fun & Random', [
    ['fun/joke', 'Live endpoint — try it in the playground.', [], ],
    ['fun/joke2', 'Live endpoint — try it in the playground.', [], ],
    ['fun/dadjoke', 'Live endpoint — try it in the playground.', [], ],
    ['fun/chucknorris', 'Live endpoint — try it in the playground.', [], ],
    ['fun/kanye', 'Live endpoint — try it in the playground.', [], ],
    ['fun/advice', 'Live endpoint — try it in the playground.', [], ],
    ['fun/catfact', 'Live endpoint — try it in the playground.', [], ],
    ['fun/stoic', 'Live endpoint — try it in the playground.', [], ],
    ['fun/quotes', 'Live endpoint — try it in the playground.', [], ],
    ['fun/trivia', 'Live endpoint — try it in the playground.', [], ],
    ['fun/xkcd', 'Live endpoint — try it in the playground.', [], ],
    ['fun/bored', 'Live endpoint — try it in the playground.', [], ],
    ['fun/dog', 'Live endpoint — try it in the playground.', [], ],
    ['fun/cat', 'Live endpoint — try it in the playground.', [], ],
    ['fun/afro-random', 'Live endpoint — try it in the playground.', [], ],
    ['fun/cocktail', 'Live endpoint — try it in the playground.', [], ],
    ['fun/meal', 'Live endpoint — try it in the playground.', [], ],
    ['fun/waifu', 'Live endpoint — try it in the playground.', [], ],
    ['fun/mtg', 'Live endpoint — try it in the playground.', [], ],
    ['fun/mtg-search', 'Live endpoint — try it in the playground.', [], ],
    ['fun/imgflip', 'Live endpoint — try it in the playground.', [], ],
    ['fun/quote-api', 'Live endpoint — try it in the playground.', [], ],
    ['fun/pokedex', 'Live endpoint — try it in the playground.', [], ],
    ['fun/pokedex-search', 'Live endpoint — try it in the playground.', [], ],
], ],
['🌍 Knowledge & Info', [
    ['info/wikipedia', 'Live endpoint — try it in the playground.', [], ],
    ['info/wikipedia-info', 'Live endpoint — try it in the playground.', [], ],
    ['info/dictionary', 'Live endpoint — try it in the playground.', [], ],
    ['info/dictionary-word', 'Live endpoint — try it in the playground.', [], ],
    ['info/countries', 'Live endpoint — try it in the playground.', [], ],
    ['info/countries-list', 'Live endpoint — try it in the playground.', [], ],
    ['info/holidays', 'Live endpoint — try it in the playground.', [], ],
    ['info/universities', 'Live endpoint — try it in the playground.', [], ],
    ['info/tvmaze', 'Live endpoint — try it in the playground.', [], ],
    ['info/spaceflight', 'Live endpoint — try it in the playground.', [], ],
    ['info/hn-top', 'Live endpoint — try it in the playground.', [], ],
    ['info/hn-front', 'Live endpoint — try it in the playground.', [], ],
    ['info/warframe', 'Live endpoint — try it in the playground.', [], ],
    ['info/countries-fact', 'Live endpoint — try it in the playground.', [], ],
    ['info/spacex', 'Live endpoint — try it in the playground.', [], ],
    ['info/dailymotion', 'Live endpoint — try it in the playground.', [], ],
    ['info/podcast', 'Live endpoint — try it in the playground.', [], ],
    ['info/spreaker', 'Live endpoint — try it in the playground.', [], ],
    ['info/roblx-games', 'Live endpoint — try it in the playground.', [], ],
    ['info/crypto-fear-greed', 'Live endpoint — try it in the playground.', [], ],
    ['info/iss-now', 'Live endpoint — try it in the playground.', [], ],
    ['info/nasa-epic', 'Live endpoint — try it in the playground.', [], ],
    ['info/quiz-countries', 'Live endpoint — try it in the playground.', [], ],
], ],
['⚽ Sports', [
    ['sports/espn-soccer', 'Live endpoint — try it in the playground.', [], ],
    ['sports/chess-player', 'Live endpoint — try it in the playground.', [], ],
    ['sports/chess-titled', 'Live endpoint — try it in the playground.', [], ],
    ['sports/iss', 'Live endpoint — try it in the playground.', [], ],
    ['sports/iss-info', 'Live endpoint — try it in the playground.', [], ],
], ],
['🌸 Anime', [
    ['anime/tcgdex', 'Live endpoint — try it in the playground.', [], ],
    ['anime/tcgdex-info', 'Live endpoint — try it in the playground.', [], ],
], ],
['🛠 Utility', [
    ['tools/pwned-check', 'Live endpoint — try it in the playground.', [], ],
    ['tools/ipinfo', 'Live endpoint — try it in the playground.', [], ],
    ['tools/ipinfo-check', 'Live endpoint — try it in the playground.', [], ],
    ['tools/ip-api', 'Live endpoint — try it in the playground.', [], ],
    ['tools/covid', 'Live endpoint — try it in the playground.', [], ],
    ['tools/covid-global', 'Live endpoint — try it in the playground.', [], ],
    ['tools/translate', 'Live endpoint — try it in the playground.', [], ],
    ['tools/lyrics', 'Live endpoint — try it in the playground.', [], ],
    ['tools/lyrics-search', 'Live endpoint — try it in the playground.', [], ],
    ['tools/sunrise-sunset', 'Live endpoint — try it in the playground.', [], ],
    ['tools/dns-info', 'Live endpoint — try it in the playground.', [], ],
    ['tools/dns-lookup', 'Live endpoint — try it in the playground.', [], ],
    ['tools/ipapi-co', 'Live endpoint — try it in the playground.', [], ],
    ['tools/nager-holiday', 'Live endpoint — try it in the playground.', [], ],
    ['tools/covid-vaccine', 'Live endpoint — try it in the playground.', [], ],
    ['tools/universities-ng', 'Live endpoint — try it in the playground.', [], ],
    ['tools/github-user-data', 'Live endpoint — try it in the playground.', [], ],
], ],
['⚽ Sports (Live Scores, TV & Streaming Info)', [
    ['sports/livescore', 'Live + today matches for any sport ?sport= (Livescore).', [], ],
    ['sports/livescore/football', 'All football matches today with scores.', [], ],
    ['sports/livescore/live', 'Matches in play right now.', [], ],
    ['sports/livescore/soccer', 'Soccer live + upcoming.', [], ],
    ['sports/livescore/basketball', 'Basketball live + upcoming (NBA etc).', [], ],
    ['sports/livescore/tennis', 'Tennis live scores.', [], ],
    ['sports/livescore/cricket', 'Cricket live scores.', [], ],
    ['sports/livescore/hockey', 'Ice hockey live scores.', [], ],
    ['sports/livescore/tv', 'Matches on TV today with channel listings.', [], ],
    ['sports/fotmob/matches', 'All matches for a date ?date= (FotMob, 90+ leagues).', [], ],
    ['sports/fotmob/match', 'Match details: events, lineups, stats ?id=.', [], ],
    ['sports/fotmob/highlights', 'Finished matches (highlight candidates) ?date=.', [], ],
    ['sports/epl/scoreboard', 'ESPN SPORTS league feed (scoreboard).', [], ],
    ['sports/laliga/scoreboard', 'ESPN SPORTS league feed (scoreboard).', [], ],
    ['sports/mls/scoreboard', 'ESPN SPORTS league feed (scoreboard).', [], ],
    ['sports/ucl/scoreboard', 'ESPN SPORTS league feed (scoreboard).', [], ],
    ['sports/nba/scoreboard', 'ESPN SPORTS league feed (scoreboard).', [], ],
    ['sports/nfl/scoreboard', 'ESPN SPORTS league feed (scoreboard).', [], ],
    ['sports/mlb/scoreboard', 'ESPN SPORTS league feed (scoreboard).', [], ],
    ['sports/nhl/scoreboard', 'ESPN SPORTS league feed (scoreboard).', [], ],
    ['sports/ufc/scoreboard', 'ESPN SPORTS league feed (scoreboard).', [], ],
    ['sports/espn-scoreboard', 'ESPN scoreboard for any league ?league=epl|laliga|mls|ucl|nba|nfl|mlb|nhl|ufc.', [], ],
    ['sports/epl/news', 'ESPN SPORTS league feed (scoreboard).', [], ],
    ['sports/laliga/news', 'ESPN SPORTS league feed (scoreboard).', [], ],
    ['sports/mls/news', 'ESPN SPORTS league feed (scoreboard).', [], ],
    ['sports/ucl/news', 'ESPN SPORTS league feed (scoreboard).', [], ],
    ['sports/nba/news', 'ESPN SPORTS league feed (scoreboard).', [], ],
    ['sports/nfl/news', 'ESPN SPORTS league feed (scoreboard).', [], ],
    ['sports/mlb/news', 'ESPN SPORTS league feed (scoreboard).', [], ],
    ['sports/nhl/news', 'ESPN SPORTS league feed (scoreboard).', [], ],
    ['sports/ufc/news', 'ESPN SPORTS league feed (scoreboard).', [], ],
    ['sports/espn-standings', 'League table ?league= (ESPN).', [], ],
    ['sports/watch', 'Where to watch: official TV channels per upcoming match.', [], ],
], ],
['🎬 NetNaija (Movies & Series Downloads)', [
    ['netnaija/latest', 'Latest movies & series added on NetNaija (?page=2 for more).', [['page', '1']], ],
    ['netnaija/search', 'Search NetNaija catalog ?q=title.', [['q', 'chicago']], ],
    ['netnaija/movies', 'Browse movie category (?page=).', [['page', '1']], ],
    ['netnaija/series', 'Browse TV-series category (?page=).', [['page', '1']], ],
    ['netnaija/info', 'Title details + all episode/file links ?slug=.', [['slug', 'chicago-fire-s15-tv-series']], ],
    ['netnaija/download', 'Direct download URL ?slug=&n=episode (resolves wideshares→signed direct link, short-TTL).', [['slug', 'chicago-fire-s15-tv-series'], ['n', '1']], ],
    ['netnaija/resolve', 'Resolve any wideshares.org/download.php link to its direct URL ?u=.', [['u', 'wideshares.org/download.php?path=...']], ],
], ],
['📰 News (Local & International, with Images)', [
    ['news/punch', 'The Punch (Nigeria) — latest with images.', [], ],
    ['news/vanguard', 'Vanguard (Nigeria) — latest with images.', [], ],
    ['news/channels', 'Channels TV (Nigeria) — latest with images.', [], ],
    ['news/nigeria', 'All Nigerian sources combined, newest first.', [], ],
    ['news/bbc', 'BBC News (World) — with images.', [], ],
    ['news/sky', 'Sky News (World) — with images.', [], ],
    ['news/france24', 'France 24 (World) — with images.', [], ],
    ['news/abc', 'ABC News US — with images.', [], ],
    ['news/nypost', 'NY Post (World/Business) — with images.', [], ],
    ['news/latimes', 'LA Times World — with images.', [], ],
    ['news/world', 'All international sources combined, newest first.', [], ],
    ['news/all', 'Everything (local + international) ?region=nigeria|international.', [], ],
    ['news/search', 'Search across all feeds ?q=keyword.', [['q', 'economy']], ],
], ],
['🤖 AI Studio (Claude + Auto-Failover)', [
    ['ai/claude', 'Chat with Claude (?q=) — Claude 3 via Omegatech.', [['q', 'hello']], ],
    ['ai/deepseek', 'Chat with DeepSeek V3.2 (?q=).', [['q', 'hello']], ],
    ['ai/image2', 'AI image generation — Pollinations (?prompt=).', [['prompt', 'cat astronaut']], ],
    ['ai/image-flux', 'AI image generation — FLUX via Omegatech (?prompt=).', [['prompt', 'neon city']], ],
    ['ai/explain', 'Explain any concept simply. (?q=).', [['q', 'topic']], ],
    ['ai/code', 'Generate working code from a description. (?q=).', [['q', 'topic']], ],
    ['ai/fix-code', 'Find and fix bugs in code. (?q=).', [['q', 'topic']], ],
    ['ai/explain-code', 'Explain what a snippet does. (?q=).', [['q', 'topic']], ],
    ['ai/essay', 'Write a short essay. (?q=).', [['q', 'topic']], ],
    ['ai/story', 'Write a creative short story. (?q=).', [['q', 'topic']], ],
    ['ai/poem', 'Write a poem. (?q=).', [['q', 'topic']], ],
    ['ai/rewrite', 'Rewrite text clearer & engaging. (?q=).', [['q', 'topic']], ],
    ['ai/grammar', 'Fix grammar & spelling. (?q=).', [['q', 'topic']], ],
    ['ai/paraphrase', 'Paraphrase text. (?q=).', [['q', 'topic']], ],
    ['ai/ideas', '10 creative ideas. (?q=).', [['q', 'topic']], ],
    ['ai/pros-cons', 'Pros and cons list. (?q=).', [['q', 'topic']], ],
    ['ai/recipe', 'Detailed recipe. (?q=).', [['q', 'topic']], ],
    ['ai/workout', 'Workout plan. (?q=).', [['q', 'topic']], ],
    ['ai/study-plan', 'Study plan. (?q=).', [['q', 'topic']], ],
    ['ai/email-draft', 'Professional email draft. (?q=).', [['q', 'topic']], ],
    ['ai/tweet', 'Viral-worthy tweet. (?q=).', [['q', 'topic']], ],
    ['ai/caption', '5 social captions. (?q=).', [['q', 'topic']], ],
    ['ai/slogan', '10 catchy slogans. (?q=).', [['q', 'topic']], ],
    ['ai/name-ideas', '10 name suggestions. (?q=).', [['q', 'topic']], ],
    ['ai/seo', 'SEO keywords + meta description. (?q=).', [['q', 'topic']], ],
    ['ai/interview', 'Interview Q&A prep. (?q=).', [['q', 'topic']], ],
    ['ai/resume', 'Improve resume text. (?q=).', [['q', 'topic']], ],
    ['ai/translate-smart', 'Smart translation. (?q=).', [['q', 'topic']], ],
], ],
['📤 Upload (File Hosting)', [
    ['upload (POST)', 'Upload a raw file → shareable link. Body = file bytes, Content-Type: application/octet-stream. ?host=gofile|uguu|tmpfiles (default: auto-failover), ?filename=. Max 100MB.', [], ],
    ['upload/hosts', 'List available upload hosts + limits.', [], ],
], ],
['📢 WhatsApp Channels', [
    ['channel/info', 'WhatsApp Channel info: name, followers, description, avatar from a channel link.', [['url', 'whatsapp.com/channel/... link or invite code'], ], ],
    ['channel/validate', 'Check whether a WhatsApp Channel invite code exists/valid.', [['url', 'channel link or invite code'], ], ],

    ['channel/react', 'Send a reaction to a WhatsApp Channel post from its invite link (uses linked bot session).', [['url', 'channel POST link: whatsapp.com/channel/<invite>/<id>'], ['emoji', 'emoji to react with']], ],
    ['channel/react2', 'React via Omegatech Rch (third-party session, queued): multiple emojis at once.', [['url', 'channel POST link'], ['emoji', 'comma-separated emojis, e.g. 🔥,❤️,💀']], ],    ]],
  ]
  let total = 0
  const epCard = (ep, desc, params) => {
    total++
    const qs = params.map(p => p[0] + '=...').join('&')
    const paramRows = params.length ? `<table><tr><th>Param</th><th>Required</th><th>Description</th></tr>` +
      params.map((p, i) => `<tr><td><code>${p[0]}</code></td><td>${i === 0 && /url|q|word|text|name|city|user|prompt|n(?!a)/.test(p[0]) && p[0] !== 'max' && p[0] !== 'amount' && p[0] !== 'mode' ? '✅' : '—'}</td><td>${p[1]}</td></tr>`).join('') + `</table>` : '<p class=desc>No parameters needed.</p>'
    const isFile = /play$|ytmp3|ytmp4|aio\/file/.test(ep)
    return `<div class=card id="${ep.replace('/', '-')}">
      <h2><span class="method">GET</span> ${ep} ${isFile ? '<span class="file">📄 returns file</span>' : ''}</h2>
      <div class=ep>/api/v1/${ep}${qs ? '?' + qs : ''}</div>
      <p class=desc>${desc}</p>
      ${paramRows}
      <details><summary>▶ Try it live</summary>
        <div class=try><input id="in-${total}" placeholder="${params.map(p => p[0]).join(' , ') || 'no params'}" value="${params.length ? (params[0][1].includes('YouTube') ? 'https://youtu.be/dQw4w9WgXcQ' : params[0][0] === 'q' ? 'hello world' : params[0][0] === 'city' ? 'lagos' : '') : ''}"><button onclick="run('${ep}','in-${total}',${isFile})">Execute</button><pre class=out id="out-${total}" style="display:none"></pre></div>
      </details>
    </div>`
  }
  const nav = CATS.map(([cat, eps], i) => `<button class="snav${i === 0 ? ' on' : ''}" onclick="showCat(${i},this)">${cat}<span>${eps.length}</span></button>`).join('')
  const sections = CATS.map(([cat, eps], i) => `<section class="catsec${i === 0 ? ' on' : ''}" id="cat-${i}"><h2 class=sec>${cat}</h2>` + eps.map(e => epCard(e[0], e[1], e[2])).join('') + `</section>`).join('')

  return `<!DOCTYPE html><html lang=en><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<title>LUMINA API — Documentation (650 Endpoints)</title>
<style>
@keyframes shine{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}
@keyframes pulse{0%,100%{opacity:.7}50%{opacity:1}}
@keyframes drift{0%{transform:translate(0,0) scale(1)}50%{transform:translate(40px,-30px) scale(1.08)}100%{transform:translate(0,0) scale(1)}}
:root{--bg:#04070d;--card:rgba(13,36,40,.4);--line:rgba(45,212,191,.16);--text:#eef7f6;--muted:#7f96a3;--sun:#2dd4bf;--sun2:#a3e635;--violet:#38bdf8;--sky:#99f6e4;--ok:#2dd4bf}
*{margin:0;padding:0;box-sizing:border-box}
html{scroll-behavior:smooth}
body{background:var(--bg);color:var(--text);font-family:ui-sans-serif,system-ui,'Segoe UI',Roboto,sans-serif;line-height:1.65;overflow-x:hidden}
.sky{position:fixed;inset:0;z-index:0;overflow:hidden;pointer-events:none}
.orb{position:absolute;border-radius:50%;filter:blur(100px);opacity:.35;animation:drift 16s ease-in-out infinite}
.o1{width:500px;height:500px;background:radial-gradient(circle,#8b5cf6,transparent 70%);top:-180px;left:-100px}
.o2{width:440px;height:440px;background:radial-gradient(circle,#ff7a59,transparent 70%);top:-100px;right:-100px;animation-delay:-6s}
.o3{width:420px;height:420px;background:radial-gradient(circle,#38bdf8,transparent 70%);bottom:-180px;left:25%;animation-delay:-11s}
nav{position:sticky;top:0;z-index:60;display:flex;align-items:center;gap:20px;padding:14px 26px;background:rgba(7,8,15,.72);backdrop-filter:blur(14px);border-bottom:1px solid var(--line);flex-wrap:wrap}
.logo{display:flex;align-items:center;gap:10px;font-weight:800;font-size:18px}
.logo .sun{width:28px;height:28px;border-radius:50%;background:conic-gradient(from 210deg,#38bdf8,#22d3ee,#60a5fa,#7dd3fc,#38bdf8);box-shadow:0 0 20px rgba(56,189,248,.6);animation:pulse 4s infinite}
nav a{color:var(--muted);text-decoration:none;font-size:13.5px;font-weight:500}
nav a:hover{color:#fff}
nav .cta{margin-left:auto;background:linear-gradient(90deg,#38bdf8,#22d3ee);color:#141414;font-weight:700;padding:8px 18px;border-radius:99px;font-size:13px}
nav .pill{background:rgba(56,189,248,.1);color:var(--ok);border:1px solid rgba(56,189,248,.3);font-size:11.5px;padding:4px 12px;border-radius:99px}
.wrap{position:relative;z-index:1;max-width:960px;margin:0 auto;padding:48px 24px 90px}
.badge{display:inline-flex;align-items:center;gap:8px;background:rgba(56,189,248,.1);border:1px solid rgba(56,189,248,.4);color:#d8ccfc;font-size:11.5px;font-weight:600;letter-spacing:1.4px;padding:6px 16px;border-radius:99px;text-transform:uppercase}
h1{font-size:clamp(32px,5vw,44px);margin:18px 0 6px;font-weight:800;letter-spacing:-1px}
h1 .grad{background:linear-gradient(90deg,#e9defc,#38bdf8,#22d3ee,#60a5fa,#e9defc);background-size:300% auto;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;animation:shine 6s linear infinite}
.sub{color:var(--muted);font-size:15.5px;margin-bottom:26px}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:24px;margin-bottom:16px;scroll-margin-top:90px;backdrop-filter:blur(10px);transition:border-color .25s}
.card:hover{border-color:rgba(56,189,248,.3)}
.card h2{font-size:17.5px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.method{font-size:11px;font-weight:700;padding:3px 9px;border-radius:6px;background:rgba(56,189,248,.18);color:var(--ok);letter-spacing:1px}
.file{font-size:11px;background:rgba(56,189,248,.14);color:#d8ccfc;padding:3px 9px;border-radius:6px}
.ep{color:var(--sky);font-family:ui-monospace,Menlo,monospace;font-size:13px;margin:8px 0 12px;word-break:break-all}
.desc{color:var(--muted);font-size:13.5px;margin-bottom:10px}
table{width:100%;border-collapse:collapse;font-size:13px;margin:8px 0 12px}
th,td{padding:8px 11px;text-align:left;border-bottom:1px solid rgba(255,255,255,.06)}
th{color:var(--muted);font-weight:600;font-size:10.5px;text-transform:uppercase;letter-spacing:.8px}
td code{color:var(--sky);font-family:ui-monospace,monospace}
pre{background:rgba(10,12,22,.85);border:1px solid var(--line);border-radius:12px;padding:16px;font-family:ui-monospace,Menlo,monospace;font-size:12.5px;overflow-x:auto;color:#cfc0f5;white-space:pre-wrap;word-break:break-word}
details{margin-top:6px}
summary{cursor:pointer;color:#d8ccfc;font-size:13px;font-weight:600;user-select:none}
.try{margin-top:10px;display:flex;gap:8px;flex-wrap:wrap}
.try input{flex:1;min-width:200px;padding:11px;border-radius:10px;border:1px solid var(--line);background:rgba(10,12,22,.9);color:#fff;font-size:13px;font-family:ui-monospace,monospace;outline:none}
.try input:focus{border-color:rgba(56,189,248,.5)}
.try button{padding:11px 24px;border:0;border-radius:10px;background:linear-gradient(90deg,#38bdf8,#22d3ee);color:#141414;font-weight:700;cursor:pointer;font-size:13px;transition:transform .15s}
.try button:hover{transform:translateY(-2px)}
.out{display:block;margin-top:10px;max-height:340px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px;margin:26px 0}
.feat{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px;backdrop-filter:blur(10px)}
.feat b{display:block;margin-bottom:3px;font-size:14.5px}.feat span{color:var(--muted);font-size:12.5px}
.searchwrap{display:flex;gap:10px;max-width:620px;margin:18px 0 4px}
.searchwrap input{flex:1;padding:13px 18px;border-radius:12px;border:1px solid var(--line);background:rgba(10,12,22,.9);color:#fff;font-size:14.5px;outline:none}
.searchwrap input:focus{border-color:rgba(56,189,248,.6)}
.searchwrap button{padding:0 18px;border-radius:12px;border:1px solid var(--line);background:rgba(56,189,248,.12);color:#d8ccfc;font-size:15px;cursor:pointer}
.searchwrap button:hover{background:rgba(56,189,248,.22)}
.searchstat{color:#d8ccfc;font-size:13px;margin:6px 0 0}
.card.hit{border-color:rgba(56,189,248,.55);box-shadow:0 0 18px rgba(56,189,248,.12)}
.layout{display:flex;gap:22px;align-items:flex-start;margin-top:14px}
.sidebar{position:sticky;top:78px;width:250px;flex-shrink:0;max-height:calc(100vh - 100px);overflow-y:auto;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:12px;backdrop-filter:blur(10px)}
.snavwrap{display:flex;flex-direction:column;gap:6px}
.snav{display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;text-align:left;background:transparent;border:1px solid transparent;border-radius:10px;padding:10px 12px;color:var(--muted);font-size:13px;font-weight:600;cursor:pointer;transition:all .2s}
.snav span{font-size:10.5px;background:rgba(56,189,248,.12);border-radius:99px;padding:2px 9px;color:var(--muted)}
.snav:hover{color:#fff;border-color:var(--line)}
.snav.on{background:linear-gradient(90deg,rgba(56,189,248,.16),rgba(255,122,89,.12));border-color:rgba(56,189,248,.4);color:#d8ccfc}
.snav.on span{background:rgba(56,189,248,.2);color:#d8ccfc}
.maincol{flex:1;min-width:0}
.catsec{display:none}.catsec.on{display:block}
.mobmenu{display:none;position:fixed;bottom:20px;right:20px;z-index:70;width:52px;height:52px;border-radius:50%;border:1px solid rgba(56,189,248,.5);background:linear-gradient(135deg,#ffb454,#ff7a59);color:#141414;font-size:22px;cursor:pointer;box-shadow:0 6px 24px rgba(0,0,0,.5)}
.cats{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin:24px 0}
.cat{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;backdrop-filter:blur(10px)}
.cat b{font-size:13.5px;display:block;margin-bottom:6px}
.cat a{display:block;color:var(--sky);text-decoration:none;font-family:ui-monospace,monospace;font-size:12px;padding:2px 0}
.cat a:hover{color:#d8ccfc}
code.k{background:rgba(56,189,248,.12);color:#d8ccfc;padding:2px 7px;border-radius:6px;font-family:ui-monospace,monospace}
h2.sec{font-size:20px;margin:32px 0 12px;font-weight:700}
h2.sec .grad{background:linear-gradient(90deg,#7dd3fc,#22d3ee);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
footer{border-top:1px solid var(--line);padding:28px 24px;text-align:center;color:var(--muted);font-size:13px}
footer a{color:var(--sky)}
.wa-row{display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-bottom:16px}
.wa-btn{display:inline-flex;align-items:center;gap:8px;background:rgba(37,211,102,.12);border:1px solid rgba(37,211,102,.45);color:#5df2a0!important;font-weight:700;font-size:13.5px;padding:10px 20px;border-radius:99px;text-decoration:none!important;transition:all .2s}
.wa-btn:hover{background:rgba(37,211,102,.22);transform:translateY(-2px)}
.wa-btn.channel{background:rgba(56,189,248,.1);border-color:rgba(56,189,248,.45);color:#7dd3fc!important}
footer p{margin-top:4px}
a{color:var(--sky)}
@media(max-width:860px){
.layout{flex-direction:column}
.sidebar{display:none;position:fixed;inset:auto 12px 84px 12px;top:70px;width:auto;max-height:calc(100vh - 170px);z-index:65;border-radius:16px}
.sidebar.open{display:block}
.mobmenu{display:block}
.wrap{padding-bottom:110px}
}
</style></head><body>
<div class=sky><div class="orb o1"></div><div class="orb o2"></div><div class="orb o3"></div></div>
<nav><div class=logo><span class=sun></span>LUMINA</div><a href="/">Home</a><a href="/keys">Get API Key</a><a href="/health">Status</a><span class=pill>● operational</span><a class=cta href="/keys">Free Key</a></nav>
<button class=mobmenu onclick="toggleSidebar()">☰</button>
<div class=wrap>
  <span class=badge>documentation · 650 endpoints</span>
  <h1><span class=grad>LUMINA API</span> Docs</h1>
  <p class=sub>AI · Movies & Series · Media downloads · Web scraping · Tools · Fun — one free API for developers. Every response is clean JSON with <code>ok</code> / <code>error</code> fields.</p>

  <div class=grid>
    <div class=feat><b>🔑 Free keys</b><span>Self-serve — <a href="/keys">get one in 5 seconds</a>. No email needed.</span></div>
    <div class=feat><b>⏱️ 60 req/min</b><span>Per key, fair-use. Rate-limit headers on every response.</span></div>
    <div class=feat><b>🛡️ Hardened</b><span>SSRF-safe scraping, input validation, secure headers.</span></div>
    <div class=feat><b>📄 Real files</b><span>play/ytmp3/ytmp4/aio return actual playable media bytes.</span></div>
  </div>

  <h2 class=sec>🚀 <span class=grad>Quick Start</span></h2>
  <p class=desc><b>No key needed — the API is free!</b> Just call any endpoint. Optional: existing keys still work (higher limits for plans) and every playground on this page will use it automatically:</p>
  <div class=try style="max-width:560px;margin-bottom:8px"><input id=keybox placeholder="optional: paste your API key (not required)" value="${KEY === 'YOUR_KEY' ? '' : KEY}"><button onclick="saveKey()">Save key</button></div>
  <pre>curl "${BASE}/api/v1/ai/chat?q=hello" \\
  -H "Authorization: Bearer <span class=k>YOUR_KEY</span>"</pre>

  <h2 class=sec>📚 <span class=grad>All Endpoints</span></h2>
  <p class=desc>Pick a category on the left (☰ button on mobile) — only its endpoints show here.</p>
  <div class=searchwrap>
    <input id=epsearch placeholder="🔍 Search endpoints — try ‘youtube’, ‘anime’, ‘upload’…" autocomplete=off>
    <button onclick="clearSearch()">✕</button>
  </div>
  <p class=searchstat id=searchstat style="display:none"></p>
  <div class=layout>
    <aside class=sidebar id=sidebar><div class=snavwrap>${nav}</div></aside>
    <main class=maincol>${sections}</main>
  </div>

  <div class=card>
    <h2>🔐 Authentication</h2>
    <p class=desc><b>Keys are optional now.</b> Call endpoints directly — no key required. Existing keys still work (per-plan quotas); without one you get a generous per-IP allowance (2,000/day, 90/min). If you still want to pass a key, two ways:</p>
    <pre># Header (recommended)
Authorization: Bearer <span class=k>YOUR_KEY</span>

# Query parameter
?key=<span class=k>YOUR_KEY</span></pre>
  </div>
  <div class=card>
    <h2>⚠️ Errors</h2>
    <pre>429 {"ok":false,"error":"Daily limit reached (2000 requests/day per IP)"} — resets midnight UTC
429 {"ok":false,"error":"Rate limit exceeded (90/min)"} + Retry-After header
502 {"ok":false,"error":"upstream failed — try again"}</pre>
502 {"ok":false,"error":"upstream failed — try again"}</pre>
  </div>
</div>
<footer>
<div class="wa-row">
<a class="wa-btn" href="https://wa.me/2347030429025" target="_blank" rel="noopener">💬 WhatsApp Support — 2347030429025</a>
<a class="wa-btn channel" href="https://whatsapp.com/channel/0029VbDxkHPLikgFVqnLD62t" target="_blank" rel="noopener">📢 Join our WhatsApp Channel</a>
</div>
<p>LUMINA API · 650 endpoints · built for the Nexus ecosystem · <a href="/keys">Get a key</a> · <a href="/health">Health</a></p></footer>
<script>
function saveKey() {
  const k = document.getElementById('keybox').value.trim()
  if (!k) return
  try { localStorage.setItem('lumina_key', k) } catch (e) {}
  location.reload()
}
let SAVED = ''
try { SAVED = localStorage.getItem('lumina_key') || '' } catch (e) {}
async function run(ep, inId, isFile) {
  const input = document.getElementById(inId).value.trim()
  const out = document.getElementById('out-' + inId.split('-')[1])
  out.style.display = 'block'; out.textContent = '⏳ running...'
  const KEY = SAVED || document.getElementById('keybox').value.trim() || ''
  if (!KEY) { /* keyless — no gate */ }
  const params = new URLSearchParams()
  if (input) {
    const fields = input.split(',').map(s => s.trim()).filter(Boolean)
    const names = document.getElementById(inId).placeholder.split(',').map(s => s.trim())
    fields.forEach((v, i) => params.set(names[i] || ('param' + i), v))
  }
  params.set('key', KEY)
  const url = '${BASE}/api/v1/' + ep + '?' + params
  try {
    const r = await fetch(url)
    if (isFile) {
      const b = await r.blob()
      out.innerHTML = r.ok ? '✅ File received: <b>' + (b.size / 1048576).toFixed(2) + ' MB</b> — type ' + b.type + '<br>Media bytes streamed successfully.' : '❌ HTTP ' + r.status + ' ' + (await r.text()).slice(0, 200)
      return
    }
    const j = await r.json()
    out.textContent = JSON.stringify(j, null, 2).slice(0, 3000)
  } catch (e) { out.textContent = '❌ ' + e.message }
}
function searchEps() {
  const q = document.getElementById('epsearch').value.trim().toLowerCase()
  const stat = document.getElementById('searchstat')
  const secs = document.querySelectorAll('.catsec')
  const sideBtns = document.querySelectorAll('.snav')
  if (!q) return clearSearch()
  let hits = 0, hitCats = new Set()
  secs.forEach((sec, i) => {
    let catHits = 0
    sec.querySelectorAll('.card').forEach(card => {
      const text = (card.textContent || '').toLowerCase()
      const match = text.includes(q)
      card.style.display = match ? '' : 'none'
      card.classList.toggle('hit', match)
      if (match) { catHits++; hits++ }
    })
    const h2 = sec.querySelector('h2.sec')
    if (h2) h2.dataset.orig = h2.dataset.orig || h2.textContent
    if (h2) h2.textContent = h2.dataset.orig + ' — ' + catHits + ' match' + (catHits === 1 ? '' : 'es')
    sec.style.display = catHits ? '' : 'none'
    sec.classList.add('on')
    if (catHits) hitCats.add(i)
  })
  sideBtns.forEach((b, i) => b.classList.toggle('on', hitCats.has(i)))
  stat.style.display = 'block'
  stat.textContent = hits ? '🔍 ' + hits + ' endpoint' + (hits === 1 ? '' : 's') + ' match “' + q + '” across ' + hitCats.size + ' categories' : '❌ No endpoints match “' + q + '” — try another keyword'
}
function clearSearch() {
  const inp = document.getElementById('epsearch')
  if (inp) inp.value = ''
  const stat = document.getElementById('searchstat')
  if (stat) stat.style.display = 'none'
  document.querySelectorAll('.catsec').forEach((sec, i) => {
    sec.querySelectorAll('.card').forEach(c => { c.style.display = ''; c.classList.remove('hit') })
    const h2 = sec.querySelector('h2.sec')
    if (h2 && h2.dataset.orig) h2.textContent = h2.dataset.orig
    sec.classList.toggle('on', i === 0)
    if (i === 0) sec.style.display = ''
  })
  document.querySelectorAll('.snav').forEach((b, i) => b.classList.toggle('on', i === 0))
}
function showCat(i, btn) {
  const inp = document.getElementById('epsearch')
  if (inp && inp.value) { inp.value = ''; document.getElementById('searchstat').style.display = 'none'; document.querySelectorAll('.catsec .card').forEach(c => { c.style.display = ''; c.classList.remove('hit') }); document.querySelectorAll('.catsec h2.sec').forEach(h => { if (h.dataset.orig) h.textContent = h.dataset.orig }) }
  document.querySelectorAll('.catsec').forEach(el => el.classList.remove('on'))
  document.querySelectorAll('.snav').forEach(el => el.classList.remove('on'))
  document.getElementById('cat-' + i).classList.add('on')
  btn.classList.add('on')
  document.getElementById('sidebar').classList.remove('open')
  window.scrollTo({ top: document.querySelector('.layout').offsetTop - 90, behavior: 'smooth' })
}
function toggleSidebar() { document.getElementById('sidebar').classList.toggle('open') }
document.getElementById('epsearch').addEventListener('input', searchEps)
document.getElementById('epsearch').addEventListener('keydown', e => { if (e.key === 'Escape') clearSearch() })
window.run = run; window.saveKey = saveKey; window.showCat = showCat; window.toggleSidebar = toggleSidebar; window.searchEps = searchEps; window.clearSearch = clearSearch
</script>
</body></html>`
}
