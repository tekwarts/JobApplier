// LLM API: the AI model that reads your CV when you add a profile and answers application questions the profile rules
// can't. Pick ChatGPT, Gemini, Claude or NVIDIA and paste your own API key. Text goes straight from this browser to that provider (ApplyKitAI, extension/ai-extract.js); no ApplyKit
// server is involved. Without a key, CVs are still read on this computer by the built-in parser.
import { useState } from 'react';
import { Button, Card, Chip, Icon, IconButton, Switch, TextField, Tile, toneVars } from '../components/index.js';
import { cx } from '../lib/cx.js';
import { PageTitle } from './bits.jsx';

const AI = () => globalThis.ApplyKitAI;
export const LLMS = [
  { id: 'openai', name: 'ChatGPT', by: 'OpenAI', tone: 'green', letter: 'G', keys: 'https://platform.openai.com/api-keys', models: ['gpt-4.1-mini', 'gpt-4.1'] },
  { id: 'gemini', name: 'Gemini', by: 'Google', tone: 'blue', letter: 'G', keys: 'https://aistudio.google.com/app/apikey', models: ['gemini-2.5-flash', 'gemini-2.5-pro'] },
  { id: 'claude', name: 'Claude', by: 'Anthropic', tone: 'amber', letter: 'C', keys: 'https://console.anthropic.com/settings/keys', models: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'] },
  { id: 'nvidia', name: 'NVIDIA', by: 'NVIDIA API catalog', tone: 'green', letter: 'N', keys: 'https://build.nvidia.com/settings/api-keys', models: ['nvidia/nemotron-3.5-super-vl-120b-a12b'] },
];
// A short, fictional CV used by "Test": a real request with a few tokens, so you know the key and model work.
const SAMPLE = 'Jordan Rivers\njordan.rivers@example.com · +1 555 010 0199 · Toronto, Canada\n\nEXPERIENCE\nSoftware Engineer, Acme Corp — Toronto, ON\nMar 2021 – Present\n• Built the billing service in Go\n\nEDUCATION\nUniversity of Example — BSc, Computer Science, 2017 – 2021\n\nSKILLS\nGo, PostgreSQL, Kubernetes';
export const aiReady = ai => Boolean(ai?.provider && LLMS.some(l => l.id === ai.provider) && String(ai.keys?.[ai.provider] || '').trim());
export const aiLabel = ai => LLMS.find(l => l.id === ai?.provider)?.name || 'AI';

function Provider({ l, ai, save, toast }) {
  const key = ai.keys?.[l.id] || '', model = ai.models?.[l.id] || '', active = ai.provider === l.id, def = AI()?.PROVIDERS?.[l.id]?.model || l.models[0];
  const [show, setShow] = useState(false), [test, setTest] = useState(null);
  const run = async () => {
    setTest({ busy: true });
    try { const r = await AI().extract({ provider: l.id, keys: { [l.id]: key }, models: { [l.id]: model } }, SAMPLE);
      setTest({ ok: r.profile.firstName === 'Jordan' ? `Works. ${r.model} read the sample CV.` : `Answered, but the sample was misread. Try another model.` });
    } catch (e) { setTest({ err: e.message }); }
  };
  return <section aria-label={l.name} className={cx('grid gap-3.5 rounded-[22px] bg-white p-[18px] transition', active ? 'shadow-[0_0_0_2px_var(--ac),0_10px_30px_rgba(16,24,40,.06)]' : 'shadow-card')} style={toneVars(l.tone)}>
    <div className="flex items-center gap-3"><Tile tone={l.tone} size={40}>{l.letter}</Tile>
      <div className="min-w-0 flex-1"><b className="block text-[16.5px] font-semibold">{l.name}</b><span className="text-[12.5px] text-ink-3">{l.by}</span></div>
      {active && key ? <Chip tone="good" icon="check">Reads your CVs</Chip> : key ? <Chip>Key saved</Chip> : <Chip>Not set up</Chip>}</div>
    <div className="relative"><TextField label="API key" icon="key" type={show ? 'text' : 'password'} value={key} hint={AI()?.PROVIDERS?.[l.id]?.keyHint || ''}
        onCommit={v => save({ keys: { ...ai.keys, [l.id]: v }, ...(v && !aiReady(ai) ? { provider: l.id } : {}) }, v ? `${l.name} key saved` : `${l.name} key removed`)} />
      {key ? <span className="absolute right-2.5 top-[14px]"><Button variant="quiet" size="sm" aria-pressed={show} onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</Button></span> : null}</div>
    <div className="grid gap-2">
      <TextField label="Model" icon="spark" value={model || def} onCommit={v => save({ models: { ...ai.models, [l.id]: v === def ? '' : v } }, `${l.name} uses ${v || def}`)} />
      <div className="flex flex-wrap gap-1.5 px-1">{l.models.map(m => <Chip key={m} pressed={(model || def) === m} onClick={() => save({ models: { ...ai.models, [l.id]: m === def ? '' : m } }, `${l.name} uses ${m}`)}>{m}</Chip>)}</div></div>
    {test ? <p role="status" className={cx('m-0 flex items-center gap-2 rounded-xl px-3 py-2 text-[13px]', test.err ? 'bg-bad-wash text-bad' : test.busy ? 'bg-tint text-ink-2' : 'bg-good-wash text-good-deep')}>
      <Icon name={test.err ? 'help' : test.busy ? 'clock' : 'check'} size={14} />{test.busy ? `Asking ${l.name}…` : test.err || test.ok}</p> : null}
    <div className="flex flex-wrap items-center gap-2">
      {!active ? <Button disabled={!key} onClick={() => save({ provider: l.id }, `${l.name} now reads your CVs`)}>Use {l.name}</Button> : null}
      <Button variant="tint" icon="zap" disabled={!key || test?.busy} onClick={run}>Test</Button>
      <a href={l.keys} target="_blank" rel="noopener" className="inline-flex h-10 items-center gap-1.5 rounded-[11px] px-3 text-sm font-semibold text-accent no-underline hover:bg-accent-wash">Get a key <Icon name="chevronRight" size={12} /></a>
      <span className="flex-1" />{key ? <IconButton icon="trash" tone="bad" label={`Remove the ${l.name} key`} onClick={() => save({ keys: { ...ai.keys, [l.id]: '' }, ...(active ? { provider: '' } : {}) }, `${l.name} key removed`)} /> : null}</div>
  </section>;
}

export function LLM({ S, toast }) {
  const ai = S.aiSettings || {};
  const save = async (patch, msg) => { const before = (await chrome.storage.local.get('aiSettings')).aiSettings || null;
    await chrome.storage.local.set({ aiSettings: { ...(before || {}), ...patch, updatedAt: Date.now() } }); toast(msg, () => chrome.storage.local.set({ aiSettings: before })); };
  const ready = aiReady(ai);
  return <div className="grid gap-5">
    <PageTitle title="LLM API" />
    <p className="-mt-3 mb-0 max-w-[760px] text-sm text-ink-3">An AI model reads your CV when you add a profile, and answers application questions your profile doesn't cover, using the profile you apply with. You check each AI answer in the dock before submitting. Use your own API key from ChatGPT, Gemini, Claude or NVIDIA.</p>
    <div className={cx('flex flex-wrap items-center gap-3.5 rounded-[18px] px-4 py-3.5', ready ? 'bg-good-wash' : 'bg-[#FFF8EF] shadow-[0_0_0_1px_#F7DFC4]')}>
      <Tile icon={ready ? 'check' : 'spark'} tone={ready ? 'green' : 'orange'} size={36} round />
      <div className="min-w-0 flex-1"><b className="block text-[14.5px]">{ready ? `${aiLabel(ai)} reads your CVs` : 'No AI model yet'}</b>
        <span className="text-[13px] text-ink-3">{ready ? `Model ${ai.models?.[ai.provider] || AI()?.PROVIDERS?.[ai.provider]?.model}. You still review the profile before using it.` : 'CVs are read on this computer by the built-in reader. An AI model is more accurate with unusual layouts.'}</span></div>
      {ready ? <div className="grid gap-2"><label className="flex items-center gap-2.5 text-sm font-medium"><Switch checked={ai.auto !== false} label="Use AI for every new profile" onChange={v => save({ auto: v }, v ? 'AI reads every new CV' : 'AI is off for new CVs')} />Read every new CV</label>
        <label className="flex items-center gap-2.5 text-sm font-medium"><Switch checked={ai.answerQuestions !== false} label="Answer application questions with AI" onChange={v => save({ answerQuestions: v }, v ? 'AI answers questions your profile doesn\'t cover' : 'AI no longer answers questions')} />Answer application questions</label></div> : null}</div>
    <div className="grid items-start gap-4 lg:grid-cols-2">{LLMS.map(l => <Provider key={l.id} l={l} ai={ai} save={save} toast={toast} />)}</div>
    <Card tone="gray" icon="lock" title="Privacy">
      <ul className="m-0 grid gap-1.5 pl-5 text-[13.5px] text-ink-2">
        <li>The text of your CV goes straight from this browser to the provider you choose. No ApplyKit server is involved.</li>
        <li>To answer questions, the provider sees the questions, the job and the profile you apply with. Demographic, consent and signature questions are never sent.</li>
        <li>Your API keys stay in this browser and are not encrypted. Each provider bills your own account.</li>
        <li>What comes back is checked before it reaches your profile, and you review it before applying.</li></ul></Card>
  </div>;
}
