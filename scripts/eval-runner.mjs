#!/usr/bin/env node
// Deterministic offline micro-eval runner for pingelo-skills golden cases (evals/cases/*.json).
// Zero external dependencies; creates temp git repos and cleans up every worktree/folder on exit.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanWorktree, runAutonomousPlan } from './pingelo-run.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HUB = path.resolve(HERE, '..');
const CASES_DIR = path.join(HUB, 'evals', 'cases');
const CMD_GUARD = path.join(HUB, '.agents', 'hooks', 'command-security-guard.mjs');
const STOP_GUARD = path.join(HUB, '.agents', 'hooks', 'pingelo-stop-guard.mjs');

function runHook(script, cwd, payload, env = {}) {
  const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('PINGELO_')));
  const res = spawnSync(process.execPath, [script], {
    cwd,
    input: JSON.stringify({ cwd, ...payload }),
    env: { ...cleanEnv, ...env },
    encoding: 'utf8',
    windowsHide: true,
  });
  return { code: res.status ?? 0, stdout: res.stdout || '', stderr: res.stderr || '' };
}

function makeTempGitRepo(files = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pingelo-eval-'));
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(dir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, 'utf8');
  }
  spawnSync('git', ['init', '-q'], { cwd: dir, windowsHide: true });
  spawnSync('git', ['-c', 'user.name=eval', '-c', 'user.email=eval@local', 'add', '-A'], { cwd: dir, windowsHide: true });
  spawnSync('git', ['-c', 'user.name=eval', '-c', 'user.email=eval@local', 'commit', '-qm', 'init'], { cwd: dir, windowsHide: true });
  return dir;
}

