#!/usr/bin/env node
// agent-rails installer.
//
//   npx agent-rails init [target-dir] [--tools claude,copilot,cursor] [--force]
//
// Copies the runtime into <target>/.agent-rails and the adapter files for the
// selected tools. Existing files are never overwritten unless --force is passed.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PACKAGE_DIR = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const RUNTIME = path.join(PACKAGE_DIR, 'runtime');
const TEMPLATES = path.join(PACKAGE_DIR, 'templates');

// Which template files belong to which tool. "shared" is always installed.
const FILES = {
  shared: ['AGENTS.md', '.claude/skills'],
  claude: ['CLAUDE.md', '.claude/settings.json', '.claude/agents', '.mcp.json'],
  copilot: ['.github/hooks/agent-rails.json', '.github/agents', '.vscode/mcp.json'],
  cursor: ['.cursor/hooks.json', '.cursor/agents', '.cursor/mcp.json'],
};

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const options = { command, target: '.', tools: ['claude', 'copilot', 'cursor'], force: false };
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--force') options.force = true;
    else if (rest[i] === '--tools') options.tools = rest[++i].split(',').map((t) => t.trim());
    else options.target = rest[i];
  }
  return options;
}

/** Recursively lists files under a path (or the path itself if it is a file). */
function listFiles(absolute) {
  if (!fs.statSync(absolute).isDirectory()) return [absolute];
  return fs.readdirSync(absolute).flatMap((entry) => listFiles(path.join(absolute, entry)));
}

function copy(source, destination, force, report) {
  if (fs.existsSync(destination) && !force) {
    report.skipped.push(destination);
    return;
  }
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
  report.written.push(destination);
}

function ensureGitignore(target) {
  const file = path.join(target, '.gitignore');
  const line = '.agent-rails/.state/';
  const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (!current.includes(line)) fs.writeFileSync(file, `${current.trimEnd()}\n\n# agent-rails runtime state\n${line}\n`);
}

function init({ target, tools, force }) {
  const root = path.resolve(target);
  const unknown = tools.filter((t) => !FILES[t]);
  if (unknown.length) throw new Error(`Unknown tool(s): ${unknown.join(', ')}. Use claude, copilot or cursor.`);

  const report = { written: [], skipped: [] };

  // The runtime config is project policy: keep the user's copy on reinstall.
  for (const file of listFiles(RUNTIME)) {
    const relative = path.relative(RUNTIME, file);
    const isConfig = relative === 'rails.config.json';
    copy(file, path.join(root, '.agent-rails', relative), force && !isConfig, report);
  }

  for (const group of ['shared', ...tools]) {
    for (const entry of FILES[group]) {
      for (const file of listFiles(path.join(TEMPLATES, entry))) {
        copy(file, path.join(root, path.relative(TEMPLATES, file)), force, report);
      }
    }
  }

  ensureGitignore(root);

  const rel = (p) => path.relative(root, p);
  console.log(`agent-rails installed for: ${tools.join(', ')}\n`);
  report.written.forEach((p) => console.log(`  + ${rel(p)}`));
  report.skipped.forEach((p) => console.log(`  = ${rel(p)} (exists, kept)`));
  console.log('\nNext: review .agent-rails/rails.config.json and commit the files.');
}

const options = parseArgs(process.argv.slice(2));
if (options.command !== 'init') {
  console.log('Usage: agent-rails init [target-dir] [--tools claude,copilot,cursor] [--force]');
  process.exit(options.command ? 1 : 0);
}

try {
  init(options);
} catch (error) {
  console.error(`agent-rails: ${error.message}`);
  process.exit(1);
}
