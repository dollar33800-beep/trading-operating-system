# Database migrations

## `ruoxi_long_term_memory` (applied to project cstjossqfapqituscmcz)
- `create extension vector with schema extensions`
- `public.ai_memories(id uuid pk, user_id -> auth.users on delete cascade, category (9 allowed values), content 3..400 chars, embedding extensions.vector(384), importance 1..5, source_conversation -> ai_conversations on delete set null, created_at, updated_at)`; indexes: `(user_id, created_at desc)` and hnsw cosine on `embedding`.
- `public.ai_memory_events(id bigint identity, user_id, memory_id, op, detail jsonb, created_at)`
- `public.ai_memory_settings(user_id pk, enabled default true, updated_at)`
- RLS on all three. Select-own on all; delete-own on `ai_memories`. No write policies: writes only through edge functions using the service role.
- `public.match_ai_memories(p_user, p_embedding, p_k)`: SECURITY INVOKER, execute granted only to `service_role`.
- The `authenticated` and `anon` roles have no table grants, so the browser cannot query these tables directly at all; it must go through the edge function.

## Rollback
```sql
drop function if exists public.match_ai_memories(uuid, extensions.vector, int);
drop table if exists public.ai_memory_events, public.ai_memory_settings, public.ai_memories;
```
Backup before rolling back: use the `export` action per user, or `pg_dump -t public.ai_memories`.
