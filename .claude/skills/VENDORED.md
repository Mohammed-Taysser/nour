# Vendored skills

Matt Pocock's engineering skills are copied here unchanged, so every clone has them.

| Field | Value |
| --- | --- |
| Source | <https://github.com/mattpocock/skills> |
| Licence | MIT ([copy](LICENSE-mattpocock-skills.txt)) |
| Commit | `4ae2317ddb22b046e26455e4f9c9b3aaaf62212d` (2026-10-31) |
| Hashes | [vendored.json](vendored.json) |

## Rules

- Never edit these files. Nour's own rules are in [AGENTS.md](../../AGENTS.md) and [docs/agents/](../../docs/agents/), and they win when the two disagree.
- `npm run agents:check` fails if a file changed.

## Updating

1. Get the new commit in a folder outside this repository.
2. Read every changed file. Look for steps that commit, push, or run scripts on their own.
3. Replace the folders and regenerate `vendored.json`.
4. Update this page and run `npm run agents:check`.
