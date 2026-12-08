// JobFiller admin (jobfiller.app/admin.html, not linked anywhere). Sign in with Google through the chosen environment's
// Supabase; every number comes from the JobFiller API's /v1/admin endpoints, which only answer for ADMIN_EMAILS.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ENVS } from '../admin-config.js';
// The question lab runs the extension's own rules and answer engine, so what it shows is what JobFiller does.
import '../../../extension/application-policy.js';
import '../../../extension/question-engine.js';
import '../../../extension/default-profile.js';

const Q = () => globalThis.ApplyKitQuestions;
const MOCK = () => globalThis.ApplyKitDefaultProfile?.profiles?.find(p => p.id === 'mock-alex-morgan') || {};
const BLUE = '#3366F0', ORANGE = '#E0892B';
const PRIVATE = new Set(['SEX', 'GENDER', 'GENDER_IDENTITY', 'SEXUAL_ORIENTATION', 'LGBTQ_IDENTIFICATION', 'VETERAN_STATUS', 'PROTECTED_VETERAN_STATUS', 'MILITARY_SERVICE', 'DISABILITY_STATUS', 'RACE_ETHNICITY', 'HISPANIC_LATINO', 'VISIBLE_MINORITY', 'INDIGENOUS_IDENTIFICATION', 'PRONOUNS', 'AGE_RANGE']);

// ── Session (per environment, in this browser only) ──────────────────────────────────────────────────────────────────
const KEY = env => `jf-admin-session-${env}`;
const load = env => { try { return JSON.parse(localStorage.getItem(KEY(env)) || 'null'); } catch { return null; } };
const save = (env, s) => { try { s ? localStorage.setItem(KEY(env), JSON.stringify(s)) : localStorage.removeItem(KEY(env)); } catch { /* private mode */ } };

