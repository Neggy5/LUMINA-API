// ai2.js — LUMINA v5.4: +15 AI endpoints (claude, deepseek, pollinations chat/image + task suite)
import { execFile } from 'node:child_process';

export function addAI2(v1, H) {
  const { ok, T } = H;
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

  const getJson = (url, t = 60000) => new Promise((resolve, reject) => {
    execFile('curl', ['-s', '-L', '--max-time', String(Math.round(t / 1000)), '-A', UA, '-H', 'Accept: application/json', url], { maxBuffer: 10e6 }, (err, out) => {
      if (err) return reject(err); try { resolve(JSON.parse(out)) } catch (e) { reject(new Error('bad json')) }
    });
  });

  // engine 1: Omegatech Claude
  const claude = (prompt, t = 90000) => getJson(`https://api.omegatech.app/api/ai/claude?text=${encodeURIComponent(prompt)}&action=chat`, t).then(j => {
    const r = j?.result || j?.data?.reply || j?.reply;
    if (!r) throw new Error('claude empty');
    return String(r).replace(/:::writing\{[\s\S]*?\}/g, '').trim();
  });
  // engine 2: Omegatech DeepSeek (upstream currently returns empty answers — kept for when it recovers)
  const deepseek = (prompt, t = 90000) => getJson(`https://api.omegatech.app/api/ai/deepseek?message=${encodeURIComponent(prompt)}&action=chat`, t).then(j => {
    const r = j?.answer || j?.result || j?.reply;
    if (!r) throw new Error('deepseek empty');
    return String(r).replace(/:::writing\{[\s\S]*?\}/g, '').trim();
  });
  // engine 3: Pollinations (GET text)
  const polli = (prompt, t = 60000) => new Promise((resolve, reject) => {
    execFile('curl', ['-s', '-L', '--max-time', String(Math.round(t / 1000)), '-A', UA, `https://text.pollinations.ai/${encodeURIComponent(prompt)}`], { maxBuffer: 2e6 }, (err, out) => {
      if (err) return reject(err);
      const s = String(out).trim();
      if (!s || /rate.?limit|budget|Service Suspended|^\s*\d{3} (Not Found|Forbidden|Bad Gateway|Internal Server Error)|^\s*<!DOCTYPE|^\s*<html/i.test(s.slice(0, 200))) return reject(new Error('pollinations unavailable'));
      resolve(s);
    });
  });
  // engine 4: Pollinations image
  const polliImage = (prompt, t = 120000) => new Promise((resolve, reject) => {
    execFile('curl', ['-s', '-o', '/dev/null', '-w', '%{http_code} %{content_type}', '--max-time', String(Math.round(t / 1000)), '-A', UA, `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&nologo=true`], { maxBuffer: 1e6 }, (err, out) => {
      if (err) return reject(err);
      const [code, ct] = String(out).split(' ');
      if (code !== '200' || !/image/.test(ct)) return reject(new Error('image gen failed ' + code));
      resolve(`https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&nologo=true&seed=${Date.now() % 1e6}`);
    });
  });
  // combined brain: claude → deepseek → pollinations
  const brain = async (prompt) => {
    for (const fn of [polli, claude, deepseek]) {
      try { return { text: await fn(prompt), engine: fn === claude ? 'claude' : fn === deepseek ? 'deepseek' : 'pollinations' } } catch (e) { }
    }
    throw new Error('all AI engines failed');
  };
  const task = (label, tmpl) => v1.get(`/ai/${label}`, async (req, res) => { try {
    const q = T(req, 'q'); if (!q) return res.status(400).json({ ok: false, error: 'Missing ?q=' });
    const { text, engine } = await brain(tmpl(q));
    ok(res, { endpoint: `ai/${label}`, query: q, engine, result: text });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  // ── core engines ──
  v1.get('/ai/claude', async (req, res) => { try {
    const q = T(req, 'q'); if (!q) return res.status(400).json({ ok: false, error: 'Missing ?q=' });
    let text, engine;
    try { text = await claude(q); engine = 'claude' } catch { ({ text, engine } = await brain(q)) }
    ok(res, { endpoint: 'ai/claude', query: q, engine, response: text });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/ai/deepseek', async (req, res) => { try {
    const q = T(req, 'q'); if (!q) return res.status(400).json({ ok: false, error: 'Missing ?q=' });
    let text, engine;
    try { text = await deepseek(q); engine = 'deepseek' } catch { ({ text, engine } = await brain(q)) }
    ok(res, { endpoint: 'ai/deepseek', query: q, engine, response: text });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/ai/image2', async (req, res) => { try {
    const p = T(req, 'prompt'); if (!p) return res.status(400).json({ ok: false, error: 'Missing ?prompt=' });
    ok(res, { endpoint: 'ai/image2', prompt: p, engine: 'pollinations', image_url: await polliImage(p) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  v1.get('/ai/image-flux', async (req, res) => { try {
    const p = T(req, 'prompt'); if (!p) return res.status(400).json({ ok: false, error: 'Missing ?prompt=' });
    ok(res, { endpoint: 'ai/image-flux', prompt: p, engine: 'pollinations (flux)',
      image_url: `https://image.pollinations.ai/prompt/${encodeURIComponent(p)}?width=1024&height=1024&nologo=true&seed=${Date.now() % 1e6}`,
      note: 'URL returns a fresh JPEG/PNG (each fetch generates a new image) — takes up to 60s' });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } });

  // ── task suite (multi-engine auto-failover) ──
  task('explain', q => `Explain simply and clearly:\n${q}`);
  task('code', q => `Write clean, working code for this. Include brief comments:\n${q}`);
  task('fix-code', q => `Find and fix the bugs in this code. Show the corrected version:\n${q}`);
  task('explain-code', q => `Explain what this code does, line by line where helpful:\n${q}`);
  task('essay', q => `Write a short, well-structured essay about:\n${q}`);
  task('story', q => `Write a creative short story about:\n${q}`);
  task('poem', q => `Write a poem about:\n${q}`);
  task('rewrite', q => `Rewrite this text to be clearer and more engaging:\n${q}`);
  task('grammar', q => `Correct all grammar and spelling mistakes in this text, return only the corrected version:\n${q}`);
  task('paraphrase', q => `Paraphrase this text with different wording:\n${q}`);
  task('ideas', q => `Give 10 creative ideas for:\n${q}`);
  task('pros-cons', q => `List the pros and cons of:\n${q}`);
  task('recipe', q => `Give a detailed recipe for:\n${q}`);
  task('workout', q => `Create a workout plan for:\n${q}`);
  task('study-plan', q => `Create a study plan for:\n${q}`);
  task('email-draft', q => `Draft a professional email about:\n${q}`);
  task('tweet', q => `Write a viral-worthy tweet (under 280 chars) about:\n${q}`);
  task('caption', q => `Write 5 social media captions for:\n${q}`);
  task('slogan', q => `Write 10 catchy slogans for:\n${q}`);
  task('name-ideas', q => `Suggest 10 names for:\n${q}`);
  task('seo', q => `Suggest SEO keywords and a meta description for:\n${q}`);
  task('interview', q => `Generate 10 likely interview questions and strong sample answers for:\n${q}`);
  task('resume', q => `Improve this resume/CV text professionally:\n${q}`);
  task('translate-smart', q => `Translate this to fluent English (or if already English, translate to French):\n${q}`);
}
