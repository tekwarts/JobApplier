// LLM API: the AI model that reads your CV when you add a profile and answers application questions the profile rules
// can't. Pick ChatGPT, Gemini, Claude or NVIDIA and paste your own API key; CV reading and question answering can use
// different providers (aiSettings.cvProvider and aiSettings.provider). Text goes straight from this browser to that provider (ApplyKitAI, extension/ai-extract.js); no JobFiller
// server is involved. Without a key, CVs are still read on this computer by the built-in parser.
import { useState } from 'react';
import { Button, Card, Chip, Icon, IconButton, Switch, TextField, Tile, toneVars } from '../components/index.js';
import { cx } from '../lib/cx.js';
import { PageTitle } from './bits.jsx';

const AI = () => globalThis.ApplyKitAI;
export const LLMS = [
  { id: 'openai', name: 'ChatGPT', by: 'OpenAI', tone: 'green', letter: 'G', keys: 'https://platform.openai.com/api-keys', models: ['chatgpt-6-luna', 'gpt-4.1-mini'] },
  { id: 'gemini', name: 'Gemini', by: 'Google', tone: 'blue', letter: 'G', keys: 'https://aistudio.google.com/app/apikey', models: ['gemini-2.5-flash', 'gemini-2.5-pro'] },
  { id: 'claude', name: 'Claude', by: 'Anthropic', tone: 'amber', letter: 'C', keys: 'https://console.anthropic.com/settings/keys', models: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'] },
  { id: 'nvidia', name: 'NVIDIA', by: 'NVIDIA API catalog', tone: 'green', letter: 'N', keys: 'https://build.nvidia.com/settings/api-keys', models: ['nvidia/nemotron-3.5-super-vl-120b-a12b'] },
];
// A short, fictional CV used by "Test": a real request with a few tokens, so you know the key and model work.
const SAMPLE = 'Jordan Rivers\njordan.rivers@example.com · +1 555 010 0199 · Toronto, Canada\n\nEXPERIENCE\nSoftware Engineer, Acme Corp — Toronto, ON\nMar 2021 – Present\n• Built the billing service in Go\n\nEDUCATION\nUniversity of Example — BSc, Computer Science, 2017 – 2021\n\nSKILLS\nGo, PostgreSQL, Kubernetes';
// task 'cv' (reads CVs) or 'answers' (answers application questions); CV reading falls back to the answering provider.
const keyed = (ai, id) => Boolean(id && LLMS.some(l => l.id === id) && String(ai?.keys?.[id] || '').trim());
export const providerOf = (ai, task = 'cv') => task === 'cv' && keyed(ai, ai?.cvProvider) ? ai.cvProvider : ai?.provider;
export const aiReady = (ai, task = 'cv') => keyed(ai, providerOf(ai, task));
export const aiLabel = (ai, task = 'cv') => LLMS.find(l => l.id === providerOf(ai, task))?.name || 'AI';
const modelOf = (ai, id) => ai.models?.[id] || AI()?.PROVIDERS?.[id]?.model || '';

function Provider({ l, ai, save, toast }) {
  const key = ai.keys?.[l.id] || '', model = ai.models?.[l.id] || '', def = AI()?.PROVIDERS?.[l.id]?.model || l.models[0];
  const cv = aiReady(ai, 'cv') && providerOf(ai, 'cv') === l.id, answers = aiReady(ai, 'answers') && ai.provider === l.id, active = cv || answers;
  const [show, setShow] = useState(false), [test, setTest] = useState(null);
  const run = async () => {
    setTest({ busy: true });
    try { const r = await AI().extract({ provider: l.id, keys: { [l.id]: key }, models: { [l.id]: model } }, SAMPLE, { purpose: 'test' });
      setTest({ ok: r.profile.firstName === 'Jordan' ? `Works. ${r.model} read the sample CV.` : `Answered, but the sample was misread. Try another model.` });
    } catch (e) { setTest({ err: e.message }); }
  };
  return <section aria-label={l.name} className={cx('grid gap-3.5 rounded-[22px] bg-white p-[18px] transition', active ? 'shadow-[0_0_0_2px_var(--ac),0_10px_30px_rgba(16,24,40,.06)]' : 'shadow-card')} style={toneVars(l.tone)}>
    <div className="flex items-center gap-3"><Tile tone={l.tone} size={40}>{l.letter}</Tile>
      <div className="min-w-0 flex-1"><b className="block text-[16.5px] font-semibold">{l.name}</b><span className="text-[12.5px] text-ink-3">{l.by}</span></div>
      <span className="flex flex-wrap justify-end gap-1.5">{cv ? <Chip tone="good" icon="check">Reads CVs</Chip> : null}{answers ? <Chip tone="good" icon="check">Answers questions</Chip> : null}
        {!active ? <Chip>{key ? 'Key saved' : 'Not set up'}</Chip> : null}</span></div>
    <div className="relative"><TextField label="API key" icon="key" type={show ? 'text' : 'password'} value={key} hint={AI()?.PROVIDERS?.[l.id]?.keyHint || ''}
        onCommit={v => save({ keys: { ...ai.keys, [l.id]: v }, ...(v && !aiReady(ai, 'answers') ? { provider: l.id } : {}) }, v ? `${l.name} key saved` : `${l.name} key removed`)} />
      {key ? <span className="absolute right-2.5 top-[14px]"><Button variant="quiet" size="sm" aria-pressed={show} onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</Button></span> : null}</div>
    <div className="grid gap-2">
      <TextField label="Model" icon="spark" value={model || def} onCommit={v => save({ models: { ...ai.models, [l.id]: v === def ? '' : v } }, `${l.name} uses ${v || def}`)} />
      <div className="flex flex-wrap gap-1.5 px-1">{l.models.map(m => <Chip key={m} pressed={(model || def) === m} onClick={() => save({ models: { ...ai.models, [l.id]: m === def ? '' : m } }, `${l.name} uses ${m}`)}>{m}</Chip>)}</div></div>
    {test ? <p role="status" className={cx('m-0 flex items-center gap-2 rounded-xl px-3 py-2 text-[13px]', test.err ? 'bg-bad-wash text-bad' : test.busy ? 'bg-tint text-ink-2' : 'bg-good-wash text-good-deep')}>
      <Icon name={test.err ? 'help' : test.busy ? 'clock' : 'check'} size={14} />{test.busy ? `Asking ${l.name}…` : test.err || test.ok}</p> : null}
    <div className="flex flex-wrap items-center gap-2">
      {!cv ? <Button variant={answers ? 'tint' : undefined} icon="doc" disabled={!key} onClick={() => save({ cvProvider: l.id }, `${l.name} now reads your CVs`)}>Read CVs</Button> : null}
      {!answers ? <Button variant="tint" icon="chat" disabled={!key} onClick={() => save({ provider: l.id }, `${l.name} now answers questions`)}>Answer questions</Button> : null}
      <Button variant="tint" icon="zap" disabled={!key || test?.busy} onClick={run}>Test</Button>
      <a href={l.keys} target="_blank" rel="noopener" className="inline-flex h-10 items-center gap-1.5 rounded-[11px] px-3 text-sm font-semibold text-accent no-underline hover:bg-accent-wash">Get a key <Icon name="chevronRight" size={12} /></a>
      <span className="flex-1" />{key ? <IconButton icon="trash" tone="bad" label={`Remove the ${l.name} key`} onClick={() => save({ keys: { ...ai.keys, [l.id]: '' }, ...(ai.provider === l.id ? { provider: '' } : {}), ...(ai.cvProvider === l.id ? { cvProvider: '' } : {}) }, `${l.name} key removed`)} /> : null}</div>
  </section>;
}

// Where the money goes: every AI call JobFiller made with your key, newest first, with the tokens the provider billed.
// Answer calls list each question and what the AI wrote; CV reads name the file. Dollar cost is on the provider's own
// usage page — prices change, so JobFiller shows tokens, which is what you are billed for.
const n = v => (Number(v) || 0).toLocaleString();
const when = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); };
function UsageRow({ row }) {
  const [open, setOpen] = useState(false), u = row.usage || {}, items = row.items || [], answered = items.filter(i => i.answer).length;
  const what = row.kind === 'answers' ? [row.company, row.jobTitle].filter(Boolean).join(' · ') || 'Application questions' : row.kind === 'test' ? 'Key check' : `Read CV${row.file ? ' · ' + row.file : ''}`;
  return <li className="border-b border-line-2 last:border-b-0">
    <button type="button" aria-expanded={items.length ? open : undefined} disabled={!items.length} onClick={() => setOpen(!open)}
      className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[13.5px] enabled:hover:bg-tint">
      <Tile icon={row.kind === 'answers' ? 'chat' : row.kind === 'test' ? 'check' : 'doc'} tone={row.kind === 'answers' ? 'blue' : 'gray'} size={28} />
      <span className="min-w-0 flex-1"><b className="block truncate font-semibold">{what}</b>
        <span className="block truncate text-[12.5px] text-ink-3">{when(row.at)} · {AI()?.label(row.provider) || row.provider} · {row.model}{row.kind === 'answers' ? ` · ${answered} of ${items.length} answered` : ''}</span></span>
      <span className="flex-none text-right text-[12.5px] tabular-nums text-ink-2" title={`${n(u.input)} in (${n(u.cached)} cached) · ${n(u.output)} out${u.reasoning ? ` (${n(u.reasoning)} reasoning)` : ''}`}>
        {n((u.input || 0) + (u.output || 0))} tokens</span>
      {items.length ? <Icon name={open ? 'chevronUp' : 'chevron'} className="text-ink-3" /> : <span className="w-4" />}</button>
    {open ? <ol className="m-0 grid gap-2 px-3 pb-3 pl-[52px] text-[13px]">{items.map((i, k) => <li key={k} className="rounded-xl bg-[#FAFBFC] px-3 py-2 shadow-[0_0_0_1px_#EEF0F3]">
      <div className="font-medium">{i.question}</div>
      <div className={cx('mt-0.5 whitespace-pre-wrap break-words', i.answer ? 'text-ink-2' : 'italic text-ink-3')}>{i.answer || 'No answer: left for you'}</div></li>)}</ol> : null}
  </li>;
}
function Usage({ log, toast }) {
  const [all, setAll] = useState(false);
  const rows = log || [], month = new Date().toISOString().slice(0, 7), thisMonth = rows.filter(r => String(r.at).startsWith(month));
  const sum = (list, k) => list.reduce((t, r) => t + (Number(r.usage?.[k]) || 0), 0);
  const answers = thisMonth.reduce((t, r) => t + (r.items || []).filter(i => i.answer).length, 0);
  const clear = async () => { const before = rows; await chrome.storage.local.set({ aiLog: [] }); toast('AI history cleared', () => chrome.storage.local.set({ aiLog: before })); };
  return <Card tone="blue" icon="spark" title="What AI did" action={rows.length ? <Button variant="tint" size="sm" onClick={clear}>Clear history</Button> : null}>
    {rows.length ? <>
      <dl className="m-0 mb-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">{[['Calls this month', n(thisMonth.length)], ['Questions answered', n(answers)], ['Tokens in', `${n(sum(thisMonth, 'input'))}`], ['Tokens out', n(sum(thisMonth, 'output'))]].map(([k, v]) =>
        <div key={k} className="rounded-xl bg-[#F6F8FB] px-3 py-2"><dt className="text-[12px] text-ink-3">{k}</dt><dd className="m-0 text-[17px] font-semibold tabular-nums">{v}</dd></div>)}</dl>
      <p className="-mt-1 mb-2.5 text-[12.5px] text-ink-3">{n(sum(thisMonth, 'cached'))} of this month's input tokens were cached (billed at a discount by most providers). Your provider's usage page shows the cost in dollars.</p>
      <ul className="m-0 list-none overflow-hidden rounded-xl p-0 shadow-[0_0_0_1px_#EEF0F3]">{(all ? rows : rows.slice(0, 12)).map(r => <UsageRow key={r.id} row={r} />)}</ul>
      {rows.length > 12 && !all ? <Button variant="tint" size="sm" className="mt-2.5" onClick={() => setAll(true)}>Show all {rows.length}</Button> : null}
    </> : <p className="m-0 text-[13.5px] text-ink-3">Nothing yet. Every question the AI answers and every CV it reads will be listed here with the tokens it used.</p>}
  </Card>;
}

