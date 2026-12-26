---
name: nour-commit
description: Commit the current Nour changes as a few focused, single-line Conventional Commits, one per category, after the checks pass and the owner approves the grouping. Use only when the owner asks for a commit.
argument-hint: "[optional: scope hint]"
---

# Commit by category

**Goal:** the working tree becomes a short series of commits, one per reason to change, that the owner approved.

## Steps

1. **Verify.** Run `nour-verify`. If anything fails, stop and report it.
2. **Read everything:** `git status`, `git diff`, `git diff --staged` and untracked files. Ask about anything you don't recognise.
3. **Group by category.** Tests go with the code they prove. Common scopes: `mushaf`, `khatmah`, `search`, `share`, `bookmarks`, `data`, `ui`, `i18n`, `agents`.
4. **Ask once** with AskUserQuestion. Put the numbered list in the question: the message, the files and a short reason. If the owner already approved the grouping, go on.
5. **Commit each group.** Run `git add -- <exact paths>`, never `-A` or `.`. Check `git diff --staged --name-status`, then run `git commit -m "type(scope): summary"` as its own command.
6. Show `git log --oneline` and `git status`.

Pushing is a separate step that the owner confirms.

## Gotchas

- One `-m`, one line, at most 100 characters. No body, no trailers, no attribution.
- The repository is public. Check for secrets and private notes before staging.
- To close an issue, say so in the PR or on the issue, because commits have no body.
- If a hook fails, fix the cause. Never bypass it.
- Generated files that are tracked go with the change that produced them.
