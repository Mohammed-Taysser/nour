#!/usr/bin/env node
// Checks the agent setup: instruction files, agents, settings, skills and links.
// Run with `npm run agents:check`. Exit 1 on any problem.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX_AGENTS_LINES = 150;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];

const exists = (file) => existsSync(path.join(root, file));
const read = (file) => readFileSync(path.join(root, file), 'utf8');

function listFiles(dir) {
  if (!exists(dir)) return [];

  return readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const file = `${dir}/${entry.name}`;

    if (entry.isSymbolicLink()) errors.push(`Symlink not allowed: ${file}`);

    return entry.isDirectory() ? listFiles(file) : [file];
  });
}

function frontmatter(text) {
  const block = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';

  return Object.fromEntries(
    [...block.matchAll(/^([A-Za-z_-]+):\s*(.*)$/gm)].map((match) => [match[1], match[2]]),
  );
}

function checkInstructions() {
  const lineCount = read('AGENTS.md').split('\n').length;

  if (lineCount > MAX_AGENTS_LINES) {
    errors.push(`AGENTS.md has ${lineCount} lines (max ${MAX_AGENTS_LINES}).`);
  }

  if (read('CLAUDE.md').trim() !== '@AGENTS.md') {
    errors.push('CLAUDE.md must contain only "@AGENTS.md". Put instructions in AGENTS.md.');
  }
}

function checkAgents() {
  for (const file of listFiles('.claude/agents')) {
    const fields = frontmatter(read(file));

    if (fields.model !== 'sonnet') errors.push(`${file}: model must be sonnet.`);

    for (const key of ['name', 'description', 'tools']) {
      if (!fields[key]) errors.push(`${file}: missing "${key}".`);
    }
  }
}

function checkSettings() {
  const settings = JSON.parse(read('.claude/settings.json'));

  if (settings.attribution?.commit !== '' || settings.attribution?.pr !== '') {
    errors.push('settings.json: attribution must be off.');
  }

  const hooks = JSON.stringify(settings.hooks ?? {}).match(/\.claude\/hooks\/[\w.-]+\.mjs/g) ?? [];

  for (const hook of ['guard-bash', 'guard-edits', 'verify-on-stop']) {
    if (!hooks.includes(`.claude/hooks/${hook}.mjs`)) errors.push(`settings.json: ${hook} is not wired.`);
  }

  for (const hook of hooks) if (!exists(hook)) errors.push(`settings.json: ${hook} is missing.`);
}

function checkVendoredSkill(name, expected) {
  const dir = `.claude/skills/${name}`;
  const actual = listFiles(dir).map((file) => file.slice(dir.length + 1));

  for (const file of actual) if (!(file in expected)) errors.push(`${dir}: unexpected ${file}.`);

  for (const [file, sha] of Object.entries(expected)) {
    const hash = actual.includes(file)
      ? createHash('sha256').update(readFileSync(path.join(root, dir, file))).digest('hex')
      : null;

    if (hash !== sha) errors.push(`${dir}/${file} is missing or was edited (VENDORED.md).`);
  }
}

function checkSkills() {
  const vendored = JSON.parse(read('.claude/skills/vendored.json')).skills;
  const names = readdirSync(path.join(root, '.claude/skills'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

  for (const [name, { files }] of Object.entries(vendored)) checkVendoredSkill(name, files);

  for (const name of names.filter((skill) => !(skill in vendored))) {
    const text = read(`.claude/skills/${name}/SKILL.md`);

    if (!name.startsWith('nour-')) errors.push(`Skill ${name}: use the "nour-" prefix.`);

    if (!frontmatter(text).description) errors.push(`Skill ${name}: missing description.`);

    if (!/^## Gotchas\b/m.test(text)) errors.push(`Skill ${name}: missing a Gotchas section.`);
  }
}

function checkLinks() {
  const files = [
    'README.md',
    'AGENTS.md',
    '.claude/skills/VENDORED.md',
    ...['docs', '.claude/rules', '.claude/agents'].flatMap(listFiles),
    ...listFiles('.claude/skills').filter((file) => file.startsWith('.claude/skills/nour-')),
  ].filter((file) => file.endsWith('.md'));

  for (const file of files) {
    const text = read(file)
      .replace(/```[\s\S]*?```/g, '')
      .replace(/`[^`\n]*`/g, '');

    for (const [, link] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = link.split('#')[0];

      if (!target || /^(https?:|mailto:)/.test(target)) continue;

      if (!existsSync(path.resolve(root, path.dirname(file), decodeURI(target)))) {
        errors.push(`Broken link in ${file}: ${link}`);
      }
    }
  }
}

for (const check of [checkInstructions, checkAgents, checkSettings, checkSkills, checkLinks]) {
  try {
    check();
  } catch (error) {
    errors.push(`${check.name}: ${error.message}`);
  }
}

console.log(errors.length ? errors.map((error) => `FAIL ${error}`).join('\n') : 'Agent setup OK.');
process.exit(errors.length ? 1 : 0);
