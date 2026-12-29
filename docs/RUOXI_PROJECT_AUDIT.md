# Ruoxi project audit (2026-12-29)

## Existing architecture (inspected, not assumed)
- Frontend: one static `index.html` plus plain JS files (`ruoxi.js`, `ruoxi-voice.js`, `ruoxi-class.js`, `ruoxi-chart.js`, `ruoxi-memory.js`, `strategylab.js`, ...). No build step, no package.json. Hosted on GitHub Pages (static).
- Backend: Supabase only. Postgres with RLS, Edge Functions (Deno/TypeScript), pg_cron, pg_net, Auth. No Python server, no Docker, no Chromium, no GPU.
- Auth: Supabase Auth. Every edge function verifies the JWT with `auth.getUser(jwt)` and takes the user id only from it.
- AI gateway (already in `ruoxi` edge function): OpenRouter first, then Pollinations, Kilo, OVHcloud, AI Horde, with per-model cooldowns, health marking, usage logs (`ai_providers`, `ai_models`, `ai_usage_logs`). WebLLM runs in the browser. Rate limit 8/min and 300/day per user.
- Tools (read-only, per user): account, history, open positions, traders, strategy, news, market, profile. Ruoxi cannot place or change orders.
- Other Ruoxi parts: voice, live classroom, chart analyst, AI Auto-Optimizer, strategy governance.

## Existing database (public)
`ai_conversations`, `ai_messages`, `ai_models`, `ai_providers`, `ai_pending_actions`, `ai_tool_logs`, `ai_usage_logs`, `ai_audit_logs`, `ai_controls`, `ai_secrets` (RLS-locked, holds the OpenRouter key), `profiles`, `bi_admins`, strategy/trading/learning tables.

## Missing capabilities versus the request
| Item | Status |
|---|---|
| Long-term per-user memory | **Implemented this session** (see ARCHITECTURE) |
| LangGraph multi-agent orchestration, task states | Not implemented |
| Browser Use (real browser) | Not implemented |
| Cognee knowledge graph | Not implemented |
| Microsoft Agent Framework adapter | Not implemented |
| LiteLLM gateway | Not installed; the existing TypeScript gateway already does fallback, cooldown, health, usage |
| STRICT_FREE_MODE | Not implemented as a switch. All configured providers are free tiers, but this was not enforced in code |
| Research pipeline with citations | Not implemented |

## Compatibility risks / hosting limitation
LangGraph, Mem0, Browser Use, Cognee, Microsoft Agent Framework and LiteLLM are Python libraries. Browser Use needs Chromium. GitHub Pages is static and Supabase Edge Functions are short-lived Deno workers (no Python, no browser). They cannot run here. They need an always-on Python host (a VPS, home PC or similar). No free host was set up or verified from this session, and that is a real constraint, not something code can work around.

## Proposed integration
Keep the current stack. Build TypeScript-native equivalents where they fit in Edge Functions (done: memory). For the Python-only parts, add a separate Python service later behind the same `ruoxi` edge function, authenticated with the user JWT. See ARCHITECTURE and the continuation checklist.

## Costs
Current additions cost nothing: embeddings use Supabase's built-in `gte-small` (CPU, runs inside Edge Functions), vectors use the `pgvector` extension already available in Supabase. No GPU. No paid service is required.
