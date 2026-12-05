// JobFiller AI: the only AI JobFiller uses (users never need an API key). The extension builds the prompt; this
// function adds the server's key, a fixed model and output cap, and counts one response against the plan's monthly
// allowance (Free 50, Premium 2,000). Résumé reads count the same way, on every plan.
// Prompts and answers are passed through and never stored; only token counts are kept (ai_usage).
import { LIMITS, admin, cors, json, userOf } from '../_shared/common.ts';

// Always gpt-6-luna, the cheapest model that does the job (same as MODEL in extension/ai-extract.js).
const MODEL = 'gpt-6-luna';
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

  const { data: verdict, error } = await admin.rpc('use_ai_response', { uid: user.id, free_limit: LIMITS.free, premium_limit: LIMITS.premium });
  if (error) return json({ error: 'Account check failed. Try again.' }, 500);
  if (verdict !== 'ok') return json({ error: 'limit', message: 'You have used this month’s JobFiller AI responses.' }, 402);
  const refund = () => admin.rpc('refund_ai_response', { uid: user.id });

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { authorization: `Bearer ${Deno.env.get('OPENAI_API_KEY')}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      // Always gpt-6-luna with low reasoning effort. One prompt-cache key per user and task, so a page's requests share
      // OpenAI's cache of their long identical start (instructions, profile, résumé, job) at a fraction of the price.
      model: MODEL, reasoning_effort: 'low', max_completion_tokens: task === 'cv' ? 8000 : 2000,
      prompt_cache_key: `${user.id}:${task}`, user: user.id,
      messages: [{ role: 'system', content: body.system }, { role: 'user', content: body.user }],
      response_format: { type: 'json_schema', json_schema: { name: body.name, strict: true, schema: body.schema } },
    }),
  }).catch(() => null);
  const out = await response?.json().catch(() => ({})) ?? {};
  // OpenAI's own reason goes to the function log (never to the user), so a bad key, quota or model shows up there.
  if (!response?.ok) { console.error('OpenAI', response?.status ?? 'unreachable', MODEL, out?.error?.code || '', out?.error?.message || ''); await refund(); return json({ error: 'AI request failed. Try again in a moment.' }, 502); }
  const choice = out.choices?.[0], u = out.usage || {};
  await admin.from('ai_usage').insert({ user_id: user.id, task, model: MODEL, input_tokens: u.prompt_tokens || 0, cached_tokens: u.prompt_tokens_details?.cached_tokens || 0, output_tokens: u.completion_tokens || 0 });
  if (choice?.message?.refusal) return json({ error: 'The AI declined the request.' }, 422);
  if (choice?.finish_reason === 'length') return json({ error: 'The AI answer was cut off.' }, 422);
  return json({ content: choice?.message?.content || '', model: MODEL, usage: u });
});
