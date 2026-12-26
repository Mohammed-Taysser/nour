---
name: nour-fix-bug
description: Fix a Nour bug such as a wrong page, lost khatmah progress, crash, broken screen or slow reader. Reproduce it with a failing test first, then fix the cause. Use whenever the user reports something broken.
argument-hint: "[symptom or failing test]"
---

# Fix a bug

**Goal:** a test fails before the fix and passes after it, and every other check still passes.

Use `/diagnosing-bugs` for the investigation.

## Steps

1. Search [known-issues](../../../docs/dev/known-issues.md), [review](../../../docs/review.md) and the open GitHub issues.
2. Reproduce it. Note the phone, system version, language and theme.
3. Write a failing test at the lowest level that shows it: pure logic, then `node:sqlite`, then the component.
4. Fix the cause, not the symptom.
5. Run `nour-verify`.
6. If the cause was not obvious, use `nour-log-issue`.
7. Propose a `fix(scope): …` commit and stop.

## Gotchas

- If Quran text looks wrong, stop. Compare it with the source data and ask before changing anything.
- Khatmah bugs often depend on the date. Pass the date into the code instead of waiting for midnight.
- The React Compiler can treat `value!.prop` inside a closure as never null. Read the value into a plain variable first.
- A bug seen only in the web preview may not exist on phones.
