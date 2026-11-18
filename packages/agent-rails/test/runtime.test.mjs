import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { designTokensCheck, suppressionsCheck } from '../runtime/lib/checks.mjs';
import { globToRegExp } from '../runtime/lib/glob.mjs';
import { postToolResponse, preToolResponse, stopResponse } from '../runtime/lib/output.mjs';
import { detectAgent, normalize } from '../runtime/lib/payload.mjs';
import { evaluatePreTool } from '../runtime/lib/policy.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = '/work/app';
const defaults = JSON.parse(fs.readFileSync(path.join(here, '../runtime/rails.config.json'), 'utf8'));
const config = {
  projectRoot: ROOT,
  stateDir: path.join(os.tmpdir(), 'agent-rails-test-state'),
  protectedPaths: defaults.protectedPaths,
  blockedCommands: defaults.blockedCommands,
  fileChecks: defaults.fileChecks,
  gate: defaults.gate,
  designTokens: defaults.designTokens,
};

// Payloads shaped like the ones each agent sends on stdin.
const fixtures = {
  claudeEdit: {
    session_id: 's1', hook_event_name: 'PreToolUse', cwd: ROOT,
    tool_name: 'Edit', tool_input: { file_path: `${ROOT}/.env.local`, old_string: 'a', new_string: 'b' },
  },
  copilotCreate: {
    sessionId: 's2', timestamp: 1, cwd: ROOT,
    toolName: 'create', toolArgs: JSON.stringify({ path: 'src/environments/environment.prod.ts', file_text: 'x' }),
  },
  copilotPatch: {
    sessionId: 's2', timestamp: 1, cwd: ROOT, toolName: 'apply_patch',
    toolArgs: { input: '*** Begin Patch\n*** Update File: package-lock.json\n@@\n-a\n+b\n*** End Patch' },
  },
  cursorWrite: {
    conversation_id: 'c1', hook_event_name: 'preToolUse', workspace_roots: [ROOT],
    tool_name: 'Write', tool_input: { file_path: `${ROOT}/src/app/app.ts`, content: 'x' },
  },
  cursorShell: {
    conversation_id: 'c1', hook_event_name: 'preToolUse', workspace_roots: [ROOT],
    tool_name: 'Shell', tool_input: { command: 'npm install left-pad', working_directory: ROOT },
  },
  cursorAfterEdit: {
    conversation_id: 'c1', hook_event_name: 'afterFileEdit', workspace_roots: [ROOT],
    file_path: `${ROOT}/src/app/app.html`, edits: [{ old_string: 'a', new_string: 'b' }],
  },
};

describe('payload normalization', () => {
  it('detects which agent sent the payload', () => {
    assert.equal(detectAgent(fixtures.claudeEdit), 'claude');
    assert.equal(detectAgent(fixtures.copilotCreate), 'copilot');
    assert.equal(detectAgent(fixtures.cursorWrite), 'cursor');
  });

  it('extracts file paths from every dialect', () => {
    assert.deepEqual(normalize(fixtures.claudeEdit).filePaths, [`${ROOT}/.env.local`]);
    assert.deepEqual(normalize(fixtures.copilotCreate).filePaths, ['src/environments/environment.prod.ts']);
    assert.deepEqual(normalize(fixtures.copilotPatch).filePaths, ['package-lock.json']);
    assert.deepEqual(normalize(fixtures.cursorAfterEdit).filePaths, [`${ROOT}/src/app/app.html`]);
  });

  it('classifies tools', () => {
    assert.equal(normalize(fixtures.copilotCreate).toolKind, 'edit');
    assert.equal(normalize(fixtures.cursorShell).toolKind, 'shell');
    assert.equal(normalize(fixtures.cursorShell).command, 'npm install left-pad');
  });
});

describe('pre-tool policy', () => {
  it('blocks protected files regardless of agent', () => {
    for (const name of ['claudeEdit', 'copilotCreate', 'copilotPatch']) {
      const decision = evaluatePreTool(normalize(fixtures[name]), config);
      assert.equal(decision.allow, false, name);
    }
  });

  it('blocks reading secrets but allows reading source', () => {
    const read = (file_path) =>
      evaluatePreTool(normalize({ session_id: 's', hook_event_name: 'PreToolUse', tool_name: 'Read', tool_input: { file_path } }), config).allow;
    assert.equal(read(`${ROOT}/.env`), false);
    assert.equal(read(`${ROOT}/src/app/app.ts`), true);
    // Protected for edits is not the same as secret: angular.json stays readable.
    assert.equal(read(`${ROOT}/angular.json`), true);
  });

  it('allows regular source edits', () => {
    assert.equal(evaluatePreTool(normalize(fixtures.cursorWrite), config).allow, true);
  });

  it('blocks edits outside the project', () => {
    const payload = normalize({ ...fixtures.claudeEdit, tool_input: { file_path: '/etc/hosts' } });
    assert.equal(evaluatePreTool(payload, config).allow, false);
  });

  it('blocks new dependencies and pushes, allows plain npm install and tests', () => {
    const shell = (command) => evaluatePreTool(normalize({ ...fixtures.cursorShell, tool_input: { command } }), config).allow;
    assert.equal(shell('npm install left-pad'), false);
    assert.equal(shell('git push origin main'), false);
    assert.equal(shell('rm -rf src'), false);
    assert.equal(shell('npm install'), true);
    assert.equal(shell('npm ci'), true);
    assert.equal(shell('npx ng test --watch=false'), true);
  });
});

