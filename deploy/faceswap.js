// faceswap.js - LUMINA pack: Live3D face swap (bridges to local Playwright service on :3000)
// Original scraper by Godszeal; deployed at ~/lumina-faceswap (systemd unit: lumina-faceswap)
import { execFile } from 'node:child_process';

export function addFaceswap(v1, H) {
  const { ok, T } = H;
  const UA = 'Mozilla/5.0 Chrome/131';
  const BRIDGE = 'http://127.0.0.1:3000';

  const bridge = (path, t = 150000) => new Promise((resolve, reject) => {
    execFile('curl', ['-s', '--max-time', String(Math.round(t / 1000)), '-A', UA, BRIDGE + path],
      { maxBuffer: 5e6 }, (err, out) => {
        if (err) return reject(new Error('bridge unreachable (is lumina-faceswap running?)'));
        try { resolve(JSON.parse(out)) } catch { reject(new Error('bridge bad response')) }
      });
  });

  v1.get('/faceswap', async (req, res) => { try {
    const source = T(req, 'source'); const face = T(req, 'face');
    if (!source || !face) return res.status(400).json({ ok: false, error: 'Missing ?source=<image_url>&face=<image_url> - both must be direct http(s) image URLs' });
    const path = '/?source=' + encodeURIComponent(source) + '&face=' + encodeURIComponent(face);
    const j = await bridge(path, 150000);
    if (j.status === true && j.result) return ok(res, {
      endpoint: 'faceswap', engine: 'Live3D AI Face Swap', source, face,
      result_url: j.result.result_url,
      note: 'takes 30-120s; result URL is hosted by Live3D and may expire'
    });
    res.status(502).json({ ok: false, error: j.error || 'face swap failed' });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/faceswap/health', async (req, res) => { try {
    const j = await bridge('/health', 15000);
    ok(res, { endpoint: 'faceswap/health', bridge: 'up', service: j.service, uptime_s: Math.round(j.uptime || 0) });
  } catch (e) { ok(res, { endpoint: 'faceswap/health', bridge: 'down', error: e.message }) } });
}
