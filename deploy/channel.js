// channel.js — WhatsApp Channel tools: info via whatsapp.com scrape, invite validation
export function addChannel(v1, H) {
  const { ok, T, httpGet } = H
  const UA2 = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36' }

  v1.get('/channel/info', async (req, res) => {
    const u = T(req, 'url') || T(req, 'invite')
    if (!u) return res.status(400).json({ ok: false, error: 'Missing ?url= (whatsapp.com/channel/...) or ?invite=code' })
    try {
      let invite = String(u).match(/channel\/([\w-]+)/)?.[1] || String(u).trim()
      if (!/^[\w-]{20,}$/.test(invite)) return res.status(400).json({ ok: false, error: 'Invalid channel invite code' })
      const html = await httpGet('https://www.whatsapp.com/channel/' + invite, 25000, UA2)
      const unesc = s => String(s || '').replace(/&(amp|lt|gt|quot|#x[0-9a-f]+|#\d+);/gi, m => m) // keep raw, decode below
      const title = (html.match(/og:title" content="([^"]*)"/) || [])[1] || null
      const desc = (html.match(/og:description" content="([^"]*)"/) || [])[1] || null
      const image = (html.match(/og:image" content="([^"]*)"/) || [])[1] || null
      const dec = s => s ? s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>') : null
      const followers = (dec(desc).match(/([\d.,]+K?M?)\s*followers/i) || [])[1] || null
      ok(res, {
        platform: 'whatsapp_channel', invite,
        url: 'https://www.whatsapp.com/channel/' + invite,
        name: dec(title), description: dec(desc), followers,
        avatar: image ? image.replace(/&amp;/g, '&') : null,
        exists: !!title,
      })
    } catch (e) { res.status(502).json({ ok: false, error: 'Channel scrape failed: ' + e.message }) }
  })

  v1.get('/channel/validate', async (req, res) => {
    const u = T(req, 'url') || T(req, 'invite')
    if (!u) return res.status(400).json({ ok: false, error: 'Missing ?url= or ?invite=' })
    try {
      const invite = String(u).match(/channel\/([\w-]+)/)?.[1] || String(u).trim()
      const html = await httpGet('https://www.whatsapp.com/channel/' + invite, 20000, UA2)
      const found = !!html.match(/og:title" content="([^"]*)"/)?.[1]
      ok(res, { invite, exists: found })
    } catch (e) { ok(res, { invite: u, exists: false, error: e.message }) }
  })
}

// bridge: send reaction via ZUKO bot's Baileys session
export function addChannelReact(v1, H) {
  const { ok, T } = H
  v1.get('/channel/react', async (req, res) => {
    const u = T(req, 'url')
    const emoji = (T(req, 'emoji') || '').slice(0, 8)
    if (!u || !emoji) return res.status(400).json({ ok: false, error: 'Missing ?url= (channel post link) or ?emoji=' })
    if (!/whatsapp\.com\/channel\/[\w-]+\/\d+/.test(u)) return res.status(400).json({ ok: false, error: 'URL must be a channel POST link: https://whatsapp.com/channel/<invite>/<messageId>' })
    try {
      const r = await fetch('http://10.128.6.206:25568/api/channel/react', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: u, emoji }),
        signal: AbortSignal.timeout(30000),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok || !j.ok) return res.status(r.status === 429 ? 429 : 502).json({ ok: false, error: j.error || ('bridge ' + r.status) })
      ok(res, { platform: 'whatsapp_channel', reacted: true, channel: j.channel, message_id: j.messageId, emoji: j.emoji, via: 'ZUKO XMD bridge' })
    } catch (e) { res.status(502).json({ ok: false, error: 'Bridge unreachable: ' + e.message }) }
  })
}

// bridge 2: Omegatech Rch (third-party VIP session, supports multiple emojis, queued)
export function addChannelReact2(v1, H) {
  const { ok, T, J } = H
  v1.get('/channel/react2', async (req, res) => {
    const u = T(req, 'url')
    const emoji = (T(req, 'emoji') || '').trim()
    if (!u || !/whatsapp\.com\/channel\/[\w-]+\/\d+/.test(u)) return res.status(400).json({ ok: false, error: 'Missing/bad ?url= (must be a channel POST link with message ID)' })
    if (!emoji) return res.status(400).json({ ok: false, error: 'Missing ?emoji= (can be multiple, comma-separated: 🔥,❤️,💀)' })
    try {
      const j = await J('https://api.omegatech.app/api/Fun/Rch?action=react&url=' + encodeURIComponent(u) + '&emoji=' + encodeURIComponent(emoji), 60000)
      const d = j?.data || {}
      if (!j?.success || (d.ok === false)) return res.status(502).json({
        ok: false,
        error: (d.message || 'Rch failed') + ' - Omegatech VIP pool exhausted (resets daily). Use /channel/react (ZUKO bridge) instead - it works.',
        suggestion: '/channel/react?url=<post_url>&emoji=<emoji>'
      })
      ok(res, {
        platform: 'whatsapp_channel', reacted: true, queued: true,
        channel_url: u, emojis: String(emoji).split(',').map(x => x.trim()),
        task_id: d.task_id || null, processed_in: d.time || null,
        daily_usage: d.usage_today != null ? d.usage_today + '/' + d.limit : null,
        via: 'Omegatech Rch',
      })
    } catch (e) { res.status(502).json({ ok: false, error: 'Rch unreachable: ' + e.message }) }
  })
}
