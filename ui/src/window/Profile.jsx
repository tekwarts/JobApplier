// Profile: who you are and the facts employers ask about, as cards of fields. Contact details are the same person in every
// résumé, so editing them here updates every résumé that shared the old value. Shared facts are saved once for all résumés.
import { useState } from 'react';
import { Avatar, Button, Card, Chip, ChipGroup, Flag, Grid, Icon, IconButton, List, Row, Select, Switch, SwitchField, TextField, Tile, span } from '../components/index.js';
import { COUNTRIES, CURRENCIES } from '../lib/flags.js';
import { cx } from '../lib/cx.js';
import { prefsOf, profileOf, range, role } from './data.js';
import { Facts } from './Facts.jsx';

const DEMO = { VETERAN_STATUS: 'Veteran status', PROTECTED_VETERAN_STATUS: 'Protected veteran', MILITARY_SERVICE: 'Military service', DISABILITY_STATUS: 'Disability', RACE_ETHNICITY: 'Race / ethnicity', HISPANIC_LATINO: 'Hispanic or Latino', VISIBLE_MINORITY: 'Visible minority', INDIGENOUS_IDENTIFICATION: 'Indigenous identity', PRONOUNS: 'Pronouns', AGE_RANGE: 'Age range' };
const LOCKED = ['Sex', 'Gender', 'Gender identity', 'Sexual orientation', 'LGBTQ+'];
const emailOk = v => v && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(v) ? 'Add the ending, like .com' : '';
const START = [['now', 'Right away', 'zap'], ['2 weeks', '2 weeks', 'calendar'], ['4 weeks', '4 weeks', 'calendar'], ['2 months', '2 months', 'calendar'], ['3 months', '3 months or more', 'calendar']];

function Countries({ S, act }) {
  const countries = prefsOf(S).countries || {}, [open, setOpen] = useState('');
  const editor = (name, c) => {
    const save = (patch, msg) => act.saveShared({ [`countries.${name}`]: { ...c, ...patch } }, msg);
    return <div className="border-b border-[#F1F2F4] bg-[#FAFBFC] px-4 pb-4 pt-3 last:border-b-0"><Grid cols={6}>
      <TextField label="Status" icon="passport" value={c.immigrationStatus || ''} hint="e.g. Citizen, Permanent resident, H-1B" style={span(6)} onCommit={v => save({ immigrationStatus: v }, `Updated ${name}`)} />
      <SwitchField label="Authorized to work" icon="shield" checked={c.workAuthorized === true} style={span(3)} onChange={v => save({ workAuthorized: v }, `${name}: ${v ? 'authorized' : 'not authorized'}`)} />
      <SwitchField label="Needs visa sponsorship" icon="help" checked={c.requiresSponsorship === true} style={span(3)} onChange={v => save({ requiresSponsorship: v, futureSponsorship: v }, `${name}: ${v ? 'needs sponsorship' : 'no sponsorship needed'}`)} /></Grid>
      <div className="mt-3 flex justify-end gap-2"><Button variant="danger" size="sm" icon="trash" onClick={() => { setOpen(''); act.saveShared({ [`countries.${name}`]: undefined }, `Removed ${name}`); }}>Remove</Button><Button variant="tint" size="sm" onClick={() => setOpen('')}>Done</Button></div></div>;
  };
  const free = COUNTRIES.filter(n => !countries[n]);
  return <Card tone="violet" icon="shield" title="Where you can work">
    <List>{Object.entries(countries).map(([name, c]) => { const ok = c.workAuthorized === true && c.requiresSponsorship !== true, isOpen = open === name;
      return <div key={name}><Row lead={<Flag country={name} width={24} />} title={name} desc={c.immigrationStatus || ''} onClick={() => setOpen(isOpen ? '' : name)}>
        <Chip tone={ok ? 'good' : 'warn'}>{ok ? 'Can work' : c.requiresSponsorship ? 'Needs sponsorship' : 'Not authorized'}</Chip><Icon name="chevron" size={14} className={cx('text-ink-4 transition-transform', isOpen && 'rotate-180')} /></Row>
        {isOpen ? editor(name, c) : null}</div>; })}
      {free.length ? <div className="p-3"><Select label="Add a country" icon="plus" value="" options={free.map(n => ({ value: n, label: n, country: n }))}
        onChange={n => { act.saveShared({ [`countries.${n}`]: { workAuthorized: false, requiresSponsorship: false } }, `Added ${n}`); setOpen(n); }} /></div> : null}</List>
    <p className="mb-0 mt-3 text-[13px] text-ink-3">For any other country, work-authorization questions are left for you. One country’s answer is never used for another.</p></Card>;
}

