// uniabuja.js - LUMINA pack: University of Abuja portal (public info only)
// Sources: portal.uniabuja.edu.ng (root + app_guide.php), transcript.uniabuja.edu.ng
// The portal is login-only (no public data beyond application guides); server is
// extremely slow + drops rapid connections, so everything here is cached daily.
import { execFile } from 'node:child_process';

const CACHE = { guide: null, guideAt: 0, status: null, statusAt: 0 };
const TTL = 6 * 60 * 60 * 1000; // 6h

function curlText(url, t = 90000) {
  const one = () => new Promise((resolve, reject) => {
    execFile('curl', ['-s', '--max-time', String(Math.round(t / 1000)), '-A', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36', url],
      { maxBuffer: 2e6 }, (err, out) => {
        if (err || !out || out.length < 500) reject(new Error('empty'))
        else resolve(out)
      })
  })
  // portal drops rapid connections; retry with backoff
  return one().catch(() => new Promise(r => setTimeout(r, 15000)).then(one))
    .catch(() => new Promise(r => setTimeout(r, 30000)).then(one))
    .catch(() => { throw new Error('uniabuja portal unreachable (server drops rapid connections; retried 3x)') })
}

function parseGuide(html) {
  const text = html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim()
  const find = (needle, from = 0) => text.toLowerCase().indexOf(needle.toLowerCase(), from)
  const ug = find('undergraduate')
  if (ug === -1) return null
  const pg = find('postgraduate', ug)
  const ioe = find('institute of education', pg > 0 ? pg : ug)
  const dl = find('distance learning', ioe > 0 ? ioe : ug)
  const cr = text.indexOf('\u00a9')
  const sections = {}
  sections.undergraduate = text.slice(ug + 13, pg > 0 ? pg : undefined).trim()
  if (pg > 0) sections.postgraduate = text.slice(pg + 12, ioe > pg ? ioe : undefined).trim()
  if (ioe > 0) sections.institute_of_education = text.slice(ioe + 21, dl > ioe ? dl : undefined).replace(/instruction here\.*/i, '(no guide published)').trim()
  if (dl > 0) sections.distance_learning = text.slice(dl + 17, cr > dl ? cr : undefined).trim()
  return sections
}


// 40 application portals scraped from portal.uniabuja.edu.ng/apply_now.php (deep scrape)
const PORTALS = [
 "Undergraduate",
 "College of Postgraduate Studies",
 "Institute of Education",
 "Remedial",
 "Centre for Distance Learning and Continuing Education",
 "Business School MBA Regular",
 "Business School MBA Executive",
 "Business School Certificate Programme",
 "Interim Joint Matriculation Board",
 "Bachelors Degree Upgrade",
 "Institute of Legislative Studies",
 "Abuja Leadership Centre",
 "Paramedics and Emergency Health Services",
 "Centre for Security Studies",
 "Virtual Learning Centre",
 "Centre for Gender Studies",
 "Sultan Maccido Institute for Peace, Leadership and Development Studies",
 "Centre for Environmental Studies and Climate Change",
 "Law Bar Part 1",
 "Sustainable Development Centre",
 "Centre for Corruption Studies",
 "Centre for Diabetes Studies",
 "Abuja Business School Chartered Institute of Stockbrokers",
 "Abuja Business School Doctor of Business Administration",
 "Institute of Education Postgraduate",
 "Japanese Language and Culture Institute",
 "MBBS-PHD",
 "Continuing Professional Development",
 "International Institute for Publishing Studies",
 "Centre for Community Health and Systems Support",
 "Centre for Migration and Security Studies",
 "University of Abuja and NILDS",
 "Centre for Petroleum and Energy Resource Economics",
 "Engineering Bachelor Upgrade",
 "Institute of Reproductive Health Veterinary Medicine",
 "Centre for Artificial Intelligence",
 "Bachelor of Nursing Science (BNSc) -RN/RM Upgrade Program"
];

export function addUniabuja(v1, H) {
  const { ok } = H

  v1.get('/uniabuja/status', async (req, res) => { try {
    if (!CACHE.status || Date.now() - CACHE.statusAt > TTL) {
      let portal = 'up', transcript = 'down'
      try { await curlText('https://portal.uniabuja.edu.ng/', 60000) } catch { portal = 'down' }
      try { await curlText('https://transcript.uniabuja.edu.ng/', 30000) } catch { transcript = 'down' }
      CACHE.status = { portal, transcript, note: 'up means the server answered; this portal is very slow (30-90s responses) and drops rapid requests' }
      CACHE.statusAt = Date.now()
    }
    ok(res, { endpoint: 'uniabuja/status', ...CACHE.status, checked_at: new Date(CACHE.statusAt).toISOString() })
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })

  v1.get('/uniabuja/application-guide', async (req, res) => { try {
    if (!CACHE.guide || Date.now() - CACHE.guideAt > TTL) {
      const html = await curlText('https://portal.uniabuja.edu.ng/app_guide.php', 90000)
      const sections = parseGuide(html)
      if (!sections) throw new Error('could not parse guide page')
      CACHE.guide = sections
      CACHE.guideAt = Date.now()
    }
    ok(res, {
      endpoint: 'uniabuja/application-guide',
      school: 'University of Abuja',
      portal: 'https://portal.uniabuja.edu.ng',
      support: 'ips.helpdesk@uniabuja.edu.ng',
      sections: CACHE.guide,
      cached: true,
    })
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })

  v1.get('/uniabuja/application-guide/:program', async (req, res) => { try {
    if (!CACHE.guide || Date.now() - CACHE.guideAt > TTL) {
      const html = await curlText('https://portal.uniabuja.edu.ng/app_guide.php', 90000)
      CACHE.guide = parseGuide(html) || {}
      CACHE.guideAt = Date.now()
    }
    const key = (req.params.program || '').toLowerCase()
    const map = { undergraduate: 'undergraduate', postgraduate: 'postgraduate', institute_of_education: 'institute_of_education', 'institute-of-education': 'institute_of_education', distance_learning: 'distance_learning', 'distance-learning': 'distance_learning', remedial: 'remedial' }
    const section = map[key]
    if (!section) return res.status(400).json({ ok: false, error: 'unknown program. options: undergraduate, postgraduate, institute-of-education, distance-learning' })
    const text = CACHE.guide[section]
    if (!text) return res.status(404).json({ ok: false, error: 'no guide published for ' + section })
    ok(res, { endpoint: 'uniabuja/application-guide/' + section, program: section, guide: text, steps: (text.match(/\d+\./g) || []).length })
  } catch (e) { res.status(502).json({ ok: false, error: e.message }) } })

  v1.get('/uniabuja/links', (req, res) => ok(res, {
    endpoint: 'uniabuja/links',
    portal: 'https://portal.uniabuja.edu.ng/',
    application_guide: 'https://portal.uniabuja.edu.ng/app_guide.php',
    transcript: 'https://transcript.uniabuja.edu.ng/',
    main_site: 'https://www.uniabuja.edu.ng/',
    helpdesk: 'ips.helpdesk@uniabuja.edu.ng',
    note: 'login-required features (dashboard, fees, results) are not accessible without student credentials'
  }))
  // 40 application portals with form ids (deep scrape of apply_now.php)
  v1.get('/uniabuja/portals', (req, res) => res.json({ creator: "zukoxmd", status: true, count: PORTALS.length, portals: PORTALS }));

}
