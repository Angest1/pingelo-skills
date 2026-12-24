import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { cleanWorktree, runAutonomousPlan } from '../scripts/pingelo-run.mjs';

const temps = [];
function mkRepo(files = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pingelo-run-test-'));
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

after(() => {
  for (const d of temps) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 });
});

test('1. Multi-phase autonomous run in isolated git worktree with dry-run, resume and cleanup', () => {
  const plan = {
    slug: 'demo-auto',
    specPath: 'SPEC.md',
    adrPaths: [],
    allowedDependencies: [],
    generatorAdapter: 'mock',
    criticAdapter: 'mock',
    criticMode: 'critical',
    maxRetriesPerPhase: 1,
    maxCriticFixPasses: 1,
    phases: [
      { id: 'p1', title: 'Core', status: 'pending', critical: true, goal: 'Build core', expectedPaths: ['src/core.ts'], verifyCommands: ['node -e "console.log(\'ok\')"'], runtimeCheck: null },
      { id: 'p2', title: 'UI', status: 'pending', critical: false, goal: 'Build ui', expectedPaths: ['src/ui.ts'], verifyCommands: ['node -e "console.log(\'ok\')"'], runtimeCheck: null },
    ],
  };
  const repo = mkRepo({ 'SPEC.md': '# Spec\n', 'plan.json': JSON.stringify(plan, null, 2) });

  const dry = runAutonomousPlan({ cwd: repo, plan: 'plan.json', worktree: true, dryRun: true });
  assert.equal(dry.status, 'dry-run');
  assert.equal(dry.pendingPhases.length, 2);

  const res = runAutonomousPlan({ cwd: repo, plan: 'plan.json', worktree: true, generator: 'mock', critic: 'mock', criticMode: 'critical' });
  assert.equal(res.status, 'completed');
  assert.deepEqual(res.completedPhases, ['p1', 'p2']);
  assert.ok(fs.existsSync(path.join(res.workDir, 'HANDOFF.md')));
  assert.ok(fs.existsSync(path.join(res.workDir, '.pingelo-cache', 'metrics.jsonl')));

  // Re-running after all done is idempotent.
  const again = runAutonomousPlan({ cwd: repo, plan: 'plan.json', worktree: true, generator: 'mock', critic: 'mock' });
  assert.equal(again.status, 'already-done');

  cleanWorktree(repo, 'demo-auto');
  assert.equal(fs.existsSync(res.workDir), false);
});

test('2. Cold Critic FAIL -> Generator fix -> verify -> Critic PASS', () => {
  const plan = {
    slug: 'critic-fix',
    specPath: 'SPEC.md',
    adrPaths: [],
    allowedDependencies: [],
    generatorAdapter: 'mock',
    criticAdapter: 'mock',
    criticMode: 'each',
    maxRetriesPerPhase: 1,
    maxCriticFixPasses: 1,
    phases: [
      { id: 'p1', title: 'Auth', status: 'pending', critical: true, goal: 'Safe auth', expectedPaths: ['src/auth.ts'], verifyCommands: ['node -e "process.exit(0)"'], runtimeCheck: null },
    ],
  };
  const repo = mkRepo({ 'SPEC.md': '# Spec\n', 'plan.json': JSON.stringify(plan, null, 2) });
  process.env.PINGELO_MOCK_SCENARIO = 'critic-fail-then-pass';
  try {
    const res = runAutonomousPlan({ cwd: repo, plan: 'plan.json', worktree: true, generator: 'mock', critic: 'mock', criticMode: 'each' });
    assert.equal(res.status, 'completed');
    assert.match(fs.readFileSync(path.join(res.workDir, 'src/auth.ts'), 'utf8'), /'OK'/);
    cleanWorktree(repo, 'critic-fix');
  } finally {
    delete process.env.PINGELO_MOCK_SCENARIO;
  }
});

test('3. Generator BLOCKED.md stops immediately without committing', () => {
  const plan = {
    slug: 'blocked-demo',
    specPath: 'SPEC.md',
    adrPaths: [],
    allowedDependencies: [],
    generatorAdapter: 'mock',
    criticAdapter: 'none',
    criticMode: 'critical',
    maxRetriesPerPhase: 2,
    maxCriticFixPasses: 1,
    phases: [
      { id: 'p1', title: 'Blocked', status: 'pending', critical: false, goal: 'Contradiction', expectedPaths: ['src/x.ts'], verifyCommands: [], runtimeCheck: null },
    ],
  };
  const repo = mkRepo({ 'SPEC.md': '# Spec\n', 'plan.json': JSON.stringify(plan, null, 2) });
  process.env.PINGELO_MOCK_SCENARIO = 'blocked';
  try {
    const res = runAutonomousPlan({ cwd: repo, plan: 'plan.json', worktree: true, generator: 'mock', critic: 'none' });
    assert.equal(res.status, 'blocked');
    cleanWorktree(repo, 'blocked-demo');
  } finally {
    delete process.env.PINGELO_MOCK_SCENARIO;
  }
});
