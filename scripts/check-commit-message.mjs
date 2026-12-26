#!/usr/bin/env node
// git commit-msg hook: one Conventional Commits line, no body, no AI attribution.
import { readFileSync } from 'node:fs';

import { AI_ATTRIBUTION, COMMIT_TYPES, MAX_HEADER_LENGTH } from './commit-rules.mjs';

const HEADER = new RegExp(`^(${COMMIT_TYPES.join('|')})(\\([a-z0-9][a-z0-9-]*\\))?!?: \\S.*$`);

const raw = readFileSync(process.argv[2], 'utf8').split(/^# -+ >8 -+$/m)[0];
const lines = raw
  .split(/\r?\n/)
  .filter((line) => line.trim() !== '' && !line.startsWith('#'));
const header = lines[0] ?? '';

// Messages git writes itself.
if (/^(Merge|Revert|fixup!|squash!) ?/.test(header)) process.exit(0);

const problems = [];

if (!HEADER.test(header)) {
  problems.push(`Use "type(scope): summary". Types: ${COMMIT_TYPES.join(', ')}.`);
}

if (header.length > MAX_HEADER_LENGTH) {
  problems.push(`The message is ${header.length} characters. The limit is ${MAX_HEADER_LENGTH}.`);
}

if (lines.length > 1) problems.push('Use one line only, with no body and no trailers.');

if (AI_ATTRIBUTION.test(raw)) problems.push('Remove the AI attribution.');

if (problems.length > 0) {
  console.error(`Commit message rejected: "${header}"\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
