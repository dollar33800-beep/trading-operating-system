// @ts-nocheck
/* tos-llm: OpenAI-compatible gateway used by the Android phone-control engine (vendored MagicPhone).
   - Only signed-in users (JWT verified here, not just the anon key).
   - Only free, keyless providers listed in ai_models (Kilo gateway). No paid/owner key is used or exposed.
   - Routes: GET /models, POST /chat/completions (streamed through). Nothing is stored. */
import { createClient } from 'jsr:@supabase/supabase-js@2';
const URL_ = Deno.env.get('SUPABASE_URL')!;
const sb = createClient(URL_, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, apikey, x-client-info', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const J = (o: any, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'content-type': 'application/json' } });
const KILO = 'https://api.kilo.ai/api/gateway';
const hits = new Map<string, { d: string; n: number }>();
const DAILY = 400; // best-effort per-instance cap per user

async function who(req: Request) {
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!tok) return null;
  const { data, error } = await sb.auth.getUser(tok);
  return error || !data?.user ? null : data.user.id;
}
async function models() {
  const { data } = await sb.from('ai_models').select('model,status').eq('provider_id', 'kilo').in('status', ['ok', 'rate_limited', 'unverified']);
  return (data || []).map((m: any) => m.model);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  const uid = await who(req);
  if (!uid) return J({ error: { message: 'sign in required' } }, 401);
  const path = new URL(req.url).pathname.replace(/^.*\/tos-llm/, '');
  try {
    if (req.method === 'GET' && path === '/models') {
      const ms = await models();
      return J({ object: 'list', data: ms.map((id: string) => ({ id, object: 'model', owned_by: 'kilo-free' })) });
    }
    if (req.method === 'POST' && path === '/chat/completions') {
      const day = new Date().toISOString().slice(0, 10), h = hits.get(uid);
      if (h && h.d === day && h.n >= DAILY) return J({ error: { message: 'daily limit reached' } }, 429);
      hits.set(uid, { d: day, n: h && h.d === day ? h.n + 1 : 1 });
      const raw = await req.text();
      if (raw.length > 400_000) return J({ error: { message: 'request too large' } }, 413);
      const body = JSON.parse(raw);
      const allowed = await models();
      if (!allowed.includes(body.model)) return J({ error: { message: 'model not available: choose one from /models' } }, 400);
      body.max_tokens = Math.min(Number(body.max_tokens) || 1500, 1500);
      const up = await fetch(KILO + '/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', accept: req.headers.get('accept') || 'application/json' }, body: JSON.stringify(body) });
      return new Response(up.body, { status: up.status, headers: { ...CORS, 'content-type': up.headers.get('content-type') || 'application/json' } });
    }
    return J({ error: { message: 'not found' } }, 404);
  } catch (e) {
    return J({ error: { message: String(e?.message || e).slice(0, 200) } }, 500);
  }
});
