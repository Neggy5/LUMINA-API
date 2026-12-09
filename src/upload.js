// upload.js — LUMINA: file upload endpoints (multi-host with failover: gofile, uguu, tmpfiles)
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function addUpload(v1, H) {
  const { ok, T } = H;
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

  const getJson = (url, t = 20000) => new Promise((resolve, reject) => {
    fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(t) })
      .then(r => r.json()).then(resolve).catch(reject);
  });

  // stream the incoming request body to a temp file
  const saveBody = (req, maxMB = 100) => new Promise((resolve, reject) => {
    const tmp = path.join(os.tmpdir(), `lumina_up_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
    const ws = fs.createWriteStream(tmp);
    let size = 0; const limit = maxMB * 1024 * 1024;
    let done = false;
    req.on('data', c => { ws.write(c); size += c.length; if (size > limit) { done = true; ws.destroy(); fs.unlinkSync(tmp); reject(new Error(`file too large (max ${maxMB}MB)`)) } });
    req.on('end', () => { if (!done) { ws.end(() => resolve({ tmp, size })) } });
    req.on('error', e => { if (!done) reject(e) });
    ws.on('error', e => { if (!done) reject(e) });
  });

  const curlUpload = (args, t = 300000) => new Promise((resolve, reject) => {
    execFile('curl', ['-s', '--max-time', String(Math.round(t / 1000)), '-A', UA, ...args], { maxBuffer: 5e6 }, (err, out) => {
      if (err) return reject(err); try { resolve(JSON.parse(out)) } catch (e) { reject(new Error('bad json: ' + String(out).slice(0, 80))) }
    });
  });

  // hosts — each returns { url, direct, downloadPage, expires }
  const HOSTS = {
    gofile: async (tmp, name) => {
      const s = await getJson('https://api.gofile.io/servers');
      const srv = s?.data?.servers?.[0]?.name;
      if (!srv) throw new Error('no gofile server');
      const j = await curlUpload(['-F', `file=@${tmp};filename=${name}`, `https://${srv}.gofile.io/uploadFile`]);
      if (j?.status !== 'ok' || !j?.data?.downloadPage) throw new Error('gofile failed');
      return { host: 'gofile.io', downloadPage: j.data.downloadPage, direct: `https://${srv}.gofile.io/download/web/${j.data.code}/${encodeURIComponent(j.data.name)}`, file_id: j.data.code, size: j.data.size, md5: j.data.md5, expires: 'never (while it gets downloads)' };
    },
    uguu: async (tmp, name) => {
      const j = await curlUpload(['-F', `files[]=@${tmp};filename=${name}`, 'https://uguu.se/upload?output=json']);
      const f = j?.files?.[0];
      if (!f?.url) throw new Error('uguu failed');
      return { host: 'uguu.se', direct: f.url, downloadPage: f.url, size: f.size, md5: f.hash, expires: '3 hours' };
    },
    tmpfiles: async (tmp, name) => {
      // tmpfiles rejects short names (<4 chars?) and unknown extensions — pad & default
      let n = String(name || 'upload.bin').replace(/[^A-Za-z0-9._-]/g, '');
      // tmpfiles: basename must be >=2 chars + valid extension, else 'Invalid file name'
      const m = n.match(/^(.*?)(\.[A-Za-z0-9]{2,5})?$/);
      if (!m[2] || m[1].length < 2) n = (m[1] || 'file').padStart(2, 'up') + (m[2] || '.bin');
      const j = await curlUpload(['-F', `file=@${tmp};filename=${n}`, 'https://tmpfiles.org/api/v1/upload']);
      const u = j?.data?.url || (j?.data?.data?.url);
      if (!u) throw new Error('tmpfiles failed: ' + (j?.message || 'no url'));
      return { host: 'tmpfiles.org', downloadPage: u, direct: u.replace('tmpfiles.org/', 'tmpfiles.org/dl/'), size: null, expires: '60 minutes' };
    },
  };

  // POST /api/v1/upload — raw body upload; ?host=gofile|uguu|tmpfiles|auto (default auto: try each until success)
  v1.post('/upload', async (req, res) => {
    let saved = null;
    try {
      if (req.readableEnded) return res.status(400).json({ ok: false, error: 'Body was consumed by the JSON/form parser. Send the raw file with Content-Type: application/octet-stream (curl: --data-binary @file -H "Content-Type: application/octet-stream")' });
      saved = await saveBody(req, 100);
      if (saved.size === 0) return res.status(400).json({ ok: false, error: 'Empty upload — send the file as the request body' });
      const name = T(req, 'filename') || `upload_${Date.now()}.bin`;
      const chosen = T(req, 'host');
      const order = chosen && HOSTS[chosen] ? [chosen] : ['gofile', 'uguu', 'tmpfiles'];
      const errors = [];
      for (const h of order) {
        try {
          const r = await HOSTS[h](saved.tmp, name);
          return ok(res, { endpoint: 'upload', filename: name, bytes: saved.size, ...r, errors: errors.length ? errors : undefined });
        } catch (e) { errors.push(`${h}: ${e.message}`) }
      }
      res.status(502).json({ ok: false, error: 'All upload hosts failed', details: errors });
    } catch (e) {
      res.status(400).json({ ok: false, error: e.message });
    } finally {
      if (saved) { try { fs.unlinkSync(saved.tmp) } catch (e) { } }
    }
  });

  // info endpoint
  v1.get('/upload/hosts', (req, res) => ok(res, {
    endpoint: 'upload/hosts',
    hosts: [
      { id: 'gofile', max_size: 'unlimited-ish', retention: 'long (removed when inactive)', direct_download: true },
      { id: 'uguu', max_size: '128MB', retention: '3 hours', direct_download: true },
      { id: 'tmpfiles', max_size: '100MB', retention: '60 minutes', direct_download: true },
    ],
    usage: 'POST /api/v1/upload with the raw file as request body; optional ?host=gofile|uguu|tmpfiles&filename=myname.mp4',
    max_size: '100MB via this API (gofile supports more on their site)',
  }));
}
