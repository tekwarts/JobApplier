// Hosted AI for signed-in users without their own API key. The extension builds the same prompt it would send to
// OpenAI directly; this function adds the server's key, a fixed model and output cap, and counts it against the plan:
// answers by application (body.app, a hash of the page address; one application counts once however many requests
// it takes), résumé reads on paid plans only.
// Prompts and answers are passed through and never stored; only token counts are kept (ai_usage).
import { LIMITS, admin, cors, json, userOf } from '../_shared/common.ts';

const MODEL = Deno.env.get('OPENAI_MODEL') || 'chatgpt-6-luna';
const TASKS = new Set(['answers', 'cv']);

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const user = await userOf(req);
  if (!user) return json({ error: 'Sign in to JobFiller again.' }, 401);
  const body = await req.json().catch(() => null);
  const task = String(body?.task || '');
  if (!TASKS.has(task) || typeof body.system !== 'string' || typeof body.user !== 'string' || !body.schema || typeof body.name !== 'string') return json({ error: 'Bad request' }, 400);
  if (body.system.length > 12000 || body.user.length > 60000 || JSON.stringify(body.schema).length > 20000 || !/^[a-z_]{1,40}$/.test(body.name)) return json({ error: 'Request too large' }, 413);

  // An unknown page counts as an application of its own.
  const app = /^[0-9a-f]{32}$/.test(String(body.app || '')) ? String(body.app) : crypto.randomUUID().replace(/-/g, '');
  const { data: verdict, error } = await admin.rpc('use_ai_app', { uid: user.id, task, app, free_apps: LIMITS.free, pro_apps: LIMITS.pro, pass_apps: LIMITS.pass, cv_limit: LIMITS.cv, per_app: LIMITS.perApp });
  if (error) return json({ error: 'Account check failed. Try again.' }, 500);
  if (verdict === 'plan') return json({ error: 'plan', message: 'Reading résumés with JobFiller AI is part of Pro and the Sprint Pass.' }, 402);
  if (verdict !== 'ok') return json({ error: 'limit', message: 'You have used the JobFiller AI applications on your plan.' }, 402);
  const refund = () => admin.rpc('refund_ai_app', { uid: user.id, task, app });

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { authorization: `Bearer ${Deno.env.get('OPENAI_API_KEY')}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: MODEL, reasoning_effort: 'low', max_completion_tokens: task === 'cv' ? 8000 : 2000, user: user.id,
      messages: [{ role: 'system', content: body.system }, { role: 'user', content: body.user }],
      response_format: { type: 'json_schema', json_schema: { name: body.name, strict: true, schema: body.schema } },
    }),
  }).catch(() => null);
  const out = await response?.json().catch(() => ({})) ?? {};
  if (!response?.ok) { await refund(); return json({ error: 'AI request failed. Try again in a moment.' }, 502); }
  const choice = out.choices?.[0], u = out.usage || {};
  await admin.from('ai_usage').insert({ user_id: user.id, task, model: MODEL, input_tokens: u.prompt_tokens || 0, cached_tokens: u.prompt_tokens_details?.cached_tokens || 0, output_tokens: u.completion_tokens || 0 });
  if (choice?.message?.refusal) return json({ error: 'The AI declined the request.' }, 422);
  if (choice?.finish_reason === 'length') return json({ error: 'The AI answer was cut off.' }, 422);
  return json({ content: choice?.message?.content || '', model: MODEL, usage: u });
});
