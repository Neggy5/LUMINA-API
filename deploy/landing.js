// LUMINA API v6.1 — "quantum" landing theme (deep space navy + electric teal / lime)
import { MOVIE_COUNTS } from './moviesdb.js'

export function buildLandingHTML(BASE) {
  const mc = MOVIE_COUNTS()
  const cats = [
    ['🤖', 'AI', 'ai', 'Chat, translate, summarize, image gen'],
    ['🎵', 'Media', 'media', 'YouTube, TikTok, all-in-one downloads'],
    ['🎬', 'Movies', 'movies', 'FZMovies · Waptrick · Runflix catalog'],
    ['🕸️', 'Web', 'web', 'Scrape, wiki, shorten, QR'],
    ['📸', 'Screenshot', 'ssweb', 'Full-page site captures'],
    ['🌸', 'Anime', 'anime', 'Trending, search, characters'],
    ['📖', 'Manga', 'manga', 'MangaDex chapters & pages'],
    ['🎵', 'Music', 'music', 'Audius, Deezer, MusicBrainz'],
    ['🎮', 'Games', 'game', 'Steam, MC, Xbox, Dota, tracing'],
    ['⚽', 'Sports', 'sports', 'NBA, NFL, EPL live scoreboards'],
    ['🚀', 'Space', 'space', 'NASA images & space data'],
    ['🧪', 'Science', 'science', 'Compounds, species, papers'],
    ['🧰', 'Tools', 'tools', 'QR, headers, encode, utilities'],
    ['🌍', 'Geo', 'geo', 'Countries, universities, IP info'],
    ['😂', 'Fun', 'fun', 'Jokes, quotes, bored, memes'],
  ]
  const catCards = cats.map(([ico, name, slug, desc]) =>
    `<a class="cat" href="${BASE}/docs#${slug}"><span class="ico">${ico}</span><b>${name}</b><span class="c">${desc}</span></a>`.replace('{slug}', slug))
    .join('')

  return `<!DOCTYPE html><html lang=en><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>LUMINA API — 650+ Free Developer Endpoints</title>
<style>
@keyframes twinkle{0%,100%{opacity:.15}50%{opacity:.9}}
@keyframes drift{from{background-position:0 0,0 0,0 0}to{background-position:-800px 0,-500px 0,-250px 0}}
@keyframes scan{0%{transform:translateY(-100%)}100%{transform:translateY(100vh)}}
@keyframes glowpulse{0%,100%{box-shadow:0 0 24px rgba(45,212,191,.35)}50%{box-shadow:0 0 60px rgba(163,230,53,.25)}}
@keyframes shine{0%{background-position:0% 50%}100%{background-position:200% 50%}}
@keyframes riseIn{from{opacity:0;transform:translateY(26px)}to{opacity:1;transform:translateY(0)}}
@keyframes orbit{to{transform:rotate(360deg)}}
:root{--bg:#04070d;--text:#eef7f6;--muted:#7f96a3;--card:rgba(13,32,38,.55);--line:rgba(45,212,191,.16);--teal:#2dd4bf;--lime:#a3e635;--sky:#38bdf8;--grad:linear-gradient(92deg,#2dd4bf,#38bdf8,#a3e635)}
*{margin:0;padding:0;box-sizing:border-box}
html{scroll-behavior:smooth}
body{background:#04070c;color:var(--text);font-family:ui-sans-serif,system-ui,'Segoe UI',Roboto,sans-serif;line-height:1.65;overflow-x:hidden;min-height:100vh}
/* starfield */
.stars,.stars2,.stars3{position:fixed;inset:0;z-index:0;pointer-events:none}
.stars{background-image:radial-gradient(1px 1px at 20px 30px,#9ff,transparent),radial-gradient(1px 1px at 90px 60px,#8ef,transparent),radial-gradient(1.5px 1.5px at 160px 90px,#fff,transparent),radial-gradient(1px 1px at 130px 160px,#3ef,transparent),radial-gradient(1px 1px at 60px 170px,#9ff,transparent);background-size:200px 200px;animation:drift 120s linear infinite,twinkle 4s ease-in-out infinite}
.stars2{background-image:radial-gradient(1px 1px at 40px 80px,#cfa,transparent),radial-gradient(1px 1px at 160px 40px,#7fd,transparent),radial-gradient(1px 1px at 90px 130px,#fff,transparent);background-size:300px 300px;opacity:.6;animation:twinkle 6s ease-in-out infinite alternate}
.stars3{background-image:radial-gradient(1.5px 1.5px at 70px 110px,#fff,transparent),radial-gradient(1px 1px at 140px 60px,#adf,transparent);background-size:400px 400px;opacity:.5;animation:twinkle 9s ease-in-out infinite alternate}
@keyframes drift{to{background-position:200px 100px}}
/* glow horizon */
.horizon{position:fixed;bottom:-320px;left:50%;transform:translateX(-50%);width:140vw;height:60vh;z-index:0;pointer-events:none;background:radial-gradient(ellipse at 50% 100%,rgba(45,212,191,.16),transparent 60%)}
.ring-orbit{position:fixed;top:-260px;right:-220px;width:560px;height:560px;border:1px solid rgba(45,212,191,.14);border-radius:50%;z-index:0;animation:orbit 40s linear infinite}
.ring-dot{position:absolute;top:-5px;left:50%;width:10px;height:10px;border-radius:50%;background:var(--teal);box-shadow:0 0 18px var(--teal)}
nav{position:sticky;top:0;z-index:50;display:flex;align-items:center;gap:24px;padding:15px 30px;background:rgba(3,10,14,.72);backdrop-filter:blur(16px);border-bottom:1px solid rgba(45,212,191,.14)}
.logo{display:flex;align-items:center;gap:11px;font-weight:800;font-size:19px;letter-spacing:.5px}
.spark{width:30px;height:30px;border-radius:10px;background:conic-gradient(from 140deg,var(--teal),var(--lime),var(--sky),var(--teal));box-shadow:0 0 22px rgba(45,212,191,.6);animation:orbit 8s linear infinite}
nav a{color:var(--muted);text-decoration:none;font-size:13.5px;font-weight:500;transition:color .2s}
nav a:hover{color:#fff}
nav .cta{margin-left:auto;background:linear-gradient(90deg,var(--teal),var(--lime));color:#04110d;font-weight:800;padding:9px 20px;border-radius:99px;font-size:13px;box-shadow:0 6px 22px rgba(45,212,191,.35)}
.hero{position:relative;z-index:1;max-width:1020px;margin:0 auto;padding:100px 24px 56px;text-align:center}
.pill{display:inline-flex;align-items:center;gap:8px;background:rgba(45,212,191,.1);border:1px solid rgba(45,212,191,.4);color:var(--teal);font-size:12px;font-weight:600;letter-spacing:1.4px;padding:7px 18px;border-radius:99px;text-transform:uppercase}
.pill .dot{width:8px;height:8px;border-radius:50%;background:var(--lime);box-shadow:0 0 12px var(--lime);animation:twinkle 2s infinite}
h1{font-size:clamp(44px,7.4vw,80px);font-weight:900;letter-spacing:-3px;margin:26px 0 10px;line-height:1.02}
h1 .grad{background:linear-gradient(92deg,#e7fffb,#2dd4bf,#a3e635,#38bdf8,#e7fffb);background-size:250% auto;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;animation:shine 6s linear infinite}
@keyframes shine{to{background-position:250% 50%}}
.sub{color:var(--muted);font-size:clamp(15px,2.2vw,18.5px);max-width:660px;margin:0 auto 40px}
.sub b{color:#d7fff6}
.btns{display:flex;gap:14px;justify-content:center;flex-wrap:wrap;margin-bottom:64px}
.btn{padding:15px 34px;border-radius:14px;font-weight:800;font-size:15px;text-decoration:none;transition:transform .2s,box-shadow .2s}
.btn:hover{transform:translateY(-3px)}
.primary{background:linear-gradient(90deg,var(--teal),var(--lime));color:#03130e;box-shadow:0 10px 34px rgba(45,212,191,.38)}
.ghost{border:1px solid rgba(45,212,191,.35);color:var(--text);background:rgba(45,212,191,.06);backdrop-filter:blur(8px)}
.ghost:hover{border-color:rgba(45,212,191,.7)}
/* bento stats */
.bento{max-width:980px;margin:0 auto 80px;padding:0 24px;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}
.tile{background:linear-gradient(160deg,rgba(13,36,40,.55),rgba(8,20,24,.35));border:1px solid rgba(45,212,191,.14);border-radius:20px;padding:24px;backdrop-filter:blur(12px);transition:transform .25s,border-color .25s}
.tile:hover{transform:translateY(-5px);border-color:rgba(45,212,191,.45)}
.tile b{display:block;font-size:32px;font-weight:800;background:var(--grad);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.tile span{color:var(--muted);font-size:12.5px;text-transform:uppercase;letter-spacing:1px}
.tile.wide{grid-column:span 2;display:flex;align-items:center;gap:16px}
.tile.wide b{font-size:22px}
/* categories */
.cats{max-width:1000px;margin:0 auto;padding:0 24px 90px;position:relative;z-index:1}
.cats h2{font-size:27px;text-align:center;margin-bottom:34px;font-weight:800}
.cats h2 .g{background:var(--grad);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px}
.cat{background:rgba(10,26,30,.42);border:1px solid rgba(45,212,191,.15);border-radius:20px;padding:24px 20px;text-decoration:none;color:var(--text);backdrop-filter:blur(12px);transition:transform .25s,border-color .25s,box-shadow .25s;position:relative;overflow:hidden}
.cat::after{content:'';position:absolute;bottom:0;left:0;right:0;height:2px;background:var(--grad);opacity:0;transition:opacity .25s}
.cat:hover{transform:translateY(-6px);border-color:rgba(45,212,191,.5);box-shadow:0 18px 50px rgba(0,0,0,.5),0 0 34px rgba(45,212,191,.14)}
.cat:hover::after{opacity:1}
.cat .ico{font-size:28px;margin-bottom:10px;display:block}
.cat b{display:block;font-size:15px;margin-bottom:4px}
.cat .c{color:var(--muted);font-size:12.5px}
/* movies spotlight */
.spot{max-width:1000px;margin:0 auto 90px;padding:0 24px;position:relative;z-index:1}
.spot h2{font-size:26px;text-align:center;margin-bottom:8px;font-weight:800}
.spot .s-sub{color:var(--muted);text-align:center;margin-bottom:30px;font-size:14.5px}
.spot .s-sub code{color:var(--teal);background:rgba(45,212,191,.1);padding:2px 8px;border-radius:6px;font-size:13px}
.mrow{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px}
.mcard{background:rgba(10,26,30,.5);border:1px solid rgba(45,212,191,.14);border-radius:16px;overflow:hidden;transition:transform .25s,border-color .25s}
.mcard:hover{transform:translateY(-6px);border-color:rgba(45,212,191,.55)}
.mcard img{width:100%;height:210px;object-fit:cover;display:block;background:#0a1a1e}
.mcard .mi{padding:12px}
.mcard b{display:block;font-size:13px;line-height:1.35;max-height:2.7em;overflow:hidden}
.mcard .meta{color:var(--muted);font-size:11.5px;margin-top:5px;display:flex;gap:8px}
.mcard .r{color:var(--lime)}
footer{border-top:1px solid rgba(45,212,191,.12);padding:34px 24px 44px;text-align:center;color:var(--muted);font-size:13px;position:relative;z-index:1}
footer b{color:var(--teal)}
footer code{background:rgba(45,212,191,.08);padding:2px 8px;border-radius:6px;font-size:12.5px}
.mgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px;margin-bottom:26px}
.mstats{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin-bottom:28px}
.mstat{background:rgba(10,26,30,.5);border:1px solid rgba(45,212,191,.15);border-radius:18px;padding:20px;backdrop-filter:blur(10px)}
.mstat b{display:block;font-size:30px;font-weight:800;background:var(--grad);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.mstat span{color:var(--muted);font-size:12px;text-transform:uppercase;letter-spacing:1px;display:block}
.mstat small{color:#6b8794;font-size:11.5px;display:block;margin-top:6px}
.mcta{text-align:center}
</style></head>
<body>
<div class="stars"></div><div class="stars2"></div><div class="stars3"></div><div class="horizon"></div>
<nav><div class="logo"><span class="spark"></span>LUMINA<span style="color:var(--teal)">API</span></div>
<a href="${BASE}/docs">Docs</a><a href="#endpoints">Endpoints</a><a href="#movies">Movies</a>
<a class="cta" href="${BASE}/keys">Get Free Key</a></nav>
<section class="hero">
<div class="pill"><span class="dot"></span>v6.1 · online · 650+ endpoints</div>
<h1>One API.<br><span class="grad">Everything wired.</span></h1>
<p class="sub">LUMINA is a free, keyless-friendly developer API — <b>AI, media, movies, anime, sports, tools</b> — served from a single fast edge. No signup walls.</p>
<div class="btns">
<a class="btn primary" href="${BASE}/docs">📖 Open the docs</a>
<a class="btn ghost" href="${BASE}/api/v1/ai/chat?q=hello">⚡ Try it live</a>
</div>
</section>
<div class="bento">
<div class="tile"><b>650+</b><span>Endpoints</span></div>
<div class="tile"><b>2,465</b><span>Movie & media records</span></div>
<div class="tile"><b>0₦</b><span>Free forever</span></div>
<div class="tile"><b>~60<span style="font-size:16px">/min</span></b><span>Rate limit</span></div>
</div>
<section class="cats" id="endpoints">
<h2>Browse by <span class="g">category</span></h2>
<div class="grid">${catCards}</div>
</section>
<section class="spot" id="movies">
<h2>🎬 Fresh: <span class="g">scraped movie catalogs</span></h2>
<p class="s-sub">Three real catalogs are now served straight from the API — search and browse <code>/api/v1/moviesdb/*</code>:</p>
<div class="mstats">
<div class="mstat"><b>${mc.fzmovies}</b><span>FZMovies titles</span><small>thefzmovies.com — with download links</small></div>
<div class="mstat"><b>${mc.waptrick}</b><span>Waptrick items</span><small>games · apps · MP3 music</small></div>
<div class="mstat"><b>${mc.runflix}</b><span>Runflix titles</span><small>movies & TV with ratings & posters</small></div>
</div>
<div class="mgrid" id="mgrid"></div>
<div class="mcta"><a class="btn primary" href="${BASE}/docs#movies">Explore movie endpoints →</a></div>
</section>
<footer>
<p><b>LUMINA API</b> · built by zukoxmd · <a href="${BASE}/docs">docs</a> · <a href="${BASE}/health">status</a></p>
<p style="margin-top:8px;font-size:12px">Base URL <code>${BASE}/api/v1</code> · try <code>${BASE}/api/v1/moviesdb</code></p>
</footer>
<script>
(async()=>{try{
fetch('${BASE}/api/v1/moviesdb/runflix/trending').then(r=>r.json()).then(t=>{
const g=document.getElementById('mgrid');
if(g&&t.ok&&t.items){
g.innerHTML=t.items.slice(0,8).map(function(m){
const cv=String(m.cover||'').replace(/"/g,'&quot;');
const ti=String(m.title||'').replace(/</g,'&lt;');
return '<div class="mcard"><img loading=lazy src="'+cv+'" alt="" onerror="this.style.opacity=.15"><div class="mi"><b>'+ti+'</b><div class="meta"><span>'+(m.year||'')+'</span><span class="r">★ '+(m.rating||'—')+'</span><span>'+(m.category||'')+'</span></div></div></div>';
}).join('')}
}).catch(()=>{})
}catch(e){}})();
</script>
</body></html>`
}