function Looking({ S, act }) {
  const P = prefsOf(S), c = P.compensation || {}, e = P.employment || {}, a = P.availability || {};
  const startNow = a.immediate ? 'now' : START.find(([v]) => v === String(a.noticePeriod || '').toLowerCase())?.[0] || (a.noticePeriod ? 'other' : '');
  const startOpts = START.map(([value, label, icon]) => ({ value, label, icon, tone: 'green' })).concat(startNow === 'other' ? [{ value: 'other', label: a.noticePeriod, icon: 'calendar', tone: 'green' }] : []);
  const style = [['remote', 'Remote'], ['hybrid', 'Hybrid'], ['onsite', 'On-site'], ['willingToRelocate', 'Open to relocating']], types = [['fullTime', 'Full-time'], ['contract', 'Contract'], ['partTime', 'Part-time']];
  return <Card tone="amber" icon="bag" title="What you’re looking for"><Grid cols={6}>
    <ChipGroup label="Work style" icon="home" style={span(4)} options={style.map(([value, label]) => ({ value, label }))} value={style.filter(([k]) => e[k]).map(([k]) => k)}
      onToggle={(k, on) => act.saveShared({ ['employment.' + k]: on }, `${style.find(x => x[0] === k)[1]}: ${on ? 'yes' : 'no'}`)} />
    <Select label="Can start" icon="calendar" style={span(2)} value={startNow} options={startOpts}
      onChange={v => act.saveShared(v === 'now' ? { 'availability.immediate': true } : { 'availability.immediate': false, 'availability.noticePeriod': v }, 'Start saved')} />
    <ChipGroup label="Job type" icon="bag" style={span(6)} options={types.map(([value, label]) => ({ value, label }))} value={types.filter(([k]) => a[k]).map(([k]) => k)}
      onToggle={(k, on) => act.saveShared({ ['availability.' + k]: on }, `${types.find(x => x[0] === k)[1]}: ${on ? 'yes' : 'no'}`)} />
    <TextField label="Expected salary" icon="coin" style={span(2)} value={c.expectedRange || c.annualBaseSalary || ''} hint="e.g. 180,000–210,000" onCommit={v => act.saveShared({ 'compensation.expectedRange': v || undefined }, 'Salary saved')} />
    <TextField label="Minimum (optional)" icon="coin" style={span(2)} value={c.minimumSalary || ''} onCommit={v => act.saveShared({ 'compensation.minimumSalary': v || undefined }, 'Minimum saved')} />
    <Select label="Currency" icon="coin" style={span(2)} value={c.currency || 'CAD'} options={CURRENCIES.map(([value, desc, country]) => ({ value, label: value, desc, country }))} onChange={v => act.saveShared({ 'compensation.currency': v }, 'Currency saved')} />
    <SwitchField label="Negotiable" desc="Left blank, salary questions wait for you in the dock." icon="coin" style={span(6)} checked={c.negotiable !== false} onChange={v => act.saveShared({ 'compensation.negotiable': v }, v ? 'Salary is negotiable' : 'Salary is firm')} />
  </Grid></Card>;
}

function Private({ S, act }) {
  const d = prefsOf(S).demographics || {}, [open, setOpen] = useState(false);
  const custom = Object.entries(d).filter(([k, v]) => DEMO[k] && v && v !== 'non-disclosure');
  return <Card tone="gray" icon="lock" title="Private by default"><List>
    <Row icon="lock" tone="gray" title="Always “Prefer not to say”" desc={`${LOCKED.join(', ')}. Never answered for you, and learned answers can’t change this.`} />
    <Row icon="help" tone="gray" title="Veteran, disability, race and other questions" desc={custom.length ? 'You answer: ' + custom.map(([k, v]) => `${DEMO[k]} (${v})`).join(', ') : 'Prefer not to say, unless you choose an answer'} onClick={() => setOpen(!open)}>
      <Icon name="chevron" size={14} className={cx('text-ink-4 transition-transform', open && 'rotate-180')} /></Row>
    {open ? <div className="bg-[#FAFBFC] p-4"><Grid cols={6}>{Object.entries(DEMO).map(([k, label]) => <TextField key={k} label={label} icon="lock" style={span(3)} value={d[k] && d[k] !== 'non-disclosure' ? d[k] : ''} hint="Prefer not to say"
      onCommit={v => act.saveShared({ ['demographics.' + k]: v || 'non-disclosure' }, `${label}: ${v || 'Prefer not to say'}`)} />)}</Grid></div> : null}</List></Card>;
}

