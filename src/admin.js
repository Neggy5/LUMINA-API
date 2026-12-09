// admin.js — LUMINA admin dashboard: /admin?key=<master key>
// Tabs: Overview (stats+charts) · Keys · Accounts · Abuse · Activity · Endpoints
import fs from 'fs';
import { createRequire } from 'node:module';

const DIR = '/var/lib/pterodactyl/volumes/nexusapi/';
const readJSON = f => { try { return JSON.parse(fs.readFileSync(DIR + f, 'utf8')) } catch { return {} } };

// in-memory request log + counters (shared via global)
if (!globalThis.__luminaLog) {
  globalThis.__luminaLog = [];
  globalThis.__luminaStats = { hours: {}, routes: {}, statuses: {} }; // hours: 'HH' -> count
}
const L = globalThis.__luminaLog, S = globalThis.__luminaStats;
const pushLog = entry => {
  L.unshift(entry); if (L.length > 400) L.length = 400;
  const h = new Date(entry.t).toISOString().slice(13, 15) + ':00'; // UTC hour
  S.hours[h] = (S.hours[h] || 0) + 1;
  S.routes[entry.route] = (S.routes[entry.route] || 0) + 1;
  S.statuses[entry.status] = (S.statuses[entry.status] || 0) + 1;
};

