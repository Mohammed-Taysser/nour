#!/usr/bin/env node
// Nour PreToolUse guard for file-writing tools.
//   DENY - generated files, raw Quran data, fonts, databases and the lockfile
//   DENY - focused or skipped tests
//   ASK  - checker config, agent settings and hooks, vendored skills
// Exit 2 = deny. JSON "ask" = the owner confirms. Exit 0 = allow.

import { readFileSync } from 'node:fs';
import path from 'node:path';

const input = readInput();
const toolInput = input?.tool_input ?? {};
const filePath = String(toolInput.file_path ?? toolInput.notebook_path ?? '');

function readInput() {
  try {
    return JSON.parse(readFileSync(0, 'utf8') || '{}');
  } catch {
    return {};
  }
}

function deny(reason) {
  process.stderr.write(`Blocked by .claude/hooks/guard-edits.mjs: ${reason}\n`);
  process.exit(2);
}

function ask(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'ask',
        permissionDecisionReason: reason,
      },
    }),
  );
  process.exit(0);
}

function vendoredSkillNames() {
  try {
    const manifest = readFileSync(path.join(root, '.claude/skills/vendored.json'), 'utf8');

    return Object.keys(JSON.parse(manifest).skills ?? {});
  } catch {
    return [];
  }
}

if (!filePath) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const relativePath = path
  .relative(root, path.resolve(root, filePath))
  .split(path.sep)
  .join('/');

if (relativePath.startsWith('..')) process.exit(0);

const fileName = path.posix.basename(relativePath);
const newText = [
  toolInput.content,
  toolInput.new_string,
  toolInput.new_source,
  ...(Array.isArray(toolInput.edits) ? toolInput.edits.map((edit) => edit?.new_string) : []),
]
  .filter((text) => typeof text === 'string')
  .join('\n');

if (/\.generated\.ts$/.test(fileName) || relativePath === 'src/uniwind-types.d.ts') {
  deny(`${relativePath} is generated. Change its source, then run the script that writes it.`);
}

if (/^data\/raw\//.test(relativePath) || /\.(db|ttf|otf|woff2?)$/i.test(fileName)) {
  deny(`${relativePath} is Quran data or a font. Never edit it by hand (.claude/rules/quran-data.md).`);
}

if (relativePath === 'data/sources.json') {
  deny('data/sources.json holds the source hashes. Only `npm run data:fetch` writes it.');
}

if (/^(package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$/.test(fileName)) {
  deny(`do not hand-edit ${fileName}; use npm or \`npx expo install\`.`);
}

const FOCUSED_TEST =
  /\b(?:it|test|describe)\s*\.\s*(?:only|skip)\s*\(|\b(?:xit|xdescribe|xtest|fit|fdescribe)\s*\(/;

if (/\.(test|spec)\.[cm]?[jt]sx?$/.test(fileName) && FOCUSED_TEST.test(newText)) {
  deny(`do not add .only, .skip or xit to ${relativePath}. Fix the test or the code.`);
}

const skillName = relativePath.match(/^\.claude\/skills\/([^/]+)\//)?.[1];

if (skillName && vendoredSkillNames().includes(skillName)) {
  ask(`${relativePath} is a vendored skill. Nour's overrides go in AGENTS.md or docs/agents/.`);
}

const CHECKER = /^(eslint\.config\.[cm]?[jt]s|tsconfig(\..+)?\.json|jest\.config\.[cm]?[jt]s|commit-rules\.mjs|check-agent-setup\.mjs|check-commit-message\.mjs)$/;

if (
  CHECKER.test(fileName) ||
  /^(\.github\/workflows|\.githooks|\.claude\/hooks)\//.test(relativePath) ||
  relativePath === '.claude/settings.json'
) {
  ask(`${relativePath} configures a checker or the agent guards. Fix the code, not the checker.`);
}

process.exit(0);
