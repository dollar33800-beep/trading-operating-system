# Installation
No install step: static site plus Supabase.
- Run locally: `cd trading-operating-system && python3 -m http.server 8766` then open http://localhost:8766
- Deploy site: `git push origin main` (GitHub Pages).
- Deploy edge functions: Supabase dashboard or `supabase functions deploy ruoxi ruoxi-memory --no-verify-jwt` (functions verify the JWT themselves).
- Apply DB changes: see RUOXI_DATABASE_MIGRATIONS.md.
