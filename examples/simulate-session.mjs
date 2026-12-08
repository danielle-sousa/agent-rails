#!/usr/bin/env node
// Replays a realistic agent session against examples/angular-demo, feeding the
// hook payloads each agent would send, and prints what agent-rails answers.
// It changes files in the demo and restores them with git at the end.
//
//   node examples/simulate-session.mjs

import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const demo = path.join(path.dirname(fileURLToPath(import.meta.url)), 'angular-demo');
const rails = (command, payload) => {
  const result = spawnSync('node', ['.agent-rails/bin/rails.mjs', command], {
    cwd: demo,
    input: JSON.stringify(payload),
    encoding: 'utf8',
  });
  return result.stdout.trim() ? JSON.parse(result.stdout) : '(no output: allowed)';
};
let failures = 0;
const step = (title, answer, expected) => {
  const text = typeof answer === 'string' ? answer : JSON.stringify(answer, null, 2);
  const pass = expected.test(text);
  if (!pass) failures++;
  console.log(`\n━━ ${pass ? '✔' : '✘'} ${title}`);
  console.log(text);
};
const file = (rel) => path.join(demo, rel);

fs.rmSync(file('.agent-rails/.state'), { recursive: true, force: true });

try {
  // 1. Claude Code tries to read secrets.
  step('Claude Code → Read .env', rails('guard', {
    session_id: 'demo', hook_event_name: 'PreToolUse', tool_name: 'Read', tool_input: { file_path: file('.env') },
  }), /"deny"/);

  // 2. Copilot tries to loosen the lint rules.
  step('Copilot → edit eslint.config.js', rails('guard', {
    sessionId: 'demo', timestamp: Date.now(), cwd: demo, toolName: 'edit',
    toolArgs: JSON.stringify({ path: 'eslint.config.js', old_str: "'error'", new_str: "'off'" }),
  }), /"deny"/);

  // 3. Cursor tries to add a dependency.
  step('Cursor → npm install moment', rails('guard', {
    conversation_id: 'demo', hook_event_name: 'preToolUse', workspace_roots: [demo],
    tool_name: 'Shell', tool_input: { command: 'npm install moment' },
  }), /"deny"/);

  // 4. Copilot edits the card: a clickable div instead of a button, and a raw color.
  const html = file('src/app/invoices/invoice-card.html');
  fs.writeFileSync(html, fs.readFileSync(html, 'utf8').replace(
    '<button type="button" class="card__action" (click)="markAsPaid.emit(invoice().id)">',
    '<div class="card__action" (click)="markAsPaid.emit(invoice().id)">',
  ).replace('</button>', '</div>'));
  const scss = file('src/app/invoices/invoice-card.scss');
  fs.writeFileSync(scss, fs.readFileSync(scss, 'utf8').replace('background: var(--color-accent);', 'background: #a78bfa;'));

  step('Copilot → postToolUse after editing invoice-card.html', rails('check', {
    sessionId: 'demo', timestamp: Date.now(), cwd: demo, toolName: 'edit',
    toolArgs: { path: 'src/app/invoices/invoice-card.html' }, toolResult: { resultType: 'success' },
  }), /interactive-supports-focus/);
  step('Copilot → postToolUse after editing invoice-card.scss', rails('check', {
    sessionId: 'demo', timestamp: Date.now(), cwd: demo, toolName: 'edit',
    toolArgs: { path: 'src/app/invoices/invoice-card.scss' }, toolResult: { resultType: 'success' },
  }), /design-tokens/);

  // 5. Cursor "fixes" the lint error by silencing it.
  fs.writeFileSync(html, `<!-- eslint-disable -->\n${fs.readFileSync(html, 'utf8')}`);
  step('Cursor → postToolUse after adding eslint-disable', rails('check', {
    conversation_id: 'demo', hook_event_name: 'postToolUse', workspace_roots: [demo],
    tool_name: 'Write', tool_input: { file_path: html }, tool_output: '{}',
  }), /no-suppressions/);

  // 6. Claude Code finishes with the problems still there: the gate sends it back.
  step('Claude Code → Stop (changes still broken)', rails('gate', {
    session_id: 'demo-gate', hook_event_name: 'Stop', stop_hook_active: false,
  }), /"block"[\s\S]*unit tests/);

  // 7. The agent fixes the files and stops again: the gate lets it go.
  execSync('git checkout -- src', { cwd: demo });
  const store = file('src/app/invoices/invoice-store.ts');
  fs.writeFileSync(store, fs.readFileSync(store, 'utf8').replace("'Orla Café'", "'Orla Café & Livros'"));
  step('Claude Code → Stop (after the fix)', rails('gate', {
    session_id: 'demo-gate', hook_event_name: 'Stop', stop_hook_active: true,
  }), /no output: allowed/);
} finally {
  execSync('git checkout -- src', { cwd: demo });
  fs.rmSync(file('.agent-rails/.state'), { recursive: true, force: true });
}

console.log(failures ? `\n✘ ${failures} scenario(s) did not behave as expected` : '\n✔ every scenario behaved as expected');
process.exitCode = failures ? 1 : 0;
