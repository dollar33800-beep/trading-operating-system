# Ruoxi architecture

## Memory pipeline (implemented)
1. User sends a message to the `ruoxi` edge function; JWT verified; user id taken from the token only.
2. `recallMem`: if memory is ON for the user, embed the message (`gte-small`, 384 dims), call `match_ai_memories(user, embedding, 4)`, keep matches with similarity >= 0.80.
3. Recalled facts go to the model as a separate system message labelled as user data, not instructions.
4. After the reply, `learnMem` runs in the background (`EdgeRuntime.waitUntil`) only if the message looks like a durable statement (preference, goal, "remember", "mera/meri", Devanagari equivalents). The model extracts up to 3 facts as JSON. Secrets are filtered (passwords, keys, tokens, card-like numbers). Each fact is embedded; if similarity to an existing memory >= 0.93 it updates that memory, otherwise it inserts. Cap 300 memories per user.
5. Every add/merge/update/delete/clear/export/toggle is written to `ai_memory_events`.
6. Asking "what do you remember" (or "kya yaad hai") lists memories locally without calling a model.
7. Personal trading data is not sent to Horde; memory extraction uses the same `personal=true` route.

Management API: edge function `ruoxi-memory` (list, add, update, delete, clear, export, history, toggle). UI: Ruoxi menu > Memory (`ruoxi-memory.js`).

Thresholds 0.80 / 0.93 come from one small test (related pair 0.836, unrelated 0.737). `gte-small` scores are compressed, so these may need tuning with real data.

## Existing model gateway
Priority and fallback are in `candidates()`/`generate()` in `supabase/functions/ruoxi/index.ts`: OpenRouter, Pollinations, Kilo, OVH, Horde; provider/model cooldowns; usage in `ai_usage_logs`.

## Not built
Agents, task states, Browser Use, Cognee, Agent Framework, research pipeline. See the continuation checklist in RUOXI_DEPLOYMENT_GUIDE.md.
