# Dependency register
Verification status is honest: the Python projects below were NOT installed or verified in this session (they cannot run on the current hosting). Versions and licenses were not checked, so they are left blank rather than guessed.

| Project | Repo | Installed | Version | License | Purpose | Infra needed | Status |
|---|---|---|---|---|---|---|---|
| Supabase pgvector | built into Supabase | yes (extension) | as provided by Supabase | n/a | vector search for memory | none extra | in use, tested via SQL |
| gte-small embeddings | Supabase Edge runtime built-in (`Supabase.ai.Session`) | yes | n/a | not checked | free CPU embeddings, 384 dims | none | tested (384 dims returned) |
| Mem0 | github.com/mem0ai/mem0 | no | - | not verified | memory | Python host | replaced by TS-native memory |
| LangGraph | github.com/langchain-ai/langgraph | no | - | not verified | orchestration | Python host | not implemented |
| Browser Use | github.com/browser-use/browser-use | no | - | not verified | browser automation | Python + Chromium host | not implemented |
| Cognee | github.com/topoteretes/cognee | no | - | not verified | knowledge graph | Python host | not implemented |
| Microsoft Agent Framework | github.com/microsoft/agent-framework | no | - | not verified | multi-agent | Python/.NET host | not implemented |
| LiteLLM | github.com/BerriAI/litellm | no | - | not verified | model gateway | Python host | existing TS gateway used |
