/* node --experimental-strip-types tests/llm_router.mjs */
import assert from 'node:assert/strict';
import { route, usageFrom, CHAIN } from '../supabase/functions/tos-llm/router.ts';
const run = async (plan) => { const calls = [], waits = []; const r = await route(async (m) => { calls.push(m); const s = (plan[m] || []).shift() ?? 200; if (s === 'throw') throw new Error('net'); return { ok: s === 200, status: s }; }, async (ms) => waits.push(ms)); return { r, calls, waits }; };
const [L, G, H, S] = CHAIN;
let t;
t = await run({}); assert.equal(t.r.model, L); assert.deepEqual(t.calls, [L]);
t = await run({ [L]: [429] }); assert.equal(t.r.model, L); assert.deepEqual(t.calls, [L, L]); assert.deepEqual(t.waits, [600]);
t = await run({ [L]: [503, 503] }); assert.equal(t.r.model, G); assert.deepEqual(t.waits, [600, 1200]);
t = await run({ [L]: [404] }); assert.equal(t.r.model, G); assert.deepEqual(t.calls, [L, G]);
t = await run({ [L]: ['throw', 'throw'], [G]: [500] }); assert.equal(t.r.model, H);
t = await run({ [L]: [400], [G]: [400], [H]: [400] }); assert.equal(t.r.model, S);
t = await run({ [L]: [500, 500], [G]: [500], [H]: [500], [S]: [500] }); assert.equal(t.r.ok, false); assert.equal(t.calls.length, 5);
t = await run({ [L]: [402] }); assert.equal(t.r.fatal, 402); assert.deepEqual(t.calls, [L]);
t = await run({}); assert.equal(t.r.model, L); // next request returns to Luna
const u = usageFrom(': ping\ndata: {"choices":[{"delta":{"content":"a"}}]}\n\ndata: {"choices":[],"usage":{"prompt_tokens":13,"completion_tokens":7,"cost":0.0000048}}\n\ndata: [DONE]\n');
assert.deepEqual(u, { prompt_tokens: 13, completion_tokens: 7, cost_usd: 0.0000048, failed: false });
console.log('ALL PASSED');
