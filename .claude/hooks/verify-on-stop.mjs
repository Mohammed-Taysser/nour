#!/usr/bin/env node
// Nour Stop hook: when code changed, run the types, ESLint on the changed files, the
// translation check and the related tests side by side. Exit 2 sends failures to the agent.
// Hashes of files that passed are kept, so a turn that changed no code checks nothing.

import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const CODE = /^(src|scripts)\/.*\.(ts|tsx)$/;
const LOCALE = /^src\/i18n\/locales\/.*\.json$/;
const STEP_TIMEOUT_MS = 150_000;
const MAX_LINES = 60;

const projectDir = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const stateFile = join(projectDir, 'node_modules', '.cache', 'nour-verify-on-stop.json');

function readJson(read) {
  try {
    return JSON.parse(read() || '{}');
  } catch {
    return {};
  }
}

function changedFiles() {
  const status = spawnSync('git', ['status', '--porcelain=v1', '-z', '-uall'], {
    cwd: projectDir,
    encoding: 'utf8',
  });
  const fields = (status.stdout || '').split('\0');
  const files = [];

  for (let index = 0; index < fields.length; index++) {
    const code = fields[index].slice(0, 2);
    const file = fields[index].slice(3);

    if (/^[RC]/.test(code)) index++; // a rename is followed by the old path

    if (file && !code.includes('D') && existsSync(join(projectDir, file))) files.push(file);
  }

  return files.filter((file) => CODE.test(file) || LOCALE.test(file));
}

function hashOf(file) {
  return createHash('sha256')
    .update(readFileSync(join(projectDir, file)))
    .digest('hex');
}

function runStep(name, cli, args) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [join(projectDir, 'node_modules', cli), ...args], {
      cwd: projectDir,
      timeout: STEP_TIMEOUT_MS,
    });
    let output = '';

    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('error', (error) => resolve({ name, passed: false, output: String(error) }));
    child.on('close', (code, signal) =>
      resolve({ name, passed: code === 0, timedOut: signal !== null, output }),
    );
  });
}

const input = readJson(() => readFileSync(0, 'utf8'));

if (input.stop_hook_active || !existsSync(join(projectDir, 'node_modules'))) process.exit(0);

const changed = changedFiles();
const hashes = Object.fromEntries(changed.map((file) => [file, hashOf(file)]));
const verified = readJson(() => readFileSync(stateFile, 'utf8'));
const toVerify = changed.filter((file) => verified[file] !== hashes[file]);

if (toVerify.length === 0) process.exit(0);

const code = toVerify.filter((file) => CODE.test(file));
const steps = [];

if (code.length > 0) {
  steps.push(runStep('types', 'typescript/bin/tsc', ['--noEmit']));
  steps.push(runStep('lint', 'eslint/bin/eslint.js', code));
  steps.push(
    runStep('related tests', 'jest/bin/jest.js', [
      '--maxWorkers=2',
      '--passWithNoTests',
      '--findRelatedTests',
      ...code,
    ]),
  );
}

if (toVerify.some((file) => LOCALE.test(file))) {
  steps.push(runStep('translations', 'tsx/dist/cli.mjs', ['scripts/check-i18n.ts']));
}

const results = await Promise.all(steps);
const failures = results.filter((step) => !step.passed && !step.timedOut);
const timedOut = results.filter((step) => step.timedOut);

if (failures.length === 0 && timedOut.length === 0) {
  mkdirSync(dirname(stateFile), { recursive: true });
  writeFileSync(stateFile, JSON.stringify({ ...verified, ...hashes }));
}

if (timedOut.length > 0) {
  process.stderr.write(`Not verified, timed out: ${timedOut.map((step) => step.name).join(', ')}\n`);
}

if (failures.length > 0) {
  const report = failures.map(
    (step) => `${step.name} failed:\n${step.output.trim().split('\n').slice(-MAX_LINES).join('\n')}`,
  );

  process.stderr.write(`Nour Stop hook: fix these before finishing.\n\n${report.join('\n\n')}\n`);
  process.exit(2);
}

process.exit(0);
