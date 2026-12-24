import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { LOGS_DIR_REL, normalizeTerminalOutput, purgeExpiredRawLogs, trimCommandOutput } from '../scripts/lib/exec-trimmer.mjs';
import { cleanWorktree, runAutonomousPlan } from '../scripts/pingelo-run.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EXEC_CLI = path.resolve(HERE, '..', 'scripts', 'pingelo-exec.mjs');

const temps = [];
function mkTemp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pingelo-exec-'));
  temps.push(dir);
  return dir;
}

after(() => {
  for (const d of temps) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 });
});

test('1. Strips ANSI escape codes and collapses \\r progress bar overwrites', () => {
  const raw = '\x1b[32mDownloading\x1b[0m\n10%...\r45%...\r100% done\n\x1b[1;31mERROR\x1b[0m: boom\n';
  const clean = normalizeTerminalOutput(raw);
  assert.doesNotMatch(clean, /\x1b/);
  assert.doesNotMatch(clean, /10%\.\.\./);
  assert.match(clean, /100% done/);
  assert.match(clean, /ERROR: boom/);
});

test('2. Massive EXIT 0 (>30 KB) trims to compact summary (<1200 chars) and saves .raw.log', () => {
  const dir = mkTemp();
  const huge = Array.from({ length: 800 }, (_, i) => `compiling module_${i} ... ok (${'x'.repeat(30)})`).join('\n') + '\nBuild completed in 2.4s\n';
  assert.ok(huge.length > 30_000);
  const res = trimCommandOutput({ rootDir: dir, command: 'pnpm build', exitCode: 0, durationMs: 2400, rawOutput: huge });
  assert.equal(res.exitCode, 0);
  assert.ok(res.output.length < 800, `Expected <800 chars, got ${res.output.length}`);
  assert.match(res.output, /Build completed in 2\.4s/);
  assert.ok(fs.existsSync(path.join(dir, res.rawLogPath)));
  assert.ok(fs.readFileSync(path.join(dir, res.rawLogPath), 'utf8').length > 30_000);
});

