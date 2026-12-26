#!/usr/bin/env node
// Every local check, side by side (`npm run verify`). Also the git pre-push hook.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

const CHECKS = [
  ['types', 'node_modules/typescript/bin/tsc', ['--noEmit']],
  ['lint', 'node_modules/eslint/bin/eslint.js', ['src', 'scripts']],
  ['tests', 'node_modules/jest/bin/jest.js', ['--maxWorkers=2']],
  ['translations', 'node_modules/tsx/dist/cli.mjs', ['scripts/check-i18n.ts']],
  ['agent setup', 'scripts/check-agent-setup.mjs', []],
];

function runCheck([name, cli, args]) {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const child = spawn(process.execPath, [cli, ...args]);
    let output = '';

    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('close', (code) =>
      resolve({ name, passed: code === 0, seconds: (Date.now() - startedAt) / 1000, output }),
    );
  });
}

// Without the built database the search tests are skipped, so a pass would prove too little.
if (!existsSync('assets/db/quran.db')) {
  console.error('assets/db/quran.db is missing. Run `npm run data:fetch` and `npm run data:build`.');
  process.exit(1);
}

const results = await Promise.all(CHECKS.map(runCheck));

for (const { name, passed, seconds, output } of results) {
  console.log(`${passed ? 'ok  ' : 'FAIL'} ${name} (${seconds.toFixed(1)} s)`);

  if (!passed) console.log(output);
}

process.exit(results.every((result) => result.passed) ? 0 : 1);