function Story({ S }) {
  const p = profileOf(S); if (!p) return null;
  const P = prefsOf(S), work = (p.workHistory || []).slice(0, 6), edu = (p.education || []).slice(0, 4), edit = `#resume/${encodeURIComponent(p.id)}`;
  const tech = Object.entries(P.technicalExperience || {}).filter(([, v]) => v && v.years !== null && v.years !== undefined && v.years !== '').sort((a, b) => b[1].years - a[1].years);
  const listed = String(p.technicalSkills || '').split(/[,;\n]+/).map(s => s.trim().replace(/^[^:]{2,30}:\s*/, '')).filter(Boolean).filter(s => !tech.some(([t]) => t.toLowerCase() === s.toLowerCase())).slice(0, 18);
  return <Card tone="blue" icon="doc" title={`Story, from ${role(p)}`} action={<a href={edit} className="text-[13px] font-semibold text-accent no-underline">Edit</a>}>
    <div className="grid gap-3"><List>{work.map((e, i) => <Row key={i} icon="bag" tone="blue" href={`${edit}/work-${i}`} title={[e.title, e.company].filter(Boolean).join(' · ')} desc={[range(e), e.location].filter(Boolean).join(' · ')} />)}
      {edu.map((e, i) => <Row key={'e' + i} icon="cap" tone="amber" href={`${edit}/education-${i}`} title={e.school || e.degree} desc={[[e.degree, e.fieldOfStudy].filter(Boolean).join(', '), range(e)].filter(Boolean).join(' · ')} />)}
      {!work.length && !edu.length ? <Row title="No experience yet" desc="Add it in your résumé." href={edit} /> : null}</List>
      {tech.length || listed.length ? <div className="flex flex-wrap gap-1.5">{tech.map(([t, v]) => <Chip key={t} icon="code">{t} · {v.years} yr{Number(v.years) === 1 ? '' : 's'}</Chip>)}{listed.map(t => <Chip key={t}>{t}</Chip>)}</div> : null}</div></Card>;
}

export function Profile(ctx) {
  const { S, act } = ctx, p = profileOf(S);
  if (!p) return <Card tone="blue" icon="user" title="Start with your résumé"><p className="m-0 text-sm text-ink-3">Drop a PDF and ApplyKit learns your story in under a minute.</p><Button className="mt-3" icon="upload" onClick={() => ctx.go('resumes/add')}>Add a résumé</Button></Card>;
  const home = (prefsOf(S).countries || {})[p.country], auth = home ? (home.workAuthorized === true && home.requiresSponsorship !== true ? (home.immigrationStatus || 'Can work') : home.requiresSponsorship ? 'Needs sponsorship' : 'Not authorized') : '';
  const contact = (k, label, icon, extra = {}) => <TextField key={k} label={label} icon={icon} value={p[k] || ''} style={span(3)} onCommit={v => act.saveContact(k, v, label, p[k])} {...extra} />;
  return <div className="grid gap-4">
    <div className="flex items-center gap-[18px] px-0.5 pb-2"><Avatar person={p} size={64} />
      <div className="min-w-0"><h1 className="m-0 text-[26px] font-bold tracking-[-.02em]">{[p.preferredName || p.firstName, p.lastName].filter(Boolean).join(' ') || role(p)}</h1>
        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-3">
          {p.city || p.country ? <span className="inline-flex items-center gap-1.5">{p.country ? <Flag country={p.country} width={18} /> : <Icon name="pin" size={14} />}{[p.city, p.country].filter(Boolean).join(', ')}</span> : null}
          {auth ? <span className="inline-flex items-center gap-1.5"><Icon name="shield" size={14} />{p.country}: {auth}</span> : null}
          {p.jobTitle ? <span className="inline-flex items-center gap-1.5"><Icon name="bag" size={14} />{p.jobTitle}</span> : null}</div></div></div>
    <Card tone="blue" icon="user" title="You"><Grid cols={6}>
      {contact('firstName', 'First name', 'user')}{contact('lastName', 'Last name', 'user')}{contact('preferredName', 'Goes by (optional)', 'user')}
      {contact('email', 'Email', 'mail', { type: 'email', validate: emailOk })}{contact('phone', 'Phone', 'phone', { type: 'tel' })}{contact('linkedin', 'LinkedIn', 'link', { type: 'url', hint: 'linkedin.com/in/…' })}</Grid></Card>
    <Card tone="green" icon="pin" title="Location"><Grid cols={6}>
      <Select label="Country" icon="globe" style={span(3)} value={p.country || ''} options={COUNTRIES.map(n => ({ value: n, label: n, country: n }))} onChange={v => act.saveContact('country', v, 'Country', p.country)} />
      {contact('city', 'City', 'pin')}{contact('state', 'Province / state', 'pin')}{contact('postalCode', 'Postal code', 'pin')}</Grid></Card>
    <Countries {...ctx} /><Looking {...ctx} /><Private {...ctx} /><Story {...ctx} />
    <Card tone="teal" icon="list" title="All facts"><Facts {...ctx} /></Card>
  </div>;
}