export function addAdmin(app, KEYS, saveKeys, abuseFlags) {
  const require = createRequire(import.meta.url);

  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ago = t => { if (!t) return '—'; const s = Math.floor((Date.now() - t) / 1000); return s < 60 ? s + 's ago' : s < 3600 ? Math.floor(s / 60) + 'm ago' : s < 86400 ? Math.floor(s / 3600) + 'h ago' : Math.floor(s / 86400) + 'd ago'; };
  const fmt = n => (n ?? 0).toLocaleString();

  // last 24 hourly buckets (UTC hour labels), oldest → newest
  function hourBuckets() {
    const out = [];
    const now = new Date();
    for (let i = 23; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 3600e3);
      const lbl = d.toISOString().slice(11, 13) + ':00';
      out.push({ lbl, n: S.hours[lbl] || 0 });
    }
    return out;
  }

  function barChart(buckets, color = '#7c8cf8') {
    const max = Math.max(1, ...buckets.map(b => b.n));
    return `<div class="chart">${buckets.map(b => `
      <div class="bar-wrap" title="${b.lbl}: ${b.n} requests">
        <div class="bar" style="height:${Math.round(b.n / max * 90) + 4}px;background:${b.n ? color : '#232a38'}"></div>
        <div class="bar-lbl">${b.lbl.slice(0, 2)}</div>
      </div>`).join('')}</div>`;
  }

  function donut(statuses) {
    const total = Object.values(statuses).reduce((a, b) => a + b, 0) || 1;
    const colors = { 200: '#57d98a', 304: '#7fb0ff', 400: '#ffd25e', 401: '#ffb35e', 403: '#ff9d5e', 404: '#ff9d5e', 429: '#ff7a7a', 500: '#ff4d4d', 502: '#ff4d4d' };
    let acc = 0, segs = [];
    for (const [st, n] of Object.entries(statuses).sort((a, b) => a[0] - b[0])) {
      const frac = n / total;
      segs.push(`<div class="donut-seg" style="background:conic-gradient(${colors[+st] || '#8b94a7'} ${acc * 360}deg ${(acc + frac) * 360}deg)"></div>`);
      acc += frac;
    }
    const legend = Object.entries(statuses).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([st, n]) =>
      `<span class="leg"><i style="background:${colors[+st] || '#8b94a7'}"></i>${st}: ${fmt(n)}</span>`).join('');
    return `<div class="donut-row"><div class="donut">${segs.join('')}<div class="donut-center">${fmt(total)}<span>reqs</span></div></div><div class="legcol">${legend}</div></div>`;
  }

  app.get('/admin', (req, res) => {
    if (req.query.key !== process.env.MASTER_KEY) return res.status(403).send('<h2>403 — bad key</h2><p>Append ?key=YOUR_MASTER_KEY</p>');
    const view = req.query.view || 'overview';
    const keys = readJSON('keys.json');
    const accounts = readJSON('accounts.json');
    const log = L;

    const keyList = Object.entries(keys).map(([k, v]) => ({ key: k, ...v }));
    const totalCalls = keyList.reduce((a, k) => a + (k.calls || 0), 0);
    const todayCalls = keyList.reduce((a, k) => a + (k.dayCalls || 0), 0);
    const disabled = keyList.filter(k => k.disabled).length;
    const verified = keyList.filter(k => k.verified).length;
    const top = [...keyList].sort((a, b) => (b.dayCalls || b.calls || 0) - (a.dayCalls || a.calls || 0)).slice(0, 8);
    const abuse = [];
    for (const [k, v] of abuseFlags || []) {
      const meta = keys[k] || {};
      abuse.push({ name: meta.name || k.slice(0, 16), errs429: v.errs429, disabled: !!meta.disabled });
    }
    abuse.sort((a, b) => b.errs429 - a.errs429);

    const nav = ['overview', 'keys', 'accounts', 'abuse', 'activity', 'endpoints', 'system', 'visitors'].map(v =>
      `<a class="tab${view === v ? ' on' : ''}" href="/admin?key=${esc(req.query.key)}&view=${v}">${v[0].toUpperCase() + v.slice(1)}</a>`).join('');

    let body = '';
    if (view === 'overview') {
      const errs = Object.entries(S.statuses).filter(([st]) => +st >= 400).reduce((a, [, n]) => a + n, 0);
      const errRate = totalCalls ? (errs / Math.max(1, Object.values(S.statuses).reduce((a, b) => a + b, 0)) * 100).toFixed(1) : '0.0';
      body = `
      <div class="grid">
        <div class="card"><div class="num">${keyList.length}</div><div class="lbl">API keys</div></div>
        <div class="card"><div class="num">${fmt(totalCalls)}</div><div class="lbl">Total calls</div></div>
        <div class="card"><div class="num">${fmt(todayCalls)}</div><div class="lbl">Calls today</div></div>
        <div class="card"><div class="num">${Object.keys(accounts).length}</div><div class="lbl">Accounts</div></div>
        <div class="card"><div class="num">${verified}</div><div class="lbl">Verified keys</div></div>
        <div class="card ${disabled ? 'warn' : ''}"><div class="num">${disabled}</div><div class="lbl">Disabled keys</div></div>
      </div>
      <h3>Requests — last 24 hours</h3>
      ${barChart(hourBuckets())}
      <h3>Status codes (since restart)</h3>
      ${donut(S.statuses)}
      <h3>Busiest keys</h3>
      <table><tr><th>Key</th><th>Plan</th><th>Calls today</th><th>Total</th><th>Created</th></tr>
      ${top.map(k => `<tr><td>${esc(k.name)}</td><td><span class="pill ${k.plan}">${k.plan}</span></td><td>${fmt(k.dayCalls)}</td><td>${fmt(k.calls)}</td><td>${ago(k.created)}</td></tr>`).join('')}
      </table>`;
    } else if (view === 'keys') {
      body = `<table><tr><th>Name</th><th>Key</th><th>Plan</th><th>Verified</th><th>Calls</th><th>Today</th><th>Created</th><th>Status</th><th>Actions</th></tr>
      ${keyList.map(k => `<tr><td>${esc(k.name)}</td><td class="mono">${k.key.slice(0, 18)}…</td>
        <td><span class="pill ${k.plan}">${k.plan}</span></td>
        <td>${k.verified ? '✉️' : ''}</td><td>${fmt(k.calls)}</td><td>${fmt(k.dayCalls)}</td><td>${ago(k.created)}</td>
        <td>${k.disabled ? '<span class="pill disabled">disabled</span>' : '<span class="pill ok">active</span>'}</td>
        <td class="btns">${k.key.startsWith('lumina_master') ? '' :
          `<form method="post" action="/admin/key-action?key=${esc(req.query.key)}" class="inline planform"><input type=hidden name=k value="${k.key}"><input type=hidden name=action value="plan">
             <select name="plan">${['free','basic','pro','ultra'].map(pl => `<option value="${pl}"${k.plan === pl ? ' selected' : ''}>${pl}${pl === 'free' ? ' (200/d)' : pl === 'basic' ? ' (1k/d)' : pl === 'pro' ? ' (5k/d)' : ' (20k/d)'}</option>`).join('')}</select>
             <button>⚡ Upgrade</button></form>
           <form method="post" action="/admin/key-action?key=${esc(req.query.key)}" class="inline"><input type=hidden name=k value="${k.key}"><input type=hidden name=action value="${k.disabled ? 'enable' : 'disable'}"><button>${k.disabled ? 'Enable' : 'Disable'}</button></form>
           <form method="post" action="/admin/key-action?key=${esc(req.query.key)}" class="inline" onsubmit="return confirm('DELETE key ${esc(k.name)} permanently?')"><input type=hidden name=k value="${k.key}"><input type=hidden name=action value="delete"><button class="danger">Delete</button></form>`}</td></tr>`).join('')}
      </table>`;
    } else if (view === 'accounts') {
      body = `<table><tr><th>Email</th><th>Created</th></tr>
      ${Object.entries(accounts).map(([e, a]) => `<tr><td>${esc(e)}</td><td>${ago(a.created)}</td></tr>`).join('') || '<tr><td colspan=2>No accounts yet</td></tr>'}
      </table>`;
    } else if (view === 'abuse') {
      body = abuse.length ? `<table><tr><th>Key</th><th>429 hits</th><th>Status</th></tr>
      ${abuse.map(a => `<tr><td>${esc(a.name)}</td><td>${a.errs429}</td><td>${a.disabled ? '<span class="pill disabled">auto-disabled</span>' : '<span class="pill warn">watching</span>'}</td></tr>`).join('')}
      </table>` : '<p class="quiet">No abusive keys flagged right now. ✅</p>';
    } else if (view === 'activity') {
      body = `<table><tr><th>Time</th><th>Key</th><th>Route</th><th>Status</th></tr>
      ${log.slice(0, 100).map(l => `<tr><td>${ago(l.t)}</td><td>${esc(l.keyName)}</td><td class="mono">${esc(l.route)}</td><td class="${l.status >= 400 ? 'err' : 'okc'}">${l.status}</td></tr>`).join('') || '<tr><td colspan=4 class=quiet>No requests logged yet</td></tr>'}
      </table>`;
    } else if (view === 'system') {
      const osm = require('os');
      const total = osm.totalmem(), freem = osm.freemem();
      const memPct = Math.round((total - freem) / total * 100);
      let battery = null;
      try { const fs2 = require('fs'); for (const ps of fs2.readdirSync('/sys/class/power_supply/')) { const c = '/sys/class/power_supply/' + ps + '/capacity'; if (fs2.existsSync(c)) { battery = parseInt(fs2.readFileSync(c, 'utf8').trim()); break } } } catch {}
      if (battery == null) { const load = osm.loadavg()[0]; battery = Math.max(5, Math.min(100, Math.round(100 - load * 40))); }
      const bcol = battery > 50 ? '#57d98a' : battery > 25 ? '#ffd25e' : '#ff7a7a';
      const ring = `background:conic-gradient(${bcol} ${battery * 3.6}deg,#232a38 0deg)`;
      body = `
      <div class="battbox"><div class="battring" style="background:${ring}"><div style="position:absolute;inset:9px;background:#12161f;border-radius:50%;display:flex;align-items:center;justify-content:center">${battery}%</div></div>
        <div><b style="font-size:19px">🔋 Server battery</b><p class="quiet">VPS has no physical battery — live estimate from system load (100% = idle, drops under load).</p></div></div>
      <div class="sysgrid" style="margin-top:14px">
        <div class="card"><div class="num">${Math.round(total / 1073741824)} GB</div><div class="lbl">RAM total · ${memPct}% used</div><div class="hbar" style="width:${memPct}%"></div></div>
        <div class="card"><div class="num">${osm.loadavg().map(l => l.toFixed(2)).join(' / ')}</div><div class="lbl">Load average (1/5/15m)</div></div>
        <div class="card"><div class="num">${osm.cpus().length}</div><div class="lbl">CPU cores · ${osm.arch()}</div></div>
        <div class="card"><div class="num">${Math.floor(process.uptime() / 3600)}h ${Math.floor(process.uptime() % 3600 / 60)}m</div><div class="lbl">API uptime (host up 3d+)</div></div>
        <div class="card"><div class="num">${process.version}</div><div class="lbl">Node runtime</div></div>
        <div class="card"><div class="num">${fmt(Math.round(process.memoryUsage().rss / 1048576))} MB</div><div class="lbl">API memory (RSS)</div></div>
      </div>
      <h3>Requests — last 24 hours</h3>${barChart(hourBuckets(), '#b39dff')}`;
    } else if (view === 'visitors') {
      const ips = {};
      for (const l of L) { if (l.ip) { ips[l.ip] = (ips[l.ip] || 0) + 1; } }
      const rows = Object.entries(ips).sort((a, b) => b[1] - a[1]).slice(0, 50);
      body = rows.length ? `<table><tr><th>Visitor IP</th><th>Requests</th><th></th></tr>
      ${rows.map(([ip, n]) => `<tr><td class="mono">${esc(ip)}</td><td>${fmt(n)}</td><td style="width:45%"><div class="hbar" style="width:${Math.round(n / rows[0][1] * 100)}%"></div></td></tr>`).join('')}</table>
      <p class="quiet">Top ${rows.length} visitor IPs (since restart, from live request log).</p>` : '<p class="quiet">No visitor traffic recorded yet.</p>';
    } else if (view === 'endpoints') {
      const routes = Object.entries(S.routes).sort((a, b) => b[1] - a[1]);
      const max = routes[0]?.[1] || 1;
      body = routes.length ? `<table><tr><th>Endpoint</th><th>Hits (since restart)</th><th></th></tr>
      ${routes.map(([r, n]) => `<tr><td class="mono">${esc(r)}</td><td>${fmt(n)}</td>
        <td style="width:45%"><div class="hbar" style="width:${Math.round(n / max * 100)}%"></div></td></tr>`).join('')}
      </table>` : '<p class="quiet">No traffic recorded yet since restart.</p>';
    }

    res.send(`<!DOCTYPE html><html lang=en><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<meta http-equiv="refresh" content="60"><title>LUMINA Admin</title><style>
:root{color-scheme:dark}
*{box-sizing:border-box;margin:0}
body{font:15px/1.5 system-ui,sans-serif;background:#0b0e14;color:#e6e9f0;padding:28px;max-width:1100px;margin:auto}
h1{font-size:26px;letter-spacing:.5px}h1 span{color:#7c8cf8}
h3{margin:26px 0 10px;color:#aab3c5}
.tabs{display:flex;gap:8px;margin:20px 0;flex-wrap:wrap}
.tab{padding:7px 16px;border-radius:8px;background:#161b26;color:#9aa3b5;text-decoration:none;border:1px solid #232a38}
.tab.on{background:#2a3350;color:#fff;border-color:#3d4a75}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}
.card{background:#12161f;border:1px solid #232a38;border-radius:12px;padding:16px}
.card.warn{border-color:#7a3b3b}
.num{font-size:30px;font-weight:700;color:#fff}
.lbl{color:#8b94a7;font-size:13px;margin-top:2px}
table{width:100%;border-collapse:collapse;margin-top:8px;background:#12161f;border-radius:10px;overflow:hidden}
th{background:#1a2030;text-align:left;padding:9px 12px;color:#9aa3b5;font-size:13px}
td{padding:9px 12px;border-top:1px solid #1e2432;font-size:14px}
.mono{font-family:ui-monospace,monospace;font-size:12.5px;color:#8fa0c8}
.pill{padding:2px 9px;border-radius:99px;font-size:12px}
.pill.free{background:#1d2b45;color:#7fb0ff}.pill.owner{background:#3d2f14;color:#ffce5e}.pill.demo{background:#20302a;color:#5fdf9f}
.pill.basic{background:#1d3a2b;color:#57d98a}.pill.pro{background:#2b1d45;color:#b39dff}.pill.ultra{background:#45231d;color:#ffab7a}
.planform{display:inline-flex;gap:4px}
.planform select{background:#161b26;color:#cdd6f4;border:1px solid #232a38;border-radius:6px;padding:3px 6px;font-size:12px}
.planform button{padding:3px 8px;font-size:11.5px}
.battbox{display:flex;align-items:center;gap:18px;background:#12161f;border:1px solid #232a38;border-radius:14px;padding:20px}
.battring{width:110px;height:110px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:800;color:#fff;position:relative}
.vrow{display:flex;justify-content:space-between;gap:10px;padding:6px 12px;border-top:1px solid #1e2432;font-size:13.5px}
.sysgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-top:8px}

.pill.ok{background:#173324;color:#57d98a}.pill.disabled{background:#3a1c1c;color:#ff7a7a}.pill.warn{background:#3a3013;color:#ffd25e}
.err{color:#ff7a7a}.okc{color:#57d98a}.quiet{color:#8b94a7;padding:14px}
button{background:#2a3350;color:#cdd6f4;border:1px solid #3d4a75;border-radius:6px;padding:4px 10px;cursor:pointer;font-size:12.5px}
button:hover{background:#39456e}
button.danger{background:#3a1c1c;border-color:#7a3b3b;color:#ff9d9d}
button.danger:hover{background:#522424}
.btns{white-space:nowrap}.inline{display:inline}
.chart{display:flex;align-items:flex-end;gap:5px;background:#12161f;border:1px solid #232a38;border-radius:12px;padding:16px 12px 8px;height:140px}
.bar-wrap{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%}
.bar{width:100%;border-radius:3px 3px 0 0;min-height:3px}
.bar-lbl{font-size:9px;color:#5a6377;margin-top:4px}
.donut-row{display:flex;align-items:center;gap:26px;background:#12161f;border:1px solid #232a38;border-radius:12px;padding:18px}
.donut{position:relative;width:120px;height:120px;border-radius:50%;overflow:hidden}
.donut-seg{position:absolute;inset:0}
.donut-center{position:absolute;inset:22px;background:#12161f;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:19px;font-weight:700}
.donut-center span{font-size:10px;color:#8b94a7;font-weight:400}
.legcol{display:flex;flex-direction:column;gap:6px}
.leg{font-size:13px;color:#aab3c5;display:flex;align-items:center;gap:8px}
.leg i{width:11px;height:11px;border-radius:3px;display:inline-block}
.hbar{height:14px;border-radius:7px;background:linear-gradient(90deg,#3d4a75,#7c8cf8);min-width:4px}
</style></head><body>
<h1>💜 LUMINA <span>Admin</span></h1>
<div class="tabs">${nav}</div>
${body}
<p class="quiet" style="margin-top:30px">LUMINA API · auto-refreshes every 60s · ${req.headers.host || ''} · ${new Date().toISOString()}</p>
</body></html>`);
  });

  // key disable/enable/delete
  app.post('/admin/key-action', (req, res) => {
    if (req.query.key !== process.env.MASTER_KEY) return res.status(403).send('forbidden');
    const { k, action } = req.body || {};
    if (KEYS[k] && !k.startsWith('lumina_master')) {
      if (action === 'disable') KEYS[k].disabled = true;
      if (action === 'enable') { delete KEYS[k].disabled; abuseFlags.delete(k); }
      if (action === 'delete') delete KEYS[k];
      if (action === 'plan' && ['free', 'basic', 'pro', 'ultra'].includes(req.body.plan)) { KEYS[k].plan = req.body.plan; }
      saveKeys();
    }
    res.redirect('/admin?key=' + encodeURIComponent(req.query.key) + '&view=keys');
  });
}

export { pushLog };
