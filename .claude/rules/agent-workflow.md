# Agent workflow (always loaded)

- **Ask, don't guess.** Raise anything unclear with the AskUserQuestion tool before acting. Subagents can't ask, so they return their questions.
- **Plan before code** for anything beyond a small edit. Work on one issue per session, in slices that work from the database to the screen.
- **Missing features become issues.** If you notice something outside the task, propose an issue. Don't build it.
- **Verify before claiming.** Run `nour-verify` and show what ran. Never report a pass you didn't see.
- **Commit only when the owner asks**, with `nour-commit`.
- **Keep the context lean.** Send broad searches to subagents and keep the conclusion.
- **Search [known-issues](../../docs/dev/known-issues.md) before debugging.** Log new problems that cost time with `nour-log-issue`.
- **After a poor fix, start again** instead of piling corrections on top.
- **Finish what you migrate.** Don't leave a pattern half old and half new.
- **The repository is public.** Never write secrets, personal data or private notes into files, issues or commits.