describe('responses per agent', () => {
  const deny = { allow: false, reason: 'nope' };

  it('speaks each agent dialect on deny', () => {
    assert.deepEqual(JSON.parse(preToolResponse('claude', deny).stdout).hookSpecificOutput.permissionDecision, 'deny');
    assert.deepEqual(JSON.parse(preToolResponse('copilot', deny).stdout), { permissionDecision: 'deny', permissionDecisionReason: 'nope' });
    assert.equal(JSON.parse(preToolResponse('cursor', deny).stdout).permission, 'deny');
  });

  it('always answers Cursor with JSON, even on allow', () => {
    assert.deepEqual(JSON.parse(preToolResponse('cursor', { allow: true }).stdout), { permission: 'allow' });
    assert.equal(preToolResponse('claude', { allow: true }).stdout, '');
  });

  it('feeds post-edit problems back to the model', () => {
    assert.equal(JSON.parse(postToolResponse('copilot', 'fix').stdout).additionalContext, 'fix');
    assert.equal(JSON.parse(postToolResponse('cursor', 'fix').stdout).additional_context, 'fix');
    assert.equal(JSON.parse(postToolResponse('claude', 'fix').stdout).decision, 'block');
  });

  it('sends the agent back to work when the gate fails', () => {
    assert.deepEqual(JSON.parse(stopResponse('claude', 'again').stdout), { decision: 'block', reason: 'again' });
    assert.deepEqual(JSON.parse(stopResponse('copilot', 'again').stdout), { decision: 'block', reason: 'again' });
    assert.deepEqual(JSON.parse(stopResponse('cursor', 'again').stdout), { followup_message: 'again' });
  });

  it('never exits with code 2', () => {
    for (const agent of ['claude', 'copilot', 'cursor']) {
      assert.equal(preToolResponse(agent, deny).exitCode, 0);
      assert.equal(stopResponse(agent, 'x').exitCode, 0);
    }
  });
});

describe('glob', () => {
  it('handles ** and *', () => {
    assert.ok(globToRegExp('**/.env*').test('.env'));
    assert.ok(globToRegExp('**/.env*').test('apps/web/.env.local'));
    assert.ok(globToRegExp('src/app/**').test('src/app/a/b.scss'));
    assert.ok(!globToRegExp('src/*.ts').test('src/app/a.ts'));
  });
});

describe('built-in checks', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-rails-'));
  const local = { ...config, projectRoot: dir };
  fs.mkdirSync(path.join(dir, 'src/app'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'src/styles'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src/app/card.scss'), '.card {\n  color: #7c3aed;\n  background: var(--surface);\n}\n');
  fs.writeFileSync(path.join(dir, 'src/styles/_tokens.scss'), ':root { --surface: #18181b; }\n');
  fs.writeFileSync(path.join(dir, 'src/app/card.ts'), '// @ts-ignore\nconst a = 1;\n');

  it('flags raw colors in component styles but not in the tokens file', () => {
    const result = designTokensCheck(['src/app/card.scss', 'src/styles/_tokens.scss'], local);
    assert.equal(result.ok, false);
    assert.match(result.output, /card\.scss:2/);
    assert.doesNotMatch(result.output, /_tokens\.scss:\d/);
  });

  it('flags suppressions', () => {
    assert.equal(suppressionsCheck(['src/app/card.ts'], local).ok, false);
  });
});

describe('cli end to end', () => {
  it('denies a Copilot edit to a protected file through the real entry point', () => {
    const project = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-rails-cli-'));
    fs.cpSync(path.join(here, '../runtime'), path.join(project, '.agent-rails'), { recursive: true });

    const result = spawnSync('node', ['.agent-rails/bin/rails.mjs', 'guard', '--agent', 'copilot'], {
      cwd: project,
      input: JSON.stringify({ ...fixtures.copilotCreate, cwd: project }),
      encoding: 'utf8',
    });

    assert.equal(result.status, 0);
    assert.equal(JSON.parse(result.stdout).permissionDecision, 'deny');
  });
});
