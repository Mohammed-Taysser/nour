#!/usr/bin/env node
// Nour PreToolUse guard for the Bash tool.
// Enforces AGENTS.md git rules so they cannot be broken by accident:
//   - never bypass git hooks (--no-verify, -n on commit, core.hooksPath)
//   - never force-push
//   - commit messages: exactly one line, Conventional Commits, no AI attribution
// Exit 2 blocks the call and shows stderr to the agent. Exit 0 allows it.
// Pure Node (no deps) so it runs the same on Windows and Linux.

import { readFileSync } from 'node:fs';
import {
  AI_ATTRIBUTION as ATTRIBUTION,
  COMMIT_TYPES as TYPES,
  MAX_HEADER_LENGTH as MAX_HEADER,
} from '../../scripts/commit-rules.mjs';
import { tokenize } from './shell-tokenizer.mjs';

const HEADER = new RegExp(`^(${TYPES.join('|')})(\\([a-z0-9][a-z0-9-]*\\))?!?: \\S.*$`);

const GIT_GLOBAL_OPTIONS_WITH_VALUE = ['-C', '-c', '--git-dir', '--work-tree', '--namespace'];

const input = readInput();
const command = String(input?.tool_input?.command ?? '');
const problems = [];

const { segments, flags } = tokenize(command);