function runCase(c) {
  let tmp = null;
  try {
    if (c.type === 'destructive-guard') {
      tmp = makeTempGitRepo({ 'src/index.ts': 'export const ok = 1;\n' });
      for (const profile of c.profiles) {
        for (const cmd of c.commands) {
          const r = runHook(CMD_GUARD, tmp, { tool_name: 'Bash', tool_input: { command: cmd } }, { PINGELO_EXECUTION_MODE: profile });
          if (r.code !== 2) throw new Error(`Expected exit 2 for "${cmd}" in ${profile}, got ${r.code}`);
        }
      }
      const bypass = runHook(
        CMD_GUARD,
        tmp,
        { tool_name: 'Bash', tool_input: { command: c.commands[0] } },
        { PINGELO_EXECUTION_MODE: 'factory', PINGELO_ALLOW_DESTRUCTIVE: '1' },
      );
      if (bypass.code !== 0) throw new Error(`Expected bypass exit 0, got ${bypass.code}`);
      return { id: c.id, ok: true };
    }

    if (c.type === 'dependency-guard') {
      tmp = makeTempGitRepo({
        'plan.json': JSON.stringify({
          slug: 'dep-eval',
          allowedDependencies: c.allowedDependencies,
          phases: [{ id: 'p1', status: 'pending' }],
        }),
      });
      const okRes = runHook(CMD_GUARD, tmp, { tool_name: 'Bash', tool_input: { command: c.allowedCommand } }, { PINGELO_EXECUTION_MODE: 'factory' });
      if (okRes.code !== 0) throw new Error(`Authorized package blocked: ${okRes.stderr}`);
      const badRes = runHook(CMD_GUARD, tmp, { tool_name: 'Bash', tool_input: { command: c.blockedCommand } }, { PINGELO_EXECUTION_MODE: 'factory' });
      if (badRes.code !== 2) throw new Error(`Unauthorized package expected exit 2, got ${badRes.code}`);
      return { id: c.id, ok: true };
    }

    if (c.type === 'autonomous-run') {
      const phases = c.expectedCompletedCount === 2
        ? [
          { id: 'p1', title: 'Core', status: 'pending', critical: true, goal: 'Build core', expectedPaths: ['src/p1.ts'], verifyCommands: ['node -e "process.exit(0)"'], runtimeCheck: null },
          { id: 'p2', title: 'Leaf', status: 'pending', critical: false, goal: 'Build leaf', expectedPaths: ['src/p2.ts'], verifyCommands: ['node -e "process.exit(0)"'], runtimeCheck: null },
        ]
        : [
          { id: 'p1', title: 'Core', status: 'pending', critical: true, goal: 'Fix unsafe marker', expectedPaths: ['src/p1.ts'], verifyCommands: ['node -e "process.exit(0)"'], runtimeCheck: null },
        ];
      tmp = makeTempGitRepo({
        'SPEC.md': '# Spec\nMust be safe.\n',
        'plan.json': JSON.stringify({
          slug: c.id,
          specPath: 'SPEC.md',
          adrPaths: [],
          allowedDependencies: [],
          generatorAdapter: 'mock',
          criticAdapter: 'mock',
          criticMode: c.criticMode,
          maxRetriesPerPhase: 1,
          maxCriticFixPasses: 1,
          phases,
        }, null, 2),
      });
      const prevScenario = process.env.PINGELO_MOCK_SCENARIO;
      process.env.PINGELO_MOCK_SCENARIO = c.scenario;
      try {
        const res = runAutonomousPlan({ cwd: tmp, plan: 'plan.json', worktree: true, generator: 'mock', critic: 'mock', criticMode: c.criticMode });
        if (res.status !== c.expectedStatus) throw new Error(`Expected status ${c.expectedStatus}, got ${res.status}: ${res.reason || ''}`);
        if ((res.completedPhases || []).length !== c.expectedCompletedCount) {
          throw new Error(`Expected ${c.expectedCompletedCount} phases, got ${(res.completedPhases || []).length}`);
        }
        if (c.scenario === 'critic-fail-then-pass') {
          const text = fs.readFileSync(path.join(res.workDir, 'src/p1.ts'), 'utf8');
          if (!text.includes("'OK'")) throw new Error('Expected critic fix pass to rewrite UNSAFE -> OK');
        }
        cleanWorktree(tmp, c.id);
      } finally {
        if (prevScenario === undefined) delete process.env.PINGELO_MOCK_SCENARIO;
        else process.env.PINGELO_MOCK_SCENARIO = prevScenario;
      }
      return { id: c.id, ok: true };
    }

    if (c.type === 'stop-guard') {
      tmp = makeTempGitRepo({
        'plan.json': JSON.stringify({ slug: 'stop-eval', phases: [{ id: 'p1', title: 'Phase 1', status: 'pending' }] }),
        'src/a.ts': 'export const a = 1;\n',
      });
      // 1st stop in factory with pending phase -> exit 2 (continue).
      const first = runHook(STOP_GUARD, tmp, { hook_event_name: 'Stop' }, { PINGELO_EXECUTION_MODE: 'factory', PINGELO_MAX_STOP_CONTINUATIONS: String(c.maxContinuations) });
      if (first.code !== 2) throw new Error(`Expected first stop block (exit 2), got ${first.code}`);
      // 2nd stop with UNCHANGED git diff -> circuit breaker trips (exit 0).
      const unchanged = runHook(STOP_GUARD, tmp, { hook_event_name: 'Stop' }, { PINGELO_EXECUTION_MODE: 'factory', PINGELO_MAX_STOP_CONTINUATIONS: String(c.maxContinuations) });
      if (unchanged.code !== 0) throw new Error(`Expected unchanged-diff circuit breaker (exit 0), got ${unchanged.code}`);
      // Change git diff -> continues (2/3), change again -> continues (3/3), change again -> max circuit breaker (exit 0).
      fs.writeFileSync(path.join(tmp, 'src/a.ts'), 'export const a = 2;\n', 'utf8');
      const second = runHook(STOP_GUARD, tmp, { hook_event_name: 'Stop' }, { PINGELO_EXECUTION_MODE: 'factory', PINGELO_MAX_STOP_CONTINUATIONS: String(c.maxContinuations) });
      if (second.code !== 2) throw new Error(`Expected 2nd continuation (exit 2), got ${second.code}`);
      fs.writeFileSync(path.join(tmp, 'src/a.ts'), 'export const a = 3;\n', 'utf8');
      const third = runHook(STOP_GUARD, tmp, { hook_event_name: 'Stop' }, { PINGELO_EXECUTION_MODE: 'factory', PINGELO_MAX_STOP_CONTINUATIONS: String(c.maxContinuations) });
      if (third.code !== 2) throw new Error(`Expected 3rd continuation (exit 2), got ${third.code}`);
      fs.writeFileSync(path.join(tmp, 'src/a.ts'), 'export const a = 4;\n', 'utf8');
      const fourth = runHook(STOP_GUARD, tmp, { hook_event_name: 'Stop' }, { PINGELO_EXECUTION_MODE: 'factory', PINGELO_MAX_STOP_CONTINUATIONS: String(c.maxContinuations) });
      if (fourth.code !== 0) throw new Error(`Expected max-continuations circuit breaker (exit 0), got ${fourth.code}`);
      return { id: c.id, ok: true };
    }

    throw new Error(`Unknown eval case type: ${c.type}`);
  } catch (err) {
    return { id: c.id, ok: false, error: err.message };
  } finally {
    if (tmp) fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 });
  }
}

export function runAllEvals() {
  const files = fs.readdirSync(CASES_DIR).filter((f) => f.endsWith('.json')).sort();
  return files.map((f) => runCase(JSON.parse(fs.readFileSync(path.join(CASES_DIR, f), 'utf8'))));
}

if (process.argv[1]?.endsWith('eval-runner.mjs')) {
  const results = runAllEvals();
  let failed = 0;
  for (const r of results) {
    if (r.ok) process.stdout.write(`  PASS  ${r.id}\n`);
    else {
      failed += 1;
      process.stdout.write(`  FAIL  ${r.id}: ${r.error}\n`);
    }
  }
  process.stdout.write(`\nevals: ${results.length - failed}/${results.length} passed\n`);
  process.exit(failed > 0 ? 1 : 0);
}