export function LLM({ S, toast }) {
  const ai = S.aiSettings || {};
  const save = async (patch, msg) => { const before = (await chrome.storage.local.get('aiSettings')).aiSettings || null;
    await chrome.storage.local.set({ aiSettings: { ...(before || {}), ...patch, updatedAt: Date.now() } }); toast(msg, () => chrome.storage.local.set({ aiSettings: before })); };
  const ready = aiReady(ai, 'cv') || aiReady(ai, 'answers');
  const line = task => aiReady(ai, task) ? `${aiLabel(ai, task)} · ${modelOf(ai, providerOf(ai, task))}` : 'Not set up';
  return <div className="grid gap-5">
    <PageTitle title="LLM API" />
    <p className="-mt-3 mb-0 max-w-[760px] text-sm text-ink-3">An AI model reads your CV when you add a profile, and answers application questions your profile doesn't cover, using the profile you apply with. You check each AI answer in the dock before submitting. Use your own API key from ChatGPT, Gemini, Claude or NVIDIA.</p>
    <div className={cx('flex flex-wrap items-center gap-3.5 rounded-[18px] px-4 py-3.5', ready ? 'bg-good-wash' : 'bg-[#FFF8EF] shadow-[0_0_0_1px_#F7DFC4]')}>
      <Tile icon={ready ? 'check' : 'spark'} tone={ready ? 'green' : 'orange'} size={36} round />
      <div className="min-w-0 flex-1">{ready ? <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-[13.5px]">
          <dt className="text-ink-3">Reads CVs</dt><dd className="m-0 truncate font-semibold">{line('cv')}</dd>
          <dt className="text-ink-3">Answers questions</dt><dd className="m-0 truncate font-semibold">{line('answers')}</dd></dl>
        : S.account && ai.hosted !== false ? <><b className="block text-[14.5px]">JobFiller AI · included with your account</b><span className="text-[13px] text-ink-3">It reads CVs and answers questions until you add a key of your own. <a href="#account" className="text-accent">See your allowance</a></span></>
        : <><b className="block text-[14.5px]">No AI model yet</b><span className="text-[13px] text-ink-3">CVs are read on this computer by the built-in reader. An AI model is more accurate with unusual layouts.</span></>}</div>
      {ready ? <div className="grid gap-2"><label className="flex items-center gap-2.5 text-sm font-medium"><Switch checked={ai.auto !== false} label="Use AI for every new profile" onChange={v => save({ auto: v }, v ? 'AI reads every new CV' : 'AI is off for new CVs')} />Read every new CV</label>
        <label className="flex items-center gap-2.5 text-sm font-medium"><Switch checked={ai.answerQuestions !== false} label="Answer application questions with AI" onChange={v => save({ answerQuestions: v }, v ? 'AI answers questions your profile doesn\'t cover' : 'AI no longer answers questions')} />Answer application questions</label></div> : null}</div>
    <div className="grid items-start gap-4 lg:grid-cols-2">{LLMS.map(l => <Provider key={l.id} l={l} ai={ai} save={save} toast={toast} />)}</div>
    <Usage log={S.aiLog} toast={toast} />
    <Card tone="gray" icon="lock" title="Privacy">
      <ul className="m-0 grid gap-1.5 pl-5 text-[13.5px] text-ink-2">
        <li>Your CV PDF is turned into text on this computer; only that text goes, straight from this browser, to the provider you choose. With your own key, no JobFiller server is involved.</li>
        <li>Signed in without a key, JobFiller AI sends the same text through JobFiller’s server to OpenAI. The server keeps only token counts, never the text.</li>
        <li>To answer questions, the provider sees the questions, a trimmed copy of the job posting, and the profile and résumé text you apply with. Demographic, consent and signature questions are never sent.</li>
        <li>Your API keys stay in this browser and are not encrypted. Each provider bills your own account.</li>
        <li>What comes back is checked before it reaches your profile, and you review it before applying.</li></ul></Card>
  </div>;
}
