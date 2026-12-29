# Test report (what was really run)
| Test | Result |
|---|---|
| `ruoxi` edge function TypeScript syntax (esbuild) | pass |
| Embedding works in edge runtime (`gte-small`, 384 dims) | pass (earlier temp function, since removed) |
| Memory isolation at DB level: user A sees only own row, 0 of B's, cannot insert directly, cannot delete B's row (RLS, run in a rolled-back transaction with temporary grants) | pass |
| Table grants: `authenticated` has no direct grants on memory tables | verified |
| Memory panel UI (list, add, delete) against a mocked API, Playwright | pass, no page errors |
| `ruoxi` v4 deployed with recall and learn | deployed |
| Memory recall/learn end to end with a real signed-in user and real LLM | **NOT tested**: the sandbox cannot call Supabase and cannot hold a user JWT |
| `ruoxi-memory` actions with a real JWT | **NOT tested** (same reason) |
| Similarity thresholds on real Hinglish data | **NOT tested** (one pair only) |
| Acceptance TEST 1 (preference recalled in new session) | not yet verified; please try: say "I prefer short Hinglish answers", open a new chat, ask something |
| Acceptance TESTS 3-10 (agents, browser, knowledge, strict free mode, resume, approvals) | not implemented |
| Automated test suite in repo | none added (tests above were ad-hoc scripts) |