test('3. Docker BuildKit failure with 15 CACHED steps + #14 ERROR omits cached noise and extracts failing step', () => {
  const dir = mkTemp();
  const cached = Array.from({ length: 15 }, (_, i) => `#${i + 1} CACHED\n#${i + 1} [stage-0 ${i + 1}/16] RUN echo step ${i + 1}`).join('\n');
  const failing = [
    '#14 [builder 14/16] RUN pnpm build',
    '#14 1.21 src/index.ts(10,5): error TS2322: Type string is not assignable to number.',
    '#14 ERROR: process "/bin/sh -c pnpm build" did not complete successfully: exit code: 2',
    '------',
    'failed to solve: process "/bin/sh -c pnpm build" did not complete successfully: exit code: 2',
  ].join('\n');
  const res = trimCommandOutput({ rootDir: dir, command: 'docker compose build', exitCode: 1, durationMs: 5100, rawOutput: `${cached}\n${failing}\n` });
  assert.match(res.output, /#14 ERROR/);
  assert.match(res.output, /TS2322/);
  assert.doesNotMatch(res.output, /#3 CACHED/);
  assert.match(res.output, /raw log saved:/);
});

test('4. Tool-specific extractors for vitest, pytest and cargo failures', () => {
  const dir = mkTemp();
  const vitest = ' ✓ a.test.ts\n ✓ b.test.ts\n FAIL  src/math.test.ts\nAssertionError: expected 4 to be 5\n  Expected: 5\n  Received: 4\n';
  const rJs = trimCommandOutput({ rootDir: dir, command: 'vitest run', exitCode: 1, rawOutput: vitest });
  assert.match(rJs.output, /FAIL\s+src\/math\.test\.ts/);
  assert.match(rJs.output, /Expected: 5/);

  const pytest = 'collected 20 items\n...................F\n=== FAILURES ===\n___ test_sum ___\nE   assert 2 == 3\n';
  const rPy = trimCommandOutput({ rootDir: dir, command: 'pytest', exitCode: 1, rawOutput: pytest });
  assert.match(rPy.output, /=== FAILURES ===/);
  assert.match(rPy.output, /assert 2 == 3/);

  const cargo = '   Compiling app v0.1.0\nerror[E0308]: mismatched types\n --> src/lib.rs:4:5\n  |\n4 |     "bad"\n  |     ^^^^^ expected i32\n';
  const rRs = trimCommandOutput({ rootDir: dir, command: 'cargo test', exitCode: 1, rawOutput: cargo });
  assert.match(rRs.output, /error\[E0308\]/);
});

test('5. Redacts secrets (sk-... and postgres://user:pass@...) in both stdout and .raw.log', () => {
  const dir = mkTemp();
  const fakeKey = 'sk-proj-' + 'AbCdEf1234567890XyZ9999';
  const fakeDb = 'postgres://admin:' + 'SuperSecretPass123' + '@db.internal:5432/prod';
  const res = spawnSync(
    process.execPath,
    [EXEC_CLI, '--cwd', dir, '--json', '--', process.execPath, '-e', `console.error("FAIL token=${fakeKey} db=${fakeDb}"); process.exit(1);`],
    { encoding: 'utf8', windowsHide: true },
  );
  assert.equal(res.status, 1);
  const parsed = JSON.parse(res.stdout);
  const rawDisk = fs.readFileSync(path.join(dir, parsed.rawLogPath), 'utf8');
  for (const text of [parsed.output, rawDisk]) {
    assert.doesNotMatch(text, new RegExp(fakeKey));
    assert.doesNotMatch(text, /SuperSecretPass123/);
    assert.match(text, /\[REDACTED:SECRET\]/);
  }
});

test('6. Automatically purges .raw.log files older than 24 hours', () => {
  const dir = mkTemp();
  const logsDir = path.join(dir, LOGS_DIR_REL);
  fs.mkdirSync(logsDir, { recursive: true });
  const oldLog = path.join(logsDir, '20250101-000000-old.raw.log');
  const freshLog = path.join(logsDir, '20261224-180000-fresh.raw.log');
  fs.writeFileSync(oldLog, 'old', 'utf8');
  fs.writeFileSync(freshLog, 'fresh', 'utf8');
  const twoDaysAgo = new Date(Date.now() - 48 * 3600_000);
  fs.utimesSync(oldLog, twoDaysAgo, twoDaysAgo);

  const purged = purgeExpiredRawLogs(dir, { ttlHours: 24 });
  assert.equal(purged, 1);
  assert.equal(fs.existsSync(oldLog), false);
  assert.equal(fs.existsSync(freshLog), true);
});

test('7. Integrates with pingelo-run.mjs mock: failing verify command trims error, saves .raw.log, retries and records metrics', () => {
  const dir = mkTemp();
  const plan = {
    slug: 'exec-integration',
    specPath: 'SPEC.md',
    adrPaths: [],
    allowedDependencies: [],
    generatorAdapter: 'mock',
    criticAdapter: 'none',
    criticMode: 'critical',
    maxRetriesPerPhase: 1,
    maxCriticFixPasses: 0,
    phases: [
      {
        id: 'p1',
        title: 'Verify trim',
        status: 'pending',
        critical: false,
        goal: 'Fix failing test on retry',
        expectedPaths: ['src/app.ts'],
        verifyCommands: ['node -e "const fs=require(\'fs\'); if(!fs.readFileSync(\'src/app.ts\',\'utf8\').includes(\'FIXED\')){ console.error(\'FAIL src/app.test.ts\\nExpected: FIXED\'); process.exit(1);} console.log(\'PASS\');"'],
        runtimeCheck: null,
      },
    ],
  };
  fs.writeFileSync(path.join(dir, 'SPEC.md'), '# Spec\n', 'utf8');
  fs.writeFileSync(path.join(dir, 'plan.json'), JSON.stringify(plan, null, 2), 'utf8');
  spawnSync('git', ['init', '-q'], { cwd: dir, windowsHide: true });
  spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'add', '-A'], { cwd: dir, windowsHide: true });
  spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'init'], { cwd: dir, windowsHide: true });

  let sawRawLogPrompt = false;
  const res = runAutonomousPlan(
    { cwd: dir, plan: 'plan.json', worktree: true, generator: 'mock', critic: 'none' },
    {
      mockHandler: ({ workDir, attempt, prompt }) => {
        if (attempt === 2 && prompt.includes('raw log saved:')) sawRawLogPrompt = true;
        fs.mkdirSync(path.join(workDir, 'src'), { recursive: true });
        fs.writeFileSync(path.join(workDir, 'src/app.ts'), attempt === 1 ? 'BROKEN' : 'FIXED', 'utf8');
        return { ok: true, output: 'ok' };
      },
    },
  );
  assert.equal(res.status, 'completed');
  assert.equal(sawRawLogPrompt, true);
  const metrics = fs.readFileSync(path.join(res.workDir, '.pingelo-cache', 'metrics.jsonl'), 'utf8');
  assert.match(metrics, /"rawOutputChars":/);
  assert.match(metrics, /"trimmedOutputChars":/);
  cleanWorktree(dir, 'exec-integration');
});

test('8. Runs npm --version cleanly across platforms without Windows path-space splitting or DEP0190 warnings', () => {
  const dir = mkTemp();
  const res = spawnSync(
    process.execPath,
    [EXEC_CLI, '--cwd', dir, '--json', '--', 'npm', '--version'],
    { encoding: 'utf8', windowsHide: true },
  );
  assert.equal(res.status, 0, `stderr=${res.stderr}\nstdout=${res.stdout}`);
  assert.doesNotMatch(res.stderr, /DEP0190/i);
  const parsed = JSON.parse(res.stdout);
  assert.equal(parsed.exitCode, 0);
  assert.match(parsed.output, /\d+\.\d+\.\d+/);
});
