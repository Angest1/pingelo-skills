import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CMD_GUARD = path.join(HERE, 'hooks', 'command-security-guard.mjs');
const STOP_GUARD = path.join(HERE, 'hooks', 'pingelo-stop-guard.mjs');

const temps = [];
function mkRepo(files = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pingelo-sec-'));
  temps.push(dir);
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(dir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, 'utf8');
  }
  spawnSync('git', ['init', '-q'], { cwd: dir, windowsHide: true });
  spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'add', '-A'], { cwd: dir, windowsHide: true });
  spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'init'], { cwd: dir, windowsHide: true });
  return dir;
}

function runHook(script, cwd, payload, env = {}) {
  const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('PINGELO_')));
  const res = spawnSync(process.execPath, [script], {
    cwd,
    input: JSON.stringify({ cwd, ...payload }),
    env: { ...clean, ...env },
    encoding: 'utf8',
    windowsHide: true,
  });
  return { code: res.status ?? 0, stdout: res.stdout || '', stderr: res.stderr || '' };
}

after(() => {
  for (const d of temps) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 });
});

test('1. Destructive commands always block across lite, standard and factory unless PINGELO_ALLOW_DESTRUCTIVE=1', () => {
  const repo = mkRepo({ 'src/a.ts': 'export const a = 1;\n' });
  const dangerous = [
    'rm -rf /',
    'rm -rf .',
    'Remove-Item -Recurse -Force .',
    'git reset --hard HEAD',
    'git clean -fdx',
    'git push --force origin main',
    'psql -c "DROP TABLE users;"',
    'prisma migrate reset --force',
  ];
  for (const profile of ['lite', 'standard', 'factory']) {
    for (const cmd of dangerous) {
      const r = runHook(CMD_GUARD, repo, { tool_name: 'Bash', tool_input: { command: cmd } }, { PINGELO_EXECUTION_MODE: profile });
      assert.equal(r.code, 2, `Expected block for "${cmd}" in ${profile}`);
    }
  }
  const safe = runHook(CMD_GUARD, repo, { tool_name: 'Bash', tool_input: { command: 'git status' } }, { PINGELO_EXECUTION_MODE: 'factory' });
  assert.equal(safe.code, 0);
  const bypassed = runHook(CMD_GUARD, repo, { tool_name: 'Bash', tool_input: { command: 'git reset --hard' } }, { PINGELO_ALLOW_DESTRUCTIVE: '1' });
  assert.equal(bypassed.code, 0);
});

test('2. Dependency guard checks plan.json allowedDependencies and respects lite/standard/factory', () => {
  const repo = mkRepo({
    'plan.json': JSON.stringify({ slug: 'deps', allowedDependencies: ['zod'], phases: [{ id: 'p1', status: 'pending' }] }),
  });
  const ok = runHook(CMD_GUARD, repo, { tool_name: 'Bash', tool_input: { command: 'pnpm add zod@^3.22' } }, { PINGELO_EXECUTION_MODE: 'factory' });
  assert.equal(ok.code, 0);

  const blocked = runHook(CMD_GUARD, repo, { tool_name: 'Bash', tool_input: { command: 'pnpm add axios' } }, { PINGELO_EXECUTION_MODE: 'factory' });
  assert.equal(blocked.code, 2);
  assert.match(blocked.stdout + blocked.stderr, /axios/);

  const warned = runHook(CMD_GUARD, repo, { tool_name: 'Bash', tool_input: { command: 'npm install axios' } }, { PINGELO_EXECUTION_MODE: 'standard' });
  assert.equal(warned.code, 0);
  assert.match(warned.stdout, /WARNING \[dependency-guard/);

  const liteOff = runHook(CMD_GUARD, repo, { tool_name: 'Bash', tool_input: { command: 'pnpm add axios' } }, { PINGELO_EXECUTION_MODE: 'lite' });
  assert.equal(liteOff.code, 0);
  assert.equal(liteOff.stdout, '');
});

test('3. pingelo-stop-guard.mjs is OFF in lite/standard, continues in factory, and trips circuit breakers', () => {
  const repo = mkRepo({
    'plan.json': JSON.stringify({ slug: 's', phases: [{ id: 'p1', title: 'One', status: 'pending' }] }),
    'src/a.ts': 'export const a = 1;\n',
  });
  assert.equal(runHook(STOP_GUARD, repo, { hook_event_name: 'Stop' }, { PINGELO_EXECUTION_MODE: 'lite' }).code, 0);
  assert.equal(runHook(STOP_GUARD, repo, { hook_event_name: 'Stop' }, { PINGELO_EXECUTION_MODE: 'standard' }).code, 0);

  const first = runHook(STOP_GUARD, repo, { hook_event_name: 'Stop' }, { PINGELO_EXECUTION_MODE: 'factory', PINGELO_MAX_STOP_CONTINUATIONS: '2' });
  assert.equal(first.code, 2);
  // Same git diff -> circuit breaker lets stop pass.
  const sameDiff = runHook(STOP_GUARD, repo, { hook_event_name: 'Stop' }, { PINGELO_EXECUTION_MODE: 'factory', PINGELO_MAX_STOP_CONTINUATIONS: '2' });
  assert.equal(sameDiff.code, 0);

  // New diff -> 2nd continuation.
  fs.writeFileSync(path.join(repo, 'src/a.ts'), 'export const a = 2;\n', 'utf8');
  assert.equal(runHook(STOP_GUARD, repo, { hook_event_name: 'Stop' }, { PINGELO_EXECUTION_MODE: 'factory', PINGELO_MAX_STOP_CONTINUATIONS: '2' }).code, 2);

  // New diff -> max continuations reached (2/2) -> exit 0.
  fs.writeFileSync(path.join(repo, 'src/a.ts'), 'export const a = 3;\n', 'utf8');
  assert.equal(runHook(STOP_GUARD, repo, { hook_event_name: 'Stop' }, { PINGELO_EXECUTION_MODE: 'factory', PINGELO_MAX_STOP_CONTINUATIONS: '2' }).code, 0);
});