function signIn(env) {
  const e = ENVS[env], back = `${location.origin}${location.pathname}?env=${env}`;
  location.href = `${e.supabaseUrl}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(back)}`;
}
// Supabase returns the session in the address fragment after Google sign-in.
function takeFragment(env) {
  const h = new URLSearchParams(location.hash.slice(1));
  if (!h.get('access_token')) return null;
  const s = { access: h.get('access_token'), refresh: h.get('refresh_token'), expires: Date.now() + Number(h.get('expires_in') || 3600) * 1000 };
  save(env, s); history.replaceState(null, '', `${location.pathname}?env=${env}`);
  return s;
}
async function fresh(env) {
  const s = load(env); if (!s) return null;
  if (s.expires - Date.now() > 60e3) return s;
  const e = ENVS[env];
  const r = await fetch(`${e.supabaseUrl}/auth/v1/token?grant_type=refresh_token`, { method: 'POST', headers: { apikey: e.anonKey, 'content-type': 'application/json' }, body: JSON.stringify({ refresh_token: s.refresh }) });
  if (!r.ok) { save(env, null); return null; }
  const j = await r.json(), n = { access: j.access_token, refresh: j.refresh_token, expires: Date.now() + j.expires_in * 1000, email: j.user?.email };
  save(env, n); return n;
}
async function api(env, path, { method = 'GET', body } = {}) {
  const s = await fresh(env); if (!s) { const e = new Error('Sign in first.'); e.status = 401; throw e; }
  const r = await fetch(ENVS[env].apiUrl + path, { method, headers: { authorization: `Bearer ${s.access}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.detail || j.error || `Request failed (${r.status})`); e.status = r.status; throw e; }
  return j;
}

// ── Formatting ───────────────────────────────────────────────────────────────────────────────────────────────────────
const num = n => (n ?? 0).toLocaleString('en-US');
const usd = (n, d = 2) => `$${(n ?? 0).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}`;
const tiny = n => (n ?? 0) < 0.01 && n > 0 ? `$${n.toFixed(4)}` : usd(n);
const pct = n => `${((n ?? 0) * 100).toFixed(1)}%`;
const short = d => d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—';
const ago = d => { if (!d) return 'never'; const s = (Date.now() - new Date(d)) / 1000; return s < 3600 ? `${Math.max(1, Math.round(s / 60))}m ago` : s < 86400 ? `${Math.round(s / 3600)}h ago` : `${Math.round(s / 86400)}d ago`; };
const intentName = i => i ? i.toLowerCase().replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()) : '—';

// ── Pieces ───────────────────────────────────────────────────────────────────────────────────────────────────────────
function Stat({ label, value, sub }) {
  return <div className="jfa-stat"><div className="jfa-stat-label">{label}</div><div className="jfa-stat-value">{value}</div>{sub && <div className="jfa-stat-sub">{sub}</div>}</div>;
}
// Columns per day, one series or a stack of two; hover shows the day's values. One baseline, rounded data-ends.
function Bars({ data, series, format = num, height = 168, title, note }) {
  const [hover, setHover] = useState(null), box = useRef(null), [W, setW] = useState(720);
  // Drawn at the plot's real width, so text stays 11px however wide the panel is.
  useLayoutEffect(() => { const el = box.current; if (!el) return; const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width)))); ro.observe(el); return () => ro.disconnect(); }, []);
  const H = height, pad = { l: 44, r: 8, t: 10, b: 22 };
  const total = d => series.reduce((s, x) => s + (d[x.key] || 0), 0);
  const max = Math.max(1e-9, ...data.map(total));
  const nice = (() => { const p = 10 ** Math.floor(Math.log10(max)), m = max / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; })();
  const step = (W - pad.l - pad.r) / data.length, bw = Math.max(2, Math.min(24, step - 2)), y = v => pad.t + (H - pad.t - pad.b) * (1 - v / nice);
  const ticks = [0, nice / 2, nice];
  return <figure className="jfa-chart">
    <figcaption><b>{title}</b>{note && <span>{note}</span>}
      {series.length > 1 && <span className="jfa-legend">{series.map(s => <i key={s.key}><em style={{ background: s.color }} />{s.label}</i>)}</span>}</figcaption>
    {!data.some(d => total(d) > 0) && <p className="jfa-empty">Nothing in this period yet.</p>}
    <div className="jfa-plot" ref={box} hidden={!data.some(d => total(d) > 0)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} onMouseLeave={() => setHover(null)}>
        {ticks.map(t => <g key={t}><line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className="jfa-grid" /><text x={pad.l - 8} y={y(t) + 4} textAnchor="end" className="jfa-axis">{format(t)}</text></g>)}
        {data.map((d, i) => {
          const x = pad.l + i * step + (step - bw) / 2; let base = H - pad.b;
          return <g key={d.day} onMouseEnter={() => setHover(i)}>
            <rect x={pad.l + i * step} y={pad.t} width={step} height={H - pad.t - pad.b} fill="transparent" />
            {series.map((s, k) => {
              const v = d[s.key] || 0; if (!v) return null;
              const h = Math.max(1, (H - pad.t - pad.b) * v / nice), top = base - h, last = k === series.length - 1 || series.slice(k + 1).every(n => !d[n.key]);
              const r = last ? Math.min(4, bw / 2, h) : 0; base = top - (last ? 0 : 2);
              return <path key={s.key} fill={s.color} opacity={hover === null || hover === i ? 1 : 0.45}
                d={`M${x},${top + h} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${top + h} Z`} />;
            })}
            {(i === 0 || i === data.length - 1 || (i % Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(W / 90)))) === 0 && data.length - 1 - i >= Math.ceil(60 / step))) && <text x={x + bw / 2} y={H - 6} textAnchor="middle" className="jfa-axis">{short(d.day + 'T12:00')}</text>}
          </g>;
        })}
      </svg>
      {hover !== null && <div className="jfa-tip" style={{ left: `${((pad.l + (hover + 0.5) * step) / W) * 100}%` }}>
        <b>{short(data[hover].day + 'T12:00')}</b>
        {series.map(s => <div key={s.key}><em style={{ background: s.color }} />{s.label}<span>{format(data[hover][s.key] || 0)}</span></div>)}
      </div>}
    </div>
  </figure>;
}
function Panel({ title, children, right }) { return <section className="jfa-panel"><header><h2>{title}</h2>{right}</header>{children}</section>; }
function Note({ children, tone }) { return <p className={`jfa-note ${tone || ''}`}>{children}</p>; }

// ── Sections ─────────────────────────────────────────────────────────────────────────────────────────────────────────
function Overview({ d }) {
  const u = d.users, r = d.revenue, a = d.ai;
  return <>
    <div className="jfa-stats">
      <Stat label="Registered users" value={num(u.total)} sub={`+${num(u.new7)} this week · +${num(u.new30)} in 30 days`} />
      <Stat label="Active users" value={num(u.active7)} sub={`7 days · ${num(u.active1)} today · ${num(u.active30)} in 30 days`} />
      <Stat label="Premium subscribers" value={num(r.premium)} sub={`${pct(r.conversion)} of users · ${num(u.plans.free || 0)} free`} />
      <Stat label="MRR" value={usd(r.mrr)} sub={`${num(r.premium)} × ${usd(r.price)} / month`} />
      <Stat label="AI cost this month" value={tiny(a.mtdCost)} sub={`${tiny(a.costPerActive)} per active user`} />
      <Stat label="Gross margin (month)" value={r.mrr ? pct(1 - a.mtdCost / r.mrr) : '—'} sub="MRR minus AI cost, before Stripe fees" />
    </div>
    <div className="jfa-grid2">
      <Panel title="Sign-ups"><Bars title="New users per day" data={d.series} series={[{ key: 'signups', label: 'Sign-ups', color: BLUE }]} /></Panel>
      <Panel title="People using AI"><Bars title="Users with at least one AI request, per day" data={d.series} series={[{ key: 'aiUsers', label: 'Users', color: BLUE }]} /></Panel>
    </div>
  </>;
}
function Usage({ d }) {
  const a = d.ai, s = d.series, tok = s.reduce((t, x) => t + x.input + x.output, 0), embed = s.reduce((t, x) => t + x.embedCost, 0), classified = s.reduce((t, x) => t + x.classified, 0), over = s.reduce((t, x) => t + x.overrides, 0);
  return <>
    <div className="jfa-stats">
      <Stat label={`AI requests · ${d.days} days`} value={num(a.requests)} sub={`${num(tok)} tokens`} />
      <Stat label={`AI cost · ${d.days} days`} value={tiny(a.cost)} sub={`gpt-6-luna at ${usd(d.prices.input)} / ${usd(d.prices.cached)} / ${usd(d.prices.output)} per 1M in / cached / out`} />
      <Stat label="Prompt cache hit rate" value={pct(a.cacheRate)} sub="share of input tokens served from the provider's prompt cache" />
      <Stat label={`Questions classified · ${d.days} days`} value={num(classified)} sub={`${num(over)} changed by embeddings · ${tiny(embed)} Vertex`} />
    </div>
    <Panel title="AI requests"><Bars title="Requests per day" data={s} series={[{ key: 'answers', label: 'Answers', color: BLUE }, { key: 'cv', label: 'Résumé reads', color: ORANGE }]} /></Panel>
    <div className="jfa-grid2">
      <Panel title="AI spend"><Bars title="AI cost per day" data={s} format={v => tiny(v)} series={[{ key: 'cost', label: 'Cost', color: BLUE }]} /></Panel>
      <Panel title="Question classifier"><Bars title="Questions classified per day" data={s} series={[{ key: 'classified', label: 'Classified', color: BLUE }]} /></Panel>
    </div>
    <div className="jfa-grid2">
      <Panel title="Heaviest AI users · this period">
        {a.top.length ? <table className="jfa-table"><thead><tr><th>User</th><th>Plan</th><th className="n">Requests</th><th className="n">Cost</th></tr></thead>
          <tbody>{a.top.map(t => <tr key={t.email}><td>{t.email}</td><td><Plan p={t.plan} /></td><td className="n">{num(t.requests)}</td><td className="n">{tiny(t.cost)}</td></tr>)}</tbody></table> : <Note>No AI requests yet.</Note>}
      </Panel>
      <Panel title="Close to their monthly limit">
        {a.nearLimit.length ? <table className="jfa-table"><thead><tr><th>User</th><th>Plan</th><th className="n">Used</th></tr></thead>
          <tbody>{a.nearLimit.map(t => <tr key={t.email}><td>{t.email}</td><td><Plan p={t.plan} /></td><td className="n">{num(t.used)} / {num(t.limit)}</td></tr>)}</tbody></table>
          : <Note>Nobody is above 80% of their allowance. Free users at the limit are the best upgrade prospects.</Note>}
      </Panel>
    </div>
    <Panel title="Daily detail">
      <div className="jfa-scroll"><table className="jfa-table"><thead><tr><th>Day</th><th className="n">Answers</th><th className="n">Résumé reads</th><th className="n">Input tok</th><th className="n">Cached</th><th className="n">Output tok</th><th className="n">Cost</th><th className="n">Classified</th><th className="n">Sign-ups</th></tr></thead>
        <tbody>{[...s].reverse().map(x => <tr key={x.day}><td>{short(x.day + 'T12:00')}</td><td className="n">{num(x.answers)}</td><td className="n">{num(x.cv)}</td><td className="n">{num(x.input)}</td><td className="n">{num(x.cached)}</td><td className="n">{num(x.output)}</td><td className="n">{tiny(x.cost)}</td><td className="n">{num(x.classified)}</td><td className="n">{num(x.signups)}</td></tr>)}</tbody></table></div>
    </Panel>
  </>;
}
const Plan = ({ p }) => <span className={`jfa-plan jfa-plan-${p}`}>{p === 'pro' ? 'Premium' : p === 'pass' ? 'Sprint Pass' : 'Free'}</span>;

function Users({ env }) {
  const [list, setList] = useState(null), [q, setQ] = useState(''), [plan, setPlan] = useState('all'), [open, setOpen] = useState(null), [detail, setDetail] = useState(null), [err, setErr] = useState('');
  useEffect(() => { api(env, '/v1/admin/users').then(r => setList(r.users), e => setErr(e.message)); }, [env]);
  useEffect(() => { setDetail(null); if (open) api(env, `/v1/admin/users/${open.id}`).then(setDetail, e => setErr(e.message)); }, [env, open]);
  if (err) return <Note tone="bad">{err}</Note>;
  if (!list) return <Note>Loading users…</Note>;
  const shown = list.filter(u => (plan === 'all' || u.plan === plan) && (!q || `${u.email} ${u.name}`.toLowerCase().includes(q.toLowerCase())));
  return <div className="jfa-users">
    <Panel title={`Users · ${num(shown.length)}`} right={<div className="jfa-filters">
      <input className="jfa-input" placeholder="Search email or name" value={q} onChange={e => setQ(e.target.value)} />
      <select className="jfa-input" value={plan} onChange={e => setPlan(e.target.value)}><option value="all">All plans</option><option value="free">Free</option><option value="pro">Premium</option><option value="pass">Sprint Pass</option></select>
    </div>}>
      <div className="jfa-scroll"><table className="jfa-table jfa-click"><thead><tr><th>User</th><th>Plan</th><th>Joined</th><th>Last sign-in</th><th className="n">AI this period</th><th className="n">Requests · 30d</th><th className="n">Cost · 30d</th><th>Last AI</th></tr></thead>
        <tbody>{shown.map(u => <tr key={u.id} className={open?.id === u.id ? 'on' : ''} onClick={() => setOpen(open?.id === u.id ? null : u)}>
          <td><b>{u.email}</b>{u.admin && <span className="jfa-plan jfa-tag">Admin</span>}{u.name && <small>{u.name}</small>}</td><td><Plan p={u.plan} />{u.renews && <small>{u.plan === 'pro' ? 'renews' : 'ends'} {short(u.renews)}</small>}</td>
          <td>{short(u.createdAt)}</td><td>{ago(u.lastSignIn)}</td>
          <td className="n"><Meter used={u.aiUsed} limit={u.limit} /></td><td className="n">{num(u.requests30)}</td><td className="n">{tiny(u.cost30)}</td><td>{ago(u.lastAI)}</td></tr>)}</tbody></table></div>
    </Panel>
    {open && <Panel title={open.email} right={<button className="jfa-link" onClick={() => setOpen(null)}>Close</button>}>
      {!detail ? <Note>Loading…</Note> : <>
        <Bars title="AI requests per day · last 30 days" data={detail.series} series={[{ key: 'answers', label: 'Answers', color: BLUE }, { key: 'cv', label: 'Résumé reads', color: ORANGE }]} />
        <h3 className="jfa-h3">Latest requests</h3>
        {detail.recent.length ? <table className="jfa-table"><thead><tr><th>When</th><th>Task</th><th className="n">Input</th><th className="n">Cached</th><th className="n">Output</th></tr></thead>
          <tbody>{detail.recent.map((r, i) => <tr key={i}><td>{new Date(r.at).toLocaleString()}</td><td>{r.task === 'cv' ? 'Résumé read' : 'Answers'}</td><td className="n">{num(r.input_tokens)}</td><td className="n">{num(r.cached_tokens)}</td><td className="n">{num(r.output_tokens)}</td></tr>)}</tbody></table>
          : <Note>No AI requests in the last 30 days.</Note>}
      </>}
    </Panel>}
  </div>;
}
function Meter({ used, limit }) {
  const p = Math.min(1, used / Math.max(1, limit));
  return <span className="jfa-meter" title={`${used} of ${limit}`}><span><i style={{ width: `${p * 100}%`, background: p >= 0.8 ? ORANGE : BLUE }} /></span>{num(used)} / {num(limit)}</span>;
}

const SAMPLES = `Do you have any contractual or policy restrictions (e.g.: non-competition) with your current or any previous employer that could limit your availability to work for us?
Will your employment with us require an immigration petition now or later?
Are you legally authorized to work in the United States? | Yes; No
What base pay are you targeting for this role?
Have you ever worked for Nasdaq or any of its subsidiaries? | Former Employee; Former Intern; N/A
Can you be in the Mississauga office Tuesday through Thursday? | Yes; No
Why do you want to work here?
Tell us about the product you are most proud of.
What is your gender? | Male; Female; I don't wish to answer`;

function Lab({ env }) {
  const [text, setText] = useState(SAMPLES), [country, setCountry] = useState('United States'), [company, setCompany] = useState('Nasdaq'), [rows, setRows] = useState(null), [thr, setThr] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  async function run() {
    setBusy(true); setErr('');
    const items = text.split('\n').map(l => l.trim()).filter(Boolean).slice(0, 40).map((line, i) => {
      const [question, opts = ''] = line.split(' | ');
      return { id: String(i), question: question.trim(), options: opts.split(';').map(o => o.trim()).filter(Boolean) };
    });
    try {
      const r = await api(env, '/v1/admin/classify', { method: 'POST', body: { questions: items.map(i => ({ id: i.id, question: i.question, rules: Q().rulesIntent(i.question) })) } });
      setThr(r.thresholds);
      const by = new Map(r.results.map(x => [x.id, x]));
      setRows(items.map(i => {
        const rules = Q().rulesIntent(i.question), e = by.get(i.id) || { top: [] };
        Q().hint(i.question, e.intent || null);
        const res = Q().resolve(i.question, i.options, MOCK(), { company, country, jobTitle: 'Software Developer', inputType: i.options.length ? 'select' : 'text' });
        Q().hint(i.question, null);
        const final = e.intent || rules;
        const route = !res.manualReview && res.resolvedAnswer != null ? { kind: 'auto', text: res.matchingAvailableOption || res.resolvedAnswer, why: res.reason || res.source }
          : PRIVATE.has(final) || final === 'LEGAL_CONSENT' ? { kind: 'you', text: 'Left for you', why: 'Never sent to AI (demographic or consent)' }
          : final === 'CONDITIONAL_DETAILS' || final === 'REFERRER_NAME' ? { kind: 'you', text: 'Left for you', why: res.reason }
          : { kind: 'ai', text: 'AI writes it', why: final === 'UNKNOWN' || ['MOTIVATION', 'COMPANY_INTEREST'].includes(final) ? 'Open-ended question' : res.reason || 'No saved answer' };
        return { ...i, rules, e, final, source: e.intent ? 'embeddings' : 'rules', route };
      }));
    } catch (x) { setErr(x.message); }
    setBusy(false);
  }
  return <>
    <Panel title="Question lab" right={<span className="jfa-muted">Rules → embeddings → answer, exactly as the extension does it, for the mock candidate Alex Morgan</span>}>
      <textarea className="jfa-input jfa-area" value={text} onChange={e => setText(e.target.value)} spellCheck={false} />
      <div className="jfa-filters jfa-row">
        <span className="jfa-muted">One question per line; add choices after “ | ”, separated by “;”.</span>
        <label>Job country <select className="jfa-input" value={country} onChange={e => setCountry(e.target.value)}><option>United States</option><option>Canada</option><option>United Kingdom</option></select></label>
        <label>Company <input className="jfa-input" value={company} onChange={e => setCompany(e.target.value)} /></label>
        <button className="btn btn-primary jfa-btn" onClick={run} disabled={busy}>{busy ? 'Classifying…' : 'Classify'}</button>
      </div>
      {err && <Note tone="bad">{err}</Note>}
    </Panel>
    {rows && <Panel title="Results" right={thr && <span className="jfa-muted">Embeddings decide when rules found nothing and score ≥ {thr.accept} (lead ≥ {thr.margin}){thr.acceptLeading != null && <> or ≥ {thr.acceptLeading} (lead ≥ {thr.marginLeading})</>}, or overrule the rules at ≥ {thr.override} (lead ≥ {thr.lead}).</span>}>
      <div className="jfa-lab">{rows.map(r => <article key={r.id} className="jfa-q">
        <p className="jfa-q-text">{r.question}{r.options.length > 0 && <small>{r.options.join(' · ')}</small>}</p>
        <div className="jfa-q-grid">
          <div><div className="jfa-k">Category</div><div className="jfa-v">{intentName(r.final)} <span className={`jfa-src jfa-src-${r.source}`}>{r.source}</span></div>
            {r.source === 'embeddings' && r.rules !== r.final && <div className="jfa-muted">rules said {intentName(r.rules)}</div>}
            {r.source === 'rules' && <div className="jfa-muted">{r.e.match && r.e.match !== r.rules ? `embeddings leaned ${intentName(r.e.match)} (not confident enough)` : 'embeddings agree'}</div>}</div>
          <div><div className="jfa-k">JobFiller does</div><div className={`jfa-v jfa-route-${r.route.kind}`}>{r.route.text}</div><div className="jfa-muted">{r.route.why}</div></div>
          <div><div className="jfa-k">Embedding matches</div>
            {r.e.top.map(t => <div key={t.intent} className="jfa-score"><span>{intentName(t.intent)}</span><span className="jfa-bar"><i style={{ width: `${Math.max(0, (t.score - 0.4) / 0.6) * 100}%`, background: t.intent === r.final ? BLUE : '#C9D2E3' }} /></span><b>{t.score.toFixed(3)}</b></div>)}</div>
        </div>
      </article>)}</div>
    </Panel>}
  </>;
}

function System({ env }) {
  const [h, setH] = useState(null), [err, setErr] = useState('');
  useEffect(() => { api(env, '/v1/admin/health').then(setH, e => setErr(e.message)); }, [env]);
  if (err) return <Note tone="bad">{err}</Note>;
  if (!h) return <Note>Checking services…</Note>;
  return <div className="jfa-grid2">
    <Panel title="Services">
      <ul className="jfa-checks">{h.checks.map(c => <li key={c.name} className={c.ok ? 'ok' : 'bad'}><span className="jfa-dot" aria-hidden="true">{c.ok ? '✓' : '!'}</span><b>{c.name}</b><span>{c.ok ? 'Working' : 'Failing'} · {c.ms} ms</span>{c.error && <small>{c.error}</small>}</li>)}
        <li className={h.webhookSecret ? 'ok' : 'bad'}><span className="jfa-dot" aria-hidden="true">{h.webhookSecret ? '✓' : '!'}</span><b>Stripe webhook secret</b><span>{h.webhookSecret ? 'Set' : 'Missing'}</span></li>
        <li className={h.stripePrice ? 'ok' : 'bad'}><span className="jfa-dot" aria-hidden="true">{h.stripePrice ? '✓' : '!'}</span><b>Premium price</b><span>{h.stripePrice || 'Not set: checkout is off'}</span></li>
      </ul>
    </Panel>
    <Panel title="Configuration">
      <dl className="jfa-dl">
        <dt>Server</dt><dd>{h.service} · {h.revision}</dd>
        <dt>Supabase</dt><dd>{h.supabase}</dd>
        <dt>Answer model</dt><dd>{h.model} · {usd(h.prices.input)} in / {usd(h.prices.cached)} cached / {usd(h.prices.output)} out per 1M tokens</dd>
        <dt>Embeddings</dt><dd>{h.embeddingModel} · {usd(h.prices.embed_chars, 3)} per 1M characters</dd>
        <dt>AI allowance</dt><dd>Free {num(h.limits.free)} · Premium {num(h.limits.premium)} responses / month</dd>
      </dl>
    </Panel>
  </div>;
}

function Admins({ env, role }) {
  const [d, setD] = useState(null), [email, setEmail] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [ask, setAsk] = useState(null);
  useEffect(() => { api(env, '/v1/admin/admins').then(setD, e => setErr(e.message)); }, [env]);
  const change = async (method, path, body) => { setBusy(true); setErr(''); try { setD(await api(env, path, { method, body })); setEmail(''); } catch (e) { setErr(e.message); } setBusy(false); };
  const owner = role === 'owner';
  return <div className="jfa-grid2">
    <Panel title="Admins" right={<span className="jfa-muted">Admins see this dashboard and use JobFiller AI with no monthly limit.</span>}>
      {!d ? <Note>Loading…</Note> : <table className="jfa-table"><thead><tr><th>Email</th><th>Role</th><th>Added</th><th /></tr></thead><tbody>
        {d.owners.map(o => <tr key={o}><td><b>{o}</b></td><td><span className="jfa-plan jfa-plan-pro">Owner</span></td><td className="jfa-muted">server setting</td><td /></tr>)}
        {d.admins.map(a => <tr key={a.email}><td><b>{a.email}</b></td><td><span className="jfa-plan">Admin</span></td><td>{short(a.added_at)}<small>by {a.added_by}</small></td>
          <td className="n">{owner && (ask === a.email
            ? <><button className="jfa-link" onClick={() => setAsk(null)}>Keep</button><button className="jfa-link jfa-danger" disabled={busy} onClick={() => { setAsk(null); change('DELETE', `/v1/admin/admins/${encodeURIComponent(a.email)}`); }}>Confirm remove</button></>
            : <button className="jfa-link jfa-danger" onClick={() => setAsk(a.email)}>Remove</button>)}</td></tr>)}
      </tbody></table>}
      {err && <Note tone="bad">{err}</Note>}
    </Panel>
    <Panel title="Add an admin">
      {owner ? <form className="jfa-filters" onSubmit={e => { e.preventDefault(); change('POST', '/v1/admin/admins', { email }); }}>
        <input className="jfa-input jfa-grow" type="email" required placeholder="name@example.com" value={email} onChange={e => setEmail(e.target.value)} />
        <button className="btn btn-primary jfa-btn" disabled={busy || !email}>Add admin</button>
        <p className="jfa-muted jfa-full">They sign in here with that Google account. Their AI requests are still counted on the dashboard, so you can see what they cost.</p>
      </form> : <Note>Only an owner can add or remove admins.</Note>}
    </Panel>
  </div>;
}

// ── Shell ────────────────────────────────────────────────────────────────────────────────────────────────────────────
const TABS = [['overview', 'Overview'], ['usage', 'AI usage'], ['users', 'Users'], ['lab', 'Question lab'], ['admins', 'Admins'], ['system', 'System']];
export function Admin() {
  const params = new URLSearchParams(location.search);
  const [env, setEnv] = useState(ENVS[params.get('env')] ? params.get('env') : 'prod');
  const [tab, setTab] = useState(() => (location.hash.slice(1).match(/^(overview|usage|users|lab|admins|system)$/) || [])[0] || 'overview');
  const [session, setSession] = useState(() => takeFragment(env) || load(env));
  const [days, setDays] = useState(30), [data, setData] = useState(null), [err, setErr] = useState(null), [me, setMe] = useState(null);
  useEffect(() => { setMe(null); if (session) api(env, '/v1/admin/me').then(setMe, () => {}); }, [env, session]);
  const switchEnv = e => { setEnv(e); setSession(load(e)); setData(null); setErr(null); history.replaceState(null, '', `${location.pathname}?env=${e}#${tab}`); };
  const pick = t => { setTab(t); history.replaceState(null, '', `${location.pathname}?env=${env}#${t}`); };
  const refresh = useCallback(() => { setErr(null); api(env, `/v1/admin/overview?days=${days}`).then(setData, e => setErr(e)); }, [env, days]);
  useEffect(() => { if (session) refresh(); }, [session, refresh]);
  const signOut = () => { save(env, null); setSession(null); setData(null); };
  const head = <header className="jfa-top"><div className="jfa-wrap">
    <a className="brand" href="/"><img src="/icon.svg" alt="" />JobFiller <span className="jfa-badge">Admin</span></a>
    <div className="jfa-env" role="group" aria-label="Environment">{Object.entries(ENVS).map(([k, v]) => <button key={k} className={k === env ? 'on' : ''} onClick={() => switchEnv(k)}>{v.label}</button>)}</div>
    {me && <span className="jfa-muted">{me.email} · {me.role === 'owner' ? 'Owner' : 'Admin'}</span>}
    {session && <button className="jfa-link" onClick={signOut}>Sign out</button>}
  </div></header>;
  if (!session || err?.status === 401) return <div className="jfa">{head}<main className="jfa-wrap jfa-gate"><div className="card jfa-card">
    <h1>JobFiller admin</h1><p>Sign in with the Google account that is on the admin list for <b>{ENVS[env].label}</b>.</p>
    <button className="btn btn-primary" onClick={() => signIn(env)}>Sign in with Google</button></div></main></div>;
  if (err?.status === 403) return <div className="jfa">{head}<main className="jfa-wrap jfa-gate"><div className="card jfa-card">
    <h1>Not an admin</h1><p>{err.message} Ask for your email to be added to ADMIN_EMAILS on the {ENVS[env].label} server.</p>
    <button className="btn btn-ghost" onClick={signOut}>Use another account</button></div></main></div>;
  return <div className="jfa">{head}
    <nav className="jfa-tabs jfa-wrap" role="tablist">{TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => pick(k)}>{l}</button>)}
      {['overview', 'usage'].includes(tab) && <span className="jfa-range">{[7, 30, 90].map(d => <button key={d} className={d === days ? 'on' : ''} onClick={() => setDays(d)}>{d} days</button>)}<button className="jfa-link" onClick={refresh}>Refresh</button></span>}
    </nav>
    <main className="jfa-wrap jfa-main">
      {err && <Note tone="bad">{err.message}</Note>}
      {['overview', 'usage'].includes(tab) && (!data ? !err && <Note>Loading…</Note> : tab === 'overview' ? <Overview d={data} /> : <Usage d={data} />)}
      {tab === 'users' && <Users env={env} />}
      {tab === 'lab' && <Lab env={env} />}
      {tab === 'admins' && <Admins env={env} role={me?.role} />}
      {tab === 'system' && <System env={env} />}
      {data && ['overview', 'usage'].includes(tab) && <p className="jfa-foot">Updated {new Date(data.generatedAt).toLocaleTimeString()} · {ENVS[env].label} · costs are estimates from token counts and list prices</p>}
    </main>
  </div>;
}
