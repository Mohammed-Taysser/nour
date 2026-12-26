---
paths:
  - "docs/**"
  - "README.md"
  - "AGENTS.md"
---

# Docs

- A change updates its docs in the same commit series. If code and docs disagree, stop and raise it.
- `AGENTS.md` is the only instruction file, at most 150 lines. `CLAUDE.md` only imports it.
- The sources table in the README is generated. Run `npm run docs:sources`.
- When a finding in `docs/review.md` is fixed, mark its status there and close its issue.
- Problems that cost time go in `docs/dev/known-issues.md`. Tasks go in GitHub issues, not in docs.
- `docs/research/` holds findings behind a decision that is still open. It names its sources and dates.
- Every relative link must work (`npm run agents:check`).
- Write short, plain sentences.
