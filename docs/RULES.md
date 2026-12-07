\- Source of truth: docs/BACKEND\_SPEC.md including the v3 addendum (addendum wins on conflict). If silent, decide and record it in docs/DECISIONS.md.

\- Do ONLY the task given. No extra features.

\- Deterministic modules are written test-first.

\- MULTILINGUAL: every text-handling module has tests with English, Hindi (Devanagari), Telugu, Hinglish (Latin script) and emoji.

\- No mocked or hardcoded outputs in production code. Fakes live only under tests/.

\- Never weaken or delete a test to make it pass.

\- After ANY API change run `make openapi` and commit backend/openapi.json.

\- Commits: Conventional Commits, small, no trailers of any kind. Never commit secrets.

\- Before finishing run ruff, mypy, pytest and paste REAL output.

\- Report: files changed / commands + output / passed / failed or not done / deviations / risks.

