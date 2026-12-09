// sports.js — LUMINA v5.1: live scores (Livescore CDN), matches + details (FotMob), multi-sport scoreboard + news (ESPN)
import { execFile } from 'node:child_process';

export function addSports(v1, H) {
  const { J, ok, T, httpGet, UA } = H;

  const curlJson = (url, t = 25000) => new Promise((resolve, reject) => {
    execFile('curl', ['-s', '-L', '--max-time', String(Math.round(t / 1000)), '-A', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36', '-H', 'Accept: application/json', url], { maxBuffer: 20e6 }, (err, out) => {
      if (err) return reject(err); try { resolve(JSON.parse(out)) } catch (e) { reject(new Error('bad json: ' + String(out).slice(0, 80))) }
    });
  });

  const today = () => new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const fmtEv = (s, e) => ({
    id: e.Eid, competition: s.Cnm, country: s.CnmT || s.Scnm || null, stage: s.Snm,
    home: e.T1?.[0]?.Nm, away: e.T2?.[0]?.Nm,
    score: `${e.Tr1 ?? '-'}-${e.Tr2 ?? '-'}`, half: e.Trh1 ?? null, half2: e.Trh2 ?? null,
    status: e.Eps, started: e.Eps !== 'NS', kickoff: (() => { const x = String(e.Esd || ''); return /^\d{14}$/.test(x) ? `${x.slice(0,4)}-${x.slice(4,6)}-${x.slice(6,8)}T${x.slice(8,10)}:${x.slice(10,12)}:${x.slice(12,14)}Z` : (e.Esd ? new Date(e.Esd).toISOString() : null) })(),
    tv_channels: (() => { const ch = []; for (const [, items] of Object.entries(e.Media || {})) for (const it of items) if (it.type === 'TV_CHANNEL') ch.push(it.eventId); return ch })(),
    has_media: !!e.Media,
  });

  const lsEvents = async (sport = 'soccer', date) => {
    const j = await curlJson(`https://prod-cdn-public-api.livescore.com/v1/api/app/date/${sport}/${date || today()}/0?MD=1`);
    const out = [];
    for (const s of j.Stages || []) for (const e of s.Events || []) out.push(fmtEv(s, e));
    return out;
  };

  // ── Live scores (Livescore) ──
  v1.get('/sports/livescore', async (req, res) => { try {
    const sport = T(req, 'sport') || 'soccer';
    const all = await lsEvents(sport);
    const live = all.filter(e => e.status !== 'NS' && !['FT', 'AP', 'PST', 'Postp.', 'CANC'].includes(e.status));
    ok(res, { endpoint: 'sports/livescore', sport, live_count: live.length, total_today: all.length, live: live.slice(0, 25) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/sports/livescore/football', async (req, res) => { try {
    const all = await lsEvents('soccer');
    ok(res, { endpoint: 'sports/livescore/football', count: all.length, matches: all.slice(0, 50) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/sports/livescore/live', async (req, res) => { try {
    const all = await lsEvents(T(req, 'sport') || 'soccer');
    const live = all.filter(e => e.status !== 'NS' && !['FT', 'AP', 'PST', 'Postp.', 'CANC'].includes(e.status));
    ok(res, { endpoint: 'sports/livescore/live', count: live.length, matches: live });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  const SPORTS = ['soccer', 'basketball', 'tennis', 'cricket', 'hockey'];
  SPORTS.forEach(sp => v1.get(`/sports/livescore/${sp}`, async (req, res) => { try {
    const all = await lsEvents(sp);
    const live = all.filter(e => e.status !== 'NS' && !['FT', 'AP', 'PST', 'Postp.', 'CANC'].includes(e.status));
    ok(res, { endpoint: `sports/livescore/${sp}`, live_count: live.length, total: all.length, live: live.slice(0, 20), upcoming: all.filter(e => e.status === 'NS').slice(0, 15) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } }));

  v1.get('/sports/livescore/tv', async (req, res) => { try {
    const all = await lsEvents('soccer');
    const onTv = all.filter(e => e.tv_channels.length > 0).slice(0, 30).map(e => ({ match: `${e.home} vs ${e.away}`, competition: e.competition, kickoff: e.kickoff, channels: e.tv_channels }));
    ok(res, { endpoint: 'sports/livescore/tv', count: onTv.length, matches: onTv });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  // ── FotMob ──
  v1.get('/sports/fotmob/matches', async (req, res) => { try {
    const date = (T(req, 'date') || today()).replace(/-/g, '');
    const j = await curlJson(`https://www.fotmob.com/api/data/matches?date=${date}`);
    const out = [];
    for (const l of j.leagues || []) for (const m of l.matches || []) out.push({ id: m.id, league: l.name, country: l.ccode, home: m.home?.name, away: m.away?.name, score: `${m.home?.score ?? ''}-${m.away?.score ?? ''}`, time: m.time, started: m.status?.started, finished: m.status?.finished, utc: m.status?.utcTime });
    ok(res, { endpoint: 'sports/fotmob/matches', date, count: out.length, matches: out.slice(0, 60) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/sports/fotmob/match', async (req, res) => { try {
    const id = T(req, 'id'); if (!id) return res.status(400).json({ ok: false, error: 'Missing ?id= (match id from sports/fotmob/matches)' });
    const j = await curlJson(`https://www.fotmob.com/api/data/matchDetails?matchId=${encodeURIComponent(id)}`);
    const c = j.content || {};
    const mf = c.matchFacts || {};
    ok(res, { endpoint: 'sports/fotmob/match', id, info: j.general ? { league: j.general.leagueName, home: j.general.homeTeam?.name, away: j.general.awayTeam?.name, started: j.general.started, finished: j.general.finished } : null,
      facts: { winner: mf.winner, goals: mf.goals?.slice(0, 12) || null, keyEvents: (mf.keyEvents || []).slice(0, 12) },
      has_lineup: !!c.lineup, has_stats: !!c.stats, has_shotmap: !!c.shotmap, has_highlights: JSON.stringify(c).includes('highlight') });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/sports/fotmob/highlights', async (req, res) => { try {
    const date = (T(req, 'date') || today()).replace(/-/g, '');
    const j = await curlJson(`https://www.fotmob.com/api/data/matches?date=${date}`);
    const done = [];
    for (const l of (j.leagues || []).slice(0, 20)) for (const m of l.matches || []) if (m.status?.finished) done.push({ id: m.id, league: l.name, home: m.home?.name, away: m.away?.name, score: `${m.home?.score}-${m.away?.score}` });
    ok(res, { endpoint: 'sports/fotmob/highlights', date, note: 'finished matches — fetch details via sports/fotmob/match?id= for highlight availability', matches: done.slice(0, 30) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  // ── ESPN multi-sport ──
  const ESPN = { epl: 'soccer/eng.1', laliga: 'soccer/esp.1', mls: 'soccer/usa.1', ucl: 'soccer/uefa.champions', nba: 'basketball/nba', nfl: 'football/nfl', mlb: 'baseball/mlb', nhl: 'hockey/nhl', ufc: 'mma/ufc', wnba: 'basketball/wnba', 'college-football': 'football/college-football', soccer: 'soccer/eng.1', 'soccer-la-liga': 'soccer/esp.1', 'soccer-serie-a': 'soccer/ita.1', 'soccer-bundesliga': 'soccer/ger.1', 'soccer-ligue-1': 'soccer/fra.1', 'soccer-ucl': 'soccer/uefa.champions' };
  const fmtEspn = ev => ({ id: ev.id, name: ev.name, short: ev.shortName, date: ev.date, state: ev.status?.type?.state, detail: ev.status?.type?.detail, score: (ev.competitions?.[0]?.competitors || []).map(x => ({ team: x.team?.displayName, score: x.score, winner: x.winner })), venue: ev.competitions?.[0]?.venue?.fullName, tv: (ev.competitions?.[0]?.broadcasts || []).flatMap(b => b.names || []), odds: !!(ev.competitions?.[0]?.odds), link: (ev.links || []).find(l => (l.rel || []).includes('summary'))?.href });

  for (const [key, path] of Object.entries(ESPN)) {
    v1.get(`/sports/${key}/scoreboard`, async (req, res) => { try {
      const d = T(req, 'date');
      const j = await curlJson(`https://site.api.espn.com/apis/site/v2/sports/${path}/scoreboard${d ? '?dates=' + d : ''}`);
      ok(res, { endpoint: `sports/${key}/scoreboard`, league: (j.leagues?.[0]?.name) || key, count: (j.events || []).length, events: (j.events || []).slice(0, 20).map(fmtEspn) });
    } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });
  }

  v1.get('/sports/espn-scoreboard', async (req, res) => { try {
    const sp = ESPN[T(req, 'league')] || 'soccer/eng.1';
    const d = T(req, 'date');
    const j = await curlJson(`https://site.api.espn.com/apis/site/v2/sports/${sp}/scoreboard${d ? '?dates=' + d : ''}`);
    ok(res, { endpoint: 'sports/espn-scoreboard', league: j.leagues?.[0]?.name, events: (j.events || []).slice(0, 20).map(fmtEspn) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  for (const [key, path] of Object.entries(ESPN)) {
    v1.get(`/sports/${key}/news`, async (req, res) => { try {
      const j = await curlJson(`https://site.api.espn.com/apis/site/v2/sports/${path}/news`);
      ok(res, { endpoint: `sports/${key}/news`, count: (j.articles || []).length, articles: (j.articles || []).slice(0, 10).map(a => ({ headline: a.headline, description: a.description, published: a.published, image: a.images?.[0]?.url, link: a.links?.web?.href || a.links?.mobile?.href })) });
    } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });
  }

  v1.get('/sports/espn-standings', async (req, res) => { try {
    const sp = ESPN[T(req, 'league')] || 'soccer/eng.1';
    const j = await curlJson(`https://site.api.espn.com/apis/v2/sports/${sp}/standings`);
    ok(res, { endpoint: 'sports/espn-standings', league: j.name, groups: (j.children || []).map(g => ({ name: g.name, standings: (g.standings?.entries || []).slice(0, 10).map(en => ({ team: en.team?.displayName, stats: Object.fromEntries((en.stats || []).filter(s => ['gamesPlayed', 'wins', 'losses', 'points', 'goalsFor', 'goalsAgainst', 'pointDifferential'].includes(s.name)).map(s => [s.name, s.displayValue])) })) })) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  // watch links (official broadcast/viewing info — not pirate streams)
  v1.get('/sports/watch', async (req, res) => { try {
    const all = await lsEvents('soccer');
    const soon = all.filter(e => e.status === 'NS').slice(0, 20);
    const withTv = soon.filter(e => e.tv_channels.length > 0).map(e => ({ match: `${e.home} vs ${e.away}`, competition: e.competition, kickoff: e.kickoff, watch_on: e.tv_channels }));
    const espnWatch = soon.slice(0, 5).map(e => ({ match: `${e.home} vs ${e.away}`, tv: e.tv_channels, espn_link: e.id ? `https://www.espn.com/soccer/match/_/gameId/${e.id}` : null }));
    ok(res, { endpoint: 'sports/watch', note: 'official TV channel listings per match (Livescore Media data)', count: withTv.length, matches: withTv, espn_links: espnWatch });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });
}
