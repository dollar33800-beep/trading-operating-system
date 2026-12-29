# Deployment and continuation checklist
Current: GitHub Pages + Supabase free tier. Cost 0. GPU not needed. No paid service required.

## Not done (needs a persistent Python host, none available free from this session)
1. Python agent service (FastAPI) with LangGraph, task states PENDING/PLANNING/RUNNING/WAITING_FOR_APPROVAL/COMPLETED/FAILED/CANCELLED, step/time/recursion limits.
2. Browser Use with local Chromium in a container, private-IP/localhost/metadata blocking, approval before sensitive actions.
3. Tables: `agent_tasks`, `task_logs`, `approvals`, `knowledge_docs`, `research_sources` with RLS.
4. Cognee behind an adapter, only if Postgres/pgvector cannot cover the need.
5. STRICT_FREE_MODE flag in the `ruoxi` gateway: provider table gets a `is_free` column, requests to non-free providers are blocked.
6. Frontend panels for tasks, approvals, usage.
Possible free hosts exist (own PC, an always-free VM tier), but availability and limits must be checked before relying on one.
