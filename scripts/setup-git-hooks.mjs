#!/usr/bin/env node
// Runs after `npm install` (the prepare script). Does nothing where there is no git, such as EAS.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

if (existsSync('.git')) {
  spawnSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'inherit' });
}
