// POST /api/contact: the website's contact form (src/pages/Contact.jsx) sends one message by email through Resend.
// Where it goes is server-side only, never in the page or the repo: set in Vercel (Project → Settings → Environment
// Variables):
//   CONTACT_TO       the inbox that receives messages
//   RESEND_API_KEY   from resend.com → API Keys
//   CONTACT_FROM     optional sender, e.g. "JobFiller <hello@jobfiller.app>" once jobfiller.app is verified in Resend;
//                    until then Resend's test sender is used, which only delivers to the Resend account's own email.
// The sender's address goes in Reply-To, so replying answers them directly.

export const TOPICS = ['Question', 'A site JobFiller doesn’t fill well', 'Bug', 'Billing', 'Privacy and my data', 'Careers', 'Partnership', 'Something else'];
const LIMITS = { name: 100, email: 200, message: 5000 };
const EMAIL = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/;

// A few messages per address per hour on each warm instance: enough to stop a script, invisible to people.
const recent = new Map();
function limited(ip, now = Date.now()) {
  const hits = (recent.get(ip) || []).filter(t => now - t < 60 * 60 * 1000);
  if (recent.size > 5000) recent.clear();
  recent.set(ip, [...hits, now]);
  return hits.length >= 5;
}

export function check(body) {
  const b = body && typeof body === 'object' ? body : {};
  const s = k => String(b[k] ?? '').trim();
  const name = s('name'), email = s('email'), message = s('message'), topic = TOPICS.includes(s('topic')) ? s('topic') : 'Something else';
  // Bots fill the hidden "website" field, or send the form faster than a person can type.
  if (s('website') || Number(b.elapsed) < 2500) return { spam: true };
  if (!name || name.length > LIMITS.name) return { error: 'Please enter your name.' };
  if (!EMAIL.test(email) || email.length > LIMITS.email) return { error: 'Please enter a valid email address, so we can reply.' };
  if (message.length < 10) return { error: 'Please write a little more, so we can help.' };
  if (message.length > LIMITS.message) return { error: `Please keep it under ${LIMITS.message} characters.` };
  return { name: name.replace(/[\r\n]+/g, ' '), email, topic, message };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Use POST.' }); }
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (limited(ip)) return res.status(429).json({ error: 'Too many messages. Please try again in an hour.' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const m = check(body);
  if (m.spam) return res.status(200).json({ ok: true }); // say nothing useful to a bot
  if (m.error) return res.status(400).json({ error: m.error });
  const to = process.env.CONTACT_TO, key = process.env.RESEND_API_KEY;
  if (!to || !key) { console.error('contact: CONTACT_TO or RESEND_API_KEY is not set'); return res.status(503).json({ error: 'Messages can’t be sent right now. Please try again later.' }); }
  const text = `${m.message}\n\n—\nFrom: ${m.name} <${m.email}>\nTopic: ${m.topic}\nSent from jobfiller.app/contact`;
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.CONTACT_FROM || 'JobFiller Contact <onboarding@resend.dev>', to: [to], reply_to: m.email, subject: `[JobFiller] ${m.topic}: ${m.name}`.slice(0, 180), text }),
    });
    if (!r.ok) { console.error('contact: Resend', r.status, (await r.text()).slice(0, 300)); return res.status(502).json({ error: 'Your message couldn’t be sent. Please try again in a minute.' }); }
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('contact:', e.message);
    return res.status(502).json({ error: 'Your message couldn’t be sent. Please try again in a minute.' });
  }
}
