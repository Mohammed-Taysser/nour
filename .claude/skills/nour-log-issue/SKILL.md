---
name: nour-log-issue
description: Record a non-obvious problem met while building or running Nour in docs/dev/known-issues.md, so nobody loses time on it again. Use when tooling, a platform, a library or a hidden cause cost time.
argument-hint: "[short title]"
---

# Log a problem

**Goal:** someone with the same symptom finds the cause and the fix in one search.

Search [known-issues](../../../docs/dev/known-issues.md) first, and update an existing entry instead of adding a second one. New entries go at the top:

```markdown
### YYYY-MM-DD: short title

- **Symptom:** what you saw, with the exact error, phone and versions
- **Cause:** why it happens, or "not confirmed" and the best guess
- **Fix:** what to do now
- **Prevention:** the test, rule or hook that stops it, or "none yet"
```

## Gotchas

- This file is for problems already met. Work to be done is a GitHub issue.
- The repository is public. Leave out secrets, personal data and private paths.
- If nothing prevents a repeat, propose a test or a rule.
