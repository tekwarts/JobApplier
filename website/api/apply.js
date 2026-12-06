// POST /api/apply: an application from /careers, emailed through Resend to the same inbox as the contact form
// (CONTACT_TO, RESEND_API_KEY, optional CONTACT_FROM; see api/contact.js). The résumé travels as an attachment and is
// not stored anywhere else. The applicant's address goes in Reply-To.
import { roleById } from '../src/roles.js';

const EMAIL = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/;
const MAX_FILE = 3 * 1024 * 1024; // keeps the request under Vercel's 4.5 MB body limit once base64-encoded
const TYPES = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };

const recent = new Map();
function limited(ip, now = Date.now()) {
  const hits = (recent.get(ip) || []).filter(t => now - t < 60 * 60 * 1000);
  if (recent.size > 5000) recent.clear();
  recent.set(ip, [...hits, now]);
  return hits.length >= 5;
}
const url = v => { if (!v) return ''; try { const u = new URL(/^https?:\/\//i.test(v) ? v : 'https://' + v); return /^https?:$/.test(u.protocol) ? u.href : null; } catch { return null; } };

export function check(body) {
  const b = body && typeof body === 'object' ? body : {};
  const s = (k, n = 500) => String(b[k] ?? '').trim().slice(0, n);
  if (s('website') || Number(b.elapsed) < 4000) return { spam: true };
  const role = roleById(s('role'));
  if (!role) return { error: 'Please choose a role.' };
  const name = s('name', 100).replace(/[\r\n]+/g, ' '), email = s('email', 200), location = s('location', 120), note = s('note', 4000);
  const link = url(s('link', 300));
  if (!name) return { error: 'Please enter your name.' };
  if (!EMAIL.test(email)) return { error: 'Please enter a valid email address, so we can reply.' };
  if (link === null) return { error: 'Please check the link to your work.' };
  const file = b.resume && typeof b.resume === 'object' ? b.resume : null, ext = String(file?.name || '').toLowerCase().split('.').pop();
  if (!file || !TYPES[ext] || typeof file.data !== 'string') return { error: 'Please attach your résumé as a PDF or Word file.' };
  const bytes = Math.floor(file.data.length * 3 / 4);
  if (bytes > MAX_FILE) return { error: 'Your résumé is over 3 MB. Please attach a smaller file.' };
  if (!/^[A-Za-z0-9+/=]+$/.test(file.data)) return { error: 'Your résumé couldn’t be read. Please attach it again.' };
  const filename = String(file.name).replace(/[^\w.\- ()]+/g, '_').slice(0, 120);
  return { role, name, email, location, note, link, filename, data: file.data };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Use POST.' }); }
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (limited(ip)) return res.status(429).json({ error: 'Too many applications. Please try again in an hour.' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const a = check(body);
  if (a.spam) return res.status(200).json({ ok: true });
  if (a.error) return res.status(400).json({ error: a.error });
  const to = process.env.CONTACT_TO, key = process.env.RESEND_API_KEY;
  if (!to || !key) { console.error('apply: CONTACT_TO or RESEND_API_KEY is not set'); return res.status(503).json({ error: 'Applications can’t be sent right now. Please try again later.' }); }
  const text = [`New application: ${a.role.title}`, '', `Name: ${a.name}`, `Email: ${a.email}`, a.location ? `Location: ${a.location}` : '', a.link ? `Work / LinkedIn: ${a.link}` : '', `Résumé: ${a.filename} (attached)`,
    '', a.note ? `Why JobFiller:\n${a.note}` : '(No note.)', '', '—', 'Sent from jobfiller.app/careers'].filter(x => x !== '').join('\n');
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.CONTACT_FROM || 'JobFiller Careers <onboarding@resend.dev>', to: [to], reply_to: a.email,
        subject: `[JobFiller] Application · ${a.role.title} · ${a.name}`.slice(0, 180), text, attachments: [{ filename: a.filename, content: a.data }] }),
    });
    if (!r.ok) { console.error('apply: Resend', r.status, (await r.text()).slice(0, 300)); return res.status(502).json({ error: 'Your application couldn’t be sent. Please try again in a minute.' }); }
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('apply:', e.message);
    return res.status(502).json({ error: 'Your application couldn’t be sent. Please try again in a minute.' });
  }
}
