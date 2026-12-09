// videogen.js - LUMINA pack: AI video generation
// PRIMARY: OUR OWN generator (lumina-vidgen service on :3001) - no third-party video API:
//   pollinations script -> pollinations scene images -> gTTS narration -> ffmpeg ken-burns -> MP4 1280x720
// BONUS: external providers (user supplies their own key).
import { execFile } from 'node:child_process';
import http from 'node:http';

const VIDGEN = 'http://127.0.0.1:3001';

function httpReq(url, opts = {}) {
  return new Promise((resolve) => {
    const req = http.request(url, { method: opts.method || 'GET', headers: opts.headers || {} }, (res) => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => { try { resolve({ status: res.statusCode, data: JSON.parse(body) }); } catch { resolve({ status: res.statusCode, raw: body.slice(0, 300) }); } });
    });
    req.on('error', () => resolve({ status: 0, data: { ok: false, error: 'vidgen service unreachable' } }));
    if (opts.body) req.write(JSON.stringify(opts.body));
    req.end();
  });
}

function curlJson(url, opts = {}) {
  return new Promise((resolve) => {
    const args = ['-s', '--max-time', String(opts.timeout || 120), '-A', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131', url];
    if (opts.headers) for (const [k, v] of Object.entries(opts.headers)) args.push('-H', `${k}: ${v}`);
    if (opts.method === 'POST') args.push('-X', 'POST');
    if (opts.body) args.push('-d', JSON.stringify(opts.body));
    execFile('curl', args, { maxBuffer: 4e6 }, (err, out) => {
      if (err) return resolve({ ok: false, error: 'upstream unreachable' });
      try { resolve({ ok: true, data: JSON.parse(out) }); }
      catch { resolve({ ok: false, error: 'bad json from upstream', raw: String(out).slice(0, 300) }); }
    });
  });
}

function needKey(req) {
  return (req.query.key && String(req.query.key).trim()) || null;
}

const PROVIDERS = [
  { id: 'own', name: 'LUMINA Own Generator (no key needed!)', signup: null },
  { id: 'paxsenix', name: 'PaxSenix API', signup: 'https://api.paxsenix.org (free key, 30 req/min)' },
  { id: 'kvid', name: 'KVID.ai', signup: 'https://kvid.ai/settings/api-keys' },
  { id: 'nanogpt', name: 'NanoGPT', signup: 'https://nano-gpt.com' },
  { id: 'vadoo', name: 'Vadoo Viral API', signup: 'https://viral.vadoo.tv/profile' }
];

export function addVideogen(v1) {

  // ======== OUR OWN GENERATOR (keyless) ========
  v1.get('/videogen/own/generate', async (req, res) => {
    try {
      const topic = req.query.topic || req.query.prompt || req.query.q || '';
      if (!topic) return res.status(400).json({ creator: 'zukoxmd', status: false, error: 'missing ?topic=' });
      const scenes = Math.min(Math.max(parseInt(req.query.scenes) || 4, 2), 8);
      const r = await httpReq(`${VIDGEN}/generate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: { topic, scenes, motion: req.query.motion } });
      if (r.status !== 200) return res.status(502).json({ creator: 'zukoxmd', status: false, error: 'generator unavailable', detail: r.data });
      return res.json({ creator: 'zukoxmd', status: true, engine: 'own (script->images->tts->ffmpeg)', job_id: r.data.id, poll: `/videogen/own/status?job=${r.data.id}`, note: 'generation takes 2-4 minutes' });
    } catch (e) { return res.status(500).json({ creator: 'zukoxmd', status: false, error: e.message }); }
  });

  v1.get('/videogen/own/status', async (req, res) => {
    try {
      const job = String(req.query.job || req.query.id || '').replace(/[^a-z0-9]/gi, '');
      if (!job) return res.status(400).json({ creator: 'zukoxmd', status: false, error: 'missing ?job=' });
      const r = await httpReq(`${VIDGEN}/status/${job}`);
      const j = r.data || {};
      const out = { creator: 'zukoxmd', status: true, job: job, state: j.state, seconds: j.seconds, script: j.script, error: j.error };
      if (j.state === 'done') out.video_url = `/videogen/own/video?job=${job}`;
      return res.json(out);
    } catch (e) { return res.status(500).json({ creator: 'zukoxmd', status: false, error: e.message }); }
  });

  v1.get('/videogen/own/video', async (req, res) => {
    const job = String(req.query.job || req.query.id || '').replace(/[^a-z0-9]/gi, '');
    if (!job) return res.status(400).json({ creator: 'zukoxmd', status: false, error: 'missing ?job=' });
    const r = await httpReq(`${VIDGEN}/status/${job}`);
    if (!r.data || r.data.state !== 'done' || !r.data.file) return res.status(404).json({ creator: 'zukoxmd', status: false, error: 'not ready or unknown job' });
    execFile('curl', ['-s', `${VIDGEN}/video/${job}`, '-o', '-'], { maxBuffer: 50e6, encoding: 'buffer' }, (err, buf) => {
      if (err || !buf || buf.length < 1000) return res.status(502).json({ creator: 'zukoxmd', status: false, error: 'video fetch failed' });
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Disposition', `inline; filename="vidgen_${job}.mp4"`);
      return res.send(buf);
    });
  });

  // ======== EXTERNAL PROVIDERS (bonus, need user key) ========
  v1.get('/videogen/paxsenix/:model', async (req, res) => {
    try {
      const key = needKey(req);
      if (!key) return res.status(400).json({ creator: 'zukoxmd', status: false, error: 'missing key', hint: 'get a FREE key at api.paxsenix.org, then pass ?key=YOURKEY - or use /videogen/own/generate (no key!)' });
      const model = String(req.params.model || 'veo-3.1').replace(/[^a-z0-9.-]/gi, '');
      const prompt = req.query.prompt || req.query.text || req.query.q || '';
      if (!prompt) return res.status(400).json({ creator: 'zukoxmd', status: false, error: 'missing prompt (?prompt=)' });
      const r = await curlJson(`https://api.paxsenix.org/ai-video/${model}?text=${encodeURIComponent(prompt)}`, { headers: { 'x-api-key': key }, timeout: 180 });
      return res.json({ creator: 'zukoxmd', status: !!r.ok, provider: 'paxsenix', model, result: r.data || r });
    } catch (e) { return res.status(500).json({ creator: 'zukoxmd', status: false, error: e.message }); }
  });

  v1.get('/videogen/kvid/submit', async (req, res) => {
    try {
      const key = needKey(req);
      if (!key) return res.status(400).json({ creator: 'zukoxmd', status: false, error: 'missing key', hint: 'create key at kvid.ai/settings/api-keys, pass ?key=' });
      const prompt = req.query.prompt || req.query.text || '';
      if (!prompt) return res.status(400).json({ creator: 'zukoxmd', status: false, error: 'missing prompt' });
      const model = req.query.model || 'wan';
      const image = req.query.image || null;
      const body = { prompt, model, function: image ? 'img2vid' : 'txt2vid', resolution: req.query.resolution || '480p', duration: 4, aspect_ratio: req.query.ratio || '16:9' };
      if (image) body.image_url = image;
      const r = await curlJson('https://api.kvid.ai/ai/generation/' + (image ? 'image-to-video' : 'text-to-video') + '/generate-async', { method: 'POST', headers: { 'api-key': key, 'Content-Type': 'application/json' }, body, timeout: 120 });
      const job = (r.data && r.data.data && r.data.data.job_id) || null;
      return res.json({ creator: 'zukoxmd', status: true, provider: 'kvid', job_id: job, note: 'poll /videogen/kvid/status?key=...&jobId=' + (job || ''), submit_response: r.data });
    } catch (e) { return res.status(500).json({ creator: 'zukoxmd', status: false, error: e.message }); }
  });

  v1.get('/videogen/kvid/status', async (req, res) => {
    try {
      const key = needKey(req);
      const jobId = req.query.jobId || req.query.job || '';
      if (!key || !jobId) return res.status(400).json({ creator: 'zukoxmd', status: false, error: 'need ?key= and ?jobId=' });
      const st = await curlJson(`https://api.kvid.ai/ai/generation/status?jobId=${encodeURIComponent(jobId)}`, { headers: { 'api-key': key } });
      let result = null;
      if (st.data && st.data.data && st.data.data.status === 'completed') {
        result = await curlJson(`https://api.kvid.ai/ai/generation/result?jobId=${encodeURIComponent(jobId)}`, { headers: { 'api-key': key } });
      }
      return res.json({ creator: 'zukoxmd', status: true, provider: 'kvid', job: st.data, result: result && result.data });
    } catch (e) { return res.status(500).json({ creator: 'zukoxmd', status: false, error: e.message }); }
  });

  v1.get('/videogen/nanogpt', async (req, res) => {
    try {
      const key = needKey(req);
      if (!key) return res.status(400).json({ creator: 'zukoxmd', status: false, error: 'missing key', hint: 'key from nano-gpt.com, pass ?key=' });
      const prompt = req.query.prompt || req.query.text || '';
      const model = req.query.model || 'veo3';
      if (!prompt) return res.status(400).json({ creator: 'zukoxmd', status: false, error: 'missing prompt' });
      const r = await curlJson('https://nano-gpt.com/api/v1/videos', { method: 'POST', headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' }, body: { model, prompt }, timeout: 300 });
      return res.json({ creator: 'zukoxmd', status: !!r.ok, provider: 'nanogpt', result: r.data || r });
    } catch (e) { return res.status(500).json({ creator: 'zukoxmd', status: false, error: e.message }); }
  });

  v1.get('/videogen/vadoo', async (req, res) => {
    try {
      const key = needKey(req);
      if (!key) return res.status(400).json({ creator: 'zukoxmd', status: false, error: 'missing key', hint: 'key from viral.vadoo.tv/profile, pass ?key=' });
      const topic = req.query.topic || req.query.prompt || '';
      if (!topic) return res.status(400).json({ creator: 'zukoxmd', status: false, error: 'missing ?topic=' });
      const body = { topic, voice: req.query.voice || 'Charlie', theme: req.query.theme || 'Hormozi_1', language: req.query.language || 'English', duration: req.query.duration || '30-60' };
      const r = await curlJson('https://viralapi.vadoo.tv/api/generate_video', { method: 'POST', headers: { 'X-API-KEY': key, 'Content-Type': 'application/json' }, body, timeout: 120 });
      return res.json({ creator: 'zukoxmd', status: !!r.ok, provider: 'vadoo', note: 'download URL arrives at your configured webhook', result: r.data || r });
    } catch (e) { return res.status(500).json({ creator: 'zukoxmd', status: false, error: e.message }); }
  });

  // ---- provider directory ----
  v1.get('/videogen/providers', (req, res) => res.json({
    creator: 'zukoxmd', status: true, count: PROVIDERS.length, providers: PROVIDERS,
    own_engine: {
      endpoints: [
        'GET /videogen/own/generate?topic=...&scenes=2-8 (NO KEY - our own pipeline)',
        'GET /videogen/own/status?job=ID',
        'GET /videogen/own/video?job=ID (returns mp4)',
      ],
      how: 'pollinations script -> pollinations scene images -> gTTS narration -> ffmpeg ken-burns zoom -> MP4 1280x720'
    },
    external: [
      'GET /videogen/paxsenix/:model?key=&prompt= (veo-3.1, grok-video, omni-flash)',
      'GET /videogen/kvid/submit?key=&prompt=&model=wan|seedance|veo3.1&image=optional',
      'GET /videogen/kvid/status?key=&jobId=',
      'GET /videogen/nanogpt?key=&prompt=&model=veo3',
      'GET /videogen/vadoo?key=&topic=&voice=&theme=',
    ]
  }));
}
