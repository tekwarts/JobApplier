// Extension pages (Companion, You, Welcome) on file:// with an in-memory chrome stub seeded with mock data only.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
export const ext = "/Users/lixiong/Desktop/JobApplyAssistant/extension/";
export const out = "/private/tmp/claude-501/-Users-lixiong-Desktop-JobApplyAssistant/c7f276ba-8489-4f49-b5df-e5a2be84ae40/scratchpad/shots/";
export function seed() {
  const seedMod = require(ext + "default-profile.js");
  const mock = JSON.parse(JSON.stringify(seedMod.profiles.find(p => p.id === "mock-alex-morgan")));
  const data2 = { ...JSON.parse(JSON.stringify(mock)), id: "mock-data", name: "Data / ML Engineer (Data/ML)", jobTitle: "Machine Learning Engineer" };
  const d = n => { const x = new Date(); x.setDate(x.getDate() - n); return x.toISOString().slice(0, 10); };
  const apps = [["Northwind Labs", "Senior Backend Engineer", 0, "Submitted"], ["Fieldstone", "Staff Engineer", 2, "Submitted"], ["Arcadia Freight", "Backend Engineer", 3, "Interview"],
    ["Lumen Bank", "Platform Engineer", 8, "Rejected"], ["Pinecrest", "SRE", 9, "Submitted"], ["Harbor Health", "Platform Engineer", 15, "Submitted"], ["Quill", "Backend Engineer", 1, "In progress"]]
    .map(([company, jobTitle, ago, status], i) => ({ id: "a" + i, key: "k" + i, company, jobTitle, appliedAt: status === "In progress" ? "" : d(ago), startedAt: d(ago) + "T10:00:00Z", status, platform: "Greenhouse", profileId: mock.id, profileName: mock.name, resumeName: "Alex_Morgan_Mock.pdf", url: "https://example.com/jobs/" + i,
      snapshot: i === 0 ? { resume: "Alex_Morgan_Mock.pdf", answers: [{ q: "First Name", a: "Alex" }, { q: "What are your salary expectations?", a: "100000" }, { q: "Do you have professional experience with Kafka?", a: "Yes" }] } : undefined }));
  return { profiles: [mock, data2], selectedProfile: mock.id, applications: apps,
    pendingAnswers: [{ id: "p1", question: "Which of our product teams interests you most?", answer: "Payments platform", country: "United States", profileId: mock.id, learnedFrom: "Northwind Labs" }, { id: "p2", question: "How did you hear about us?", answer: "A friend at the company", profileId: mock.id, learnedFrom: "Fieldstone" }],
    fillTrust: { Greenhouse: { accepts: 4, auto: true, asked: true }, Lever: { accepts: 1 } }, resumeSelections: {},
    applicationPreferences: { automatic: { enabled: true, disabledSites: ["careers.example.org"] }, countries: { Canada: { immigrationStatus: "Permanent Resident", workAuthorized: true, requiresSponsorship: false }, "United States": { immigrationStatus: "TN eligible", workAuthorized: false, requiresSponsorship: true } },
      compensation: { currency: "CAD", expectedRange: "180,000–210,000", negotiable: true } } };
}
export function stub(state, statuses = {}) {
  return `(() => {
  const state = ${JSON.stringify(state)}; const statuses = ${JSON.stringify(statuses)}; const listeners = [];
  const pick = keys => keys == null ? { ...state } : Object.fromEntries([].concat(keys).filter(k => k in state).map(k => [k, JSON.parse(JSON.stringify(state[k]))]));
  window.__state = state;
  window.chrome = {
    storage: { local: { get: async k => pick(k), set: async o => { const changes = {}; for (const [k, v] of Object.entries(o)) { changes[k] = { oldValue: state[k], newValue: v }; state[k] = JSON.parse(JSON.stringify(v)); } setTimeout(() => listeners.forEach(l => l(changes, 'local')), 0); }, remove: async k => { for (const x of [].concat(k)) delete state[x]; } }, onChanged: { addListener: l => listeners.push(l) } },
    runtime: { id: 'stub', getURL: p => 'http://127.0.0.1:4173/' + p, getManifest: () => ({ version: '2.1.0' }), sendMessage: async m => {
      if (m.type === 'application:fill-trust') { state.fillTrust = { ...state.fillTrust, [m.key]: { ...(state.fillTrust[m.key] || {}), auto: m.auto, asked: true } }; listeners.forEach(l => l({ fillTrust: {} }, 'local')); return { ok: true, result: state.fillTrust[m.key] }; }
      if (m.type === 'resume:save') return { ok: true, result: { id: m.resume.id } };
      return { ok: true, result: null }; } },
    tabs: { query: async q => (q && q.active) ? [{ id: 1, windowId: 1, active: true, url: 'https://jobs.example-ats.com/northwind-labs/4821/apply', title: 'Northwind Labs' }] : [{ id: 1, windowId: 1, url: 'https://jobs.example-ats.com/northwind-labs/4821/apply' }, { id: 2, windowId: 1, url: 'https://jobs.lever.co/fieldstone/123/apply', title: 'Fieldstone — Staff Engineer' }, { id: 3, windowId: 1, url: 'https://quill.example/careers/apply', title: 'Quill' }],
      sendMessage: async (id, m) => { window.__sent = (window.__sent || []).concat([{ id, type: m.type }]); return m.type === 'applykit:auto-status' ? statuses[id] || null : { ok: true }; }, update: async () => ({}), onActivated: { addListener() {} }, onUpdated: { addListener() {} }, create: async () => ({}) },
    windows: { update: async () => ({}) }, permissions: { getAll: async () => ({ origins: ['https://*/*'] }), request: async () => true }, commands: { getAll: async () => [] }
  };
})();`;
}
export const STATUSES = {
  1: { kind: 'review', company: 'Northwind Labs', jobTitle: 'Senior Backend Engineer, Payments', platform: 'Greenhouse', filled: 14, resume: 'Alex_Morgan_Mock.pdf', profile: { id: 'mock-alex-morgan', name: 'Mock — Alex Morgan (SWE)' }, trust: { key: 'Greenhouse', platform: 'Greenhouse', auto: true },
    items: [{ id: 'n:salary', label: 'Salary expectations (USD)', level: 'needs' }, { id: 'n:why', label: 'Why do you want to work at Northwind?', level: 'needs' }, { id: 'c:k8s', label: 'Years with Kubernetes', level: 'check', value: '4' }] },
  2: { kind: 'ready', company: 'Fieldstone', jobTitle: 'Staff Engineer', platform: 'Lever', filled: 20, items: [] },
  3: { kind: 'best-effort', company: 'Quill', jobTitle: 'Backend Engineer', platform: 'Standard form', filled: 9, items: [] },
};
