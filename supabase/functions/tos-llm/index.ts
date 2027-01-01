// @ts-nocheck
/* tos-llm: OpenAI-compatible gateway used by the Android phone-control engine (vendored MagicPhone).
   - Only signed-in users (JWT verified here, not just the anon key).
   - Owner accounts (table bi_admins): OpenRouter through router.ts (GPT-6 Luna first). Daily spend cap.
   - Everyone else, and the owner when paid AI cannot be used: free Kilo models only.
   - The OpenRouter key stays on the server and is never returned or logged. Prompts and replies are not stored.
   - Routes: GET /models, POST /chat/completions (streamed through). */
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { CHAIN, PRIMARY, route, usageFrom } from './router.ts';
const URL_ = Deno.env.get('SUPABASE_URL')!;
const sb = createClient(URL_, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, apikey, x-client-info', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-expose-headers': 'x-tos-model' };
const J = (o: any, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'content-type': 'application/json' } });
const KILO = 'https://api.kilo.ai/api/gateway';
const OR = 'https://openrouter.ai/api/v1/chat/completions';
const DAILY = 400; // requests per user per day (best-effort, per instance)
const DAILY_USD = Number(Deno.env.get('TOS_DAILY_USD') || 0.5); // owner's paid spend per day (UTC)
const hits = new Map<string, { d: string; n: number }>();

async function who(req: Request) {
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!tok) return null;
  const { data, error } = await sb.auth.getUser(tok);
  return error || !data?.user ? null : data.user.id;
}
async function freeModels() {
  const { data } = await sb.from('ai_models').select('model,status').eq('provider_id', 'kilo').in('status', ['ok', 'rate_limited', 'unverified']);
  return (data || []).map((m: any) => m.model);
}
/* Asked with the user's own token: RLS lets a user read only their own bi_admins row (the service role has no grant on this table). */
async function isOwner(uid: string, authorization: string) {
  const r = await fetch(URL_ + '/rest/v1/bi_admins?select=user_id&user_id=eq.' + uid, { headers: { apikey: Deno.env.get('SUPABASE_ANON_KEY')!, authorization } });
  if (!r.ok) { console.error('owner check failed', r.status); return false; }
  return (await r.json()).length > 0;
}
async function orKey() {
  const e = Deno.env.get('OPENROUTER_API_KEY');
  if (e) return e;
  const { data } = await sb.from('ai_secrets').select('value').eq('name', 'OPENROUTER_API_KEY').maybeSingle();
  return data?.value || null;
}
async function spentToday(uid: string) {
  const since = new Date().toISOString().slice(0, 10) + 'T00:00:00Z';
  const { data, error } = await sb.from('ai_usage_logs').select('cost_usd').eq('user_id', uid).eq('provider_id', 'openrouter').gte('created_at', since).gt('cost_usd', 0).limit(5000);
  if (error) return Infinity; // cannot verify the cap: do not spend
  return (data || []).reduce((s: number, r: any) => s + Number(r.cost_usd || 0), 0);
}
async function log(row: any) {
  const { error } = await sb.from('ai_usage_logs').insert(row);
  if (error) console.error('usage log failed', error.message);
}