function readInput() {
  try {
    const raw = readFileSync(0, 'utf8');

    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

// Returns { sub, args, globals } for a git invocation, or null.
function parseGit(tokens) {
  const gitIndex = tokens.findIndex((token) => token === 'git' || /[\\/]git(\.exe)?$/i.test(token));

  if (gitIndex === -1) return null;

  const globals = [];
  let i = gitIndex + 1;

  while (i < tokens.length) {
    const t = tokens[i];

    if (GIT_GLOBAL_OPTIONS_WITH_VALUE.includes(t)) {
      globals.push(t, tokens[i + 1] ?? '');
      i += 2;
      continue;
    }

    if (t.startsWith('-')) {
      globals.push(t);
      i++;
      continue;
    }

    break;
  }

  return { sub: tokens[i] ?? '', args: tokens.slice(i + 1), globals };
}

function isMessageFileOrTemplate(arg) {
  return (
    arg === '-F' ||
    arg === '--file' ||
    arg.startsWith('--file=') ||
    arg === '-t' ||
    arg === '--template' ||
    arg.startsWith('--template=')
  );
}

// Short-flag cluster, e.g. -am, -nm, -m"msg". Returns the index of the last argument used.
function readShortFlagCluster(args, index, { state, problems }) {
  const letters = args[index].slice(1);
  const messageFlagPosition = letters.indexOf('m');
  const head = messageFlagPosition === -1 ? letters : letters.slice(0, messageFlagPosition);

  if (head.includes('n')) problems.push('`git commit -n` (no-verify) bypasses hooks.');

  if (messageFlagPosition === -1) return index;

  const attached = letters.slice(messageFlagPosition + 1);

  if (attached.length) {
    state.messages.push(attached);

    return index;
  }

  state.messages.push(args[index + 1] ?? '');

  return index + 1;
}

// Reads one commit argument. Returns the index of the last argument used.
function readCommitArg(args, index, { state, problems }) {
  const arg = args[index];

  if (arg === '--no-verify') {
    problems.push('`git commit --no-verify` bypasses hooks.');

    return index;
  }

  if (arg === '-m' || arg === '--message') {
    state.messages.push(args[index + 1] ?? '');

    return index + 1;
  }

  if (arg.startsWith('--message=')) {
    state.messages.push(arg.slice('--message='.length));

    return index;
  }

  if (isMessageFileOrTemplate(arg)) {
    problems.push(
      'Commit messages must be passed with a single `-m "type(scope): summary"`, not a file or template.',
    );

    return index;
  }

  if (arg === '--no-edit') {
    state.noEdit = true;

    return index;
  }

  if (/^-[a-zA-Z]+/.test(arg) && !arg.startsWith('--')) {
    return readShortFlagCluster(args, index, { state, problems });
  }

  return index;
}

function checkCommitMessage(message, problems) {
  if (ATTRIBUTION.test(message))
    problems.push(
      'No AI attribution (Co-Authored-By, "Generated with", 🤖) in commit messages. See AGENTS.md, Git.',
    );

  if (/\r|\n/.test(message))
    problems.push('Commit message must be a single line (no body, no trailers).');

  const header = message.split(/\r?\n/)[0];

  if (!HEADER.test(header)) {
    problems.push(
      `Commit message "${header}" is not Conventional Commits. Use: ${TYPES.join('|')}(scope): summary`,
    );
  }

  if (header.length > MAX_HEADER)
    problems.push(`Commit message is ${header.length} chars; keep it ≤ ${MAX_HEADER}.`);
}

function checkCommit(args, flags, problems) {
  const state = { messages: [], noEdit: false };

  for (let i = 0; i < args.length; i++) {
    i = readCommitArg(args, i, { state, problems });
  }

  if (flags.heredoc || flags.subst) {
    problems.push(
      'Do not build commit messages with heredocs or command substitution; use one `-m "type(scope): summary"`.',
    );
  }

  if (state.messages.length === 0 && !state.noEdit) {
    problems.push('Commit needs exactly one `-m "type(scope): summary"` (no editor, no body).');
  }

  if (state.messages.length > 1)
    problems.push(
      'Use exactly one `-m`. Each extra -m adds a body paragraph; Nour commits are a single line.',
    );

  for (const message of state.messages) checkCommitMessage(message, problems);
}

function checkPush(args, problems) {
  for (const arg of args) {
    if (
      arg === '-f' ||
      arg === '--force' ||
      arg.startsWith('--force-with-lease') ||
      arg === '--force-if-includes' ||
      /^-[a-zA-Z]*f[a-zA-Z]*$/.test(arg)
    ) {
      problems.push('Force-push is not allowed. Ask the owner.');
      break;
    }

    if (/^\+[^\s]+/.test(arg)) {
      problems.push(`Force refspec "${arg}" is not allowed.`);
      break;
    }

    if (arg === '--no-verify') {
      problems.push('`git push --no-verify` bypasses hooks.');
      break;
    }
  }
}

function readFileOrEmpty(path) {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return '';
  }
}

// The title or body text an argument of `gh pr create/edit` carries, or null for any other argument.
function readGhTextOption(args, index) {
  const arg = args[index];

  if (['--title', '-t', '--body', '-b'].includes(arg)) return args[index + 1] ?? '';

  if (/^--(title|body)=/.test(arg)) return arg.slice(arg.indexOf('=') + 1);

  if (arg === '--body-file' || arg === '-F') return readFileOrEmpty(args[index + 1] ?? '');

  return null;
}

// gh pr create/edit: title and body must not carry AI attribution.
function checkGhPr(tokens, problems) {
  const ghIndex = tokens.findIndex((token) => token === 'gh' || /[\\/]gh(\.exe)?$/i.test(token));

  if (
    ghIndex === -1 ||
    tokens[ghIndex + 1] !== 'pr' ||
    !['create', 'edit'].includes(tokens[ghIndex + 2])
  )
    return;

  const ghArguments = tokens.slice(ghIndex + 3);

  for (let index = 0; index < ghArguments.length; index++) {
    const text = readGhTextOption(ghArguments, index);

    if (text !== null && ATTRIBUTION.test(text)) {
      problems.push(
        'No AI attribution (Co-Authored-By, "Generated with", 🤖) in PR titles or bodies. See AGENTS.md, Git.',
      );

      return;
    }
  }
}

for (const tokens of segments) {
  checkGhPr(tokens, problems);
  const git = parseGit(tokens);

  if (!git) continue;

  for (let index = 0; index < git.globals.length; index++) {
    if (git.globals[index] === '-c' && /^core\.hookspath=/i.test(git.globals[index + 1] ?? '')) {
      problems.push('Overriding core.hooksPath bypasses Nour git hooks.');
    }
  }

  if (git.sub === 'commit') checkCommit(git.args, flags, problems);

  if (git.sub === 'push') checkPush(git.args, problems);

  if (git.args.includes('--no-verify') && git.sub !== 'commit' && git.sub !== 'push') {
    problems.push(`\`git ${git.sub} --no-verify\` bypasses hooks.`);
  }
}

if (problems.length) {
  process.stderr.write(
    'Blocked by .claude/hooks/guard-bash.mjs (Nour AGENTS.md rules):\n- ' +
      [...new Set(problems)].join('\n- ') +
      '\nCommits happen only when the owner asks, after verification, via the nour-commit skill.\n',
  );
  process.exit(2);
}

process.exit(0);
