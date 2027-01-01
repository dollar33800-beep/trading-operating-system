/* Central model router: GPT-6 Luna first, then bounded fallbacks. Pure logic (no Deno APIs) so it can be tested with Node.
   IDs verified against https://openrouter.ai/api/v1/models on 2027-01-01 (all support tools + image input). */
export const PRIMARY = 'openai/gpt-6-luna';
export const CHAIN = [
  PRIMARY,                              // USD per 1M tokens: 0.10 in / 0.50 out
  'openai/gpt-5.6-luna',                // backup 1, low-cost GPT: 0.20 / 1.20
  'anthropic/claude-haiku-5.5',         // backup 2, non-GPT: 0.10 / 0.50
  'anthropic/claude-sonnet-5.6',        // backup 3, strong reasoning: 2 / 10 (only if all above fail)
];
const TRANSIENT = new Set([0, 408, 409, 425, 429, 500, 502, 503, 504, 520, 522, 524, 529]);
/* Errors that no other paid model can fix: bad key, no credit. */
const FATAL = new Set([401, 402]);

/* call(model) returns { ok, status, res }. The primary gets one retry after a transient error; each backup gets one try.
   Every new request starts at the primary again, so there is no state to reset when it recovers. */
export async function route(call, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), chain = CHAIN) {
  const tried = [];
  let wait = 600;
  for (let i = 0; i < chain.length; i++) {
    const model = chain[i], max = i === 0 ? 2 : 1;
    for (let a = 0; a < max; a++) {
      let r;
      try { r = await call(model); } catch (_) { r = { ok: false, status: 0 }; }
      tried.push({ model, status: r.status, ok: !!r.ok });
      if (r.ok) return { ok: true, model, res: r.res, tried };
      if (FATAL.has(r.status)) return { ok: false, fatal: r.status, tried };
      if (!TRANSIENT.has(r.status)) break; // unsupported / unavailable: go to the next model, no retry
      if (a + 1 < max || i + 1 < chain.length) { await sleep(wait); wait = Math.min(wait * 2, 4000); }
    }
  }
  return { ok: false, tried };
}

/* Reads the last usage object out of an OpenRouter JSON body or SSE stream. */
export function usageFrom(text) {
  let u = null, failed = false;
  for (const line of String(text).split('\n')) {
    const s = line.startsWith('data:') ? line.slice(5).trim() : line.trim();
    if (!s.startsWith('{')) continue;
    try { const j = JSON.parse(s); if (j.usage) u = j.usage; if (j.error) failed = true; } catch (_) {}
  }
  return { prompt_tokens: u?.prompt_tokens ?? null, completion_tokens: u?.completion_tokens ?? null, cost_usd: u?.cost ?? null, failed };
}