/* Returns the first response whose stream does not start with an error, without consuming it. */
async function callOpenRouter(key: string, body: any, model: string) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 30000);
  try {
    const r = await fetch(OR, { method: 'POST', signal: c.signal, headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json', 'x-title': 'Trading Operating System' }, body: JSON.stringify({ ...body, model }) });
    if (!r.ok) { await r.body?.cancel(); return { ok: false, status: r.status }; }
    const [peek, pass] = r.body.tee();
    const rd = peek.getReader(), dec = new TextDecoder();
    let head = '';
    while (head.length < 4000 && !/(^|\n)(data: |\{).*\n/.test(head) && !head.includes('"choices"')) {
      const { value, done } = await rd.read();
      if (done) break;
      head += dec.decode(value, { stream: true });
    }
    rd.cancel().catch(() => {});
    if (!head.trim() || (/"error"\s*:\s*\{/.test(head) && !head.includes('"choices"'))) { await pass.cancel(); return { ok: false, status: 502 }; }
    return { ok: true, status: 200, res: new Response(pass, { headers: { 'content-type': r.headers.get('content-type') || 'application/json' } }) };
  } finally { clearTimeout(t); }
}

async function paid(uid: string, body: any) {
  const key = await orKey();
  if (!key || (await spentToday(uid)) >= DAILY_USD) return null;
  const req = { ...body, usage: { include: true }, max_tokens: Math.min(Number(body.max_tokens) || 3000, 4000), reasoning: body.reasoning || { effort: 'low' } };
  delete req.models;
  const t0 = Date.now();
  const out = await route((m) => callOpenRouter(key, req, m));
  for (const a of out.tried.filter((x) => !x.ok)) await log({ user_id: uid, provider_id: 'openrouter', model: a.model, ok: false, http_status: a.status || null, error: 'HTTP ' + a.status, ms: Date.now() - t0 });
  if (!out.ok) return null;
  let text = '';
  const dec = new TextDecoder();
  const meter = new TransformStream({
    transform(chunk, ctl) { text += dec.decode(chunk, { stream: true }); if (text.length > 200_000) text = text.slice(-100_000); ctl.enqueue(chunk); },
    async flush() {
      const u = usageFrom(text);
      await log({ user_id: uid, provider_id: 'openrouter', model: out.model, ok: !u.failed, http_status: 200, ms: Date.now() - t0, prompt_tokens: u.prompt_tokens, completion_tokens: u.completion_tokens, cost_usd: u.cost_usd });
    },
  });
  return new Response(out.res.body.pipeThrough(meter), { headers: { ...CORS, 'content-type': out.res.headers.get('content-type'), 'x-tos-model': out.model } });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  const uid = await who(req);
  if (!uid) return J({ error: { message: 'sign in required' } }, 401);
  const path = new URL(req.url).pathname.replace(/^.*\/tos-llm/, '');
  try {
    const owner = await isOwner(uid, req.headers.get('authorization')!);
    if (req.method === 'GET' && path === '/models') {
      const free = (await freeModels()).map((id: string) => ({ id, object: 'model', owned_by: 'kilo-free' }));
      const main = owner ? CHAIN.map((id) => ({ id, object: 'model', owned_by: id === PRIMARY ? 'openrouter-primary' : 'openrouter-backup' })) : [];
      return J({ object: 'list', data: [...main, ...free] });
    }
    if (req.method === 'POST' && path === '/chat/completions') {
      const day = new Date().toISOString().slice(0, 10), h = hits.get(uid);
      if (h && h.d === day && h.n >= DAILY) return J({ error: { message: 'daily limit reached' } }, 429);
      hits.set(uid, { d: day, n: h && h.d === day ? h.n + 1 : 1 });
      const raw = await req.text();
      if (raw.length > 400_000) return J({ error: { message: 'request too large' } }, 413);
      const body = JSON.parse(raw);
      const free = await freeModels();
      if (!free.includes(body.model) && !(owner && CHAIN.includes(body.model))) return J({ error: { message: 'model not available: choose one from /models' } }, 400);
      if (owner) {
        const r = await paid(uid, body); // always starts at GPT-6 Luna, whatever model the phone has saved
        if (r) return r;
      }
      const model = free.includes(body.model) ? body.model : free.find((m: string) => /solar-mini/.test(m)) || free[0];
      if (!model) return J({ error: { message: 'no AI model available right now' } }, 503);
      const up = await fetch(KILO + '/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', accept: req.headers.get('accept') || 'application/json' }, body: JSON.stringify({ ...body, model, max_tokens: Math.min(Number(body.max_tokens) || 1500, 1500) }) });
      await log({ user_id: uid, provider_id: 'kilo', model, ok: up.ok, http_status: up.status });
      return new Response(up.body, { status: up.status, headers: { ...CORS, 'content-type': up.headers.get('content-type') || 'application/json', 'x-tos-model': model } });
    }
    return J({ error: { message: 'not found' } }, 404);
  } catch (e) {
    return J({ error: { message: String(e?.message || e).slice(0, 200) } }, 500);
  }
});
