import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { evaluateGate } from './hooks/gate-reads.mjs';
import { loadManifest } from './hooks/lib/harness.mjs';
import { defaultBudget, evaluateCommand, loadBudget } from './hooks/lib/machine-budget.mjs';
import { collectDomainRequirements, resolveReadDomains } from './hooks/lib/matcher.mjs';
import { recordRead } from './hooks/lib/state.mjs';
import { runInstall } from './install.mjs';

const temps = [];
const prevRegistryEnv = process.env.AGENTS_REGISTRY_PATH;
function mkTemp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pingelo-friction-'));
  temps.push(dir);
  return dir;
}
after(() => {
  if (prevRegistryEnv === undefined) delete process.env.AGENTS_REGISTRY_PATH;
  else process.env.AGENTS_REGISTRY_PATH = prevRegistryEnv;
  for (const d of temps) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 });
});

test('1. machine-budget ignores heredocs and quoted strings while still catching real heavy commands', () => {
  const budget = defaultBudget(8);
  const lowRam = { freeDiskGB: 50, freeRamGB: 2.2, heavyJobsRunning: 0, releaseFullLto: false, tempOnSystemDrive: false };

  const safeCommands = [
    "cat > docs/validation-report.md <<'EOF'\n# Report\nWe ran docker build and cargo mutants.\nEOF",
    "python - <<'EOF'\ns = open('deploy/smoke.sh').read()\ns = s.replace('docker build -t app .', 'docker compose build')\nEOF",
    "sed -i 's/docker build/docker compose up/' deploy/local/lib.sh",
    'git commit -m "fix docker build and cargo build --release"',
  ];
  for (const cmd of safeCommands) {
    const res = evaluateCommand(cmd, budget, lowRam);
    assert.equal(res.heavy, false, `False positive on: ${cmd}`);
  }

  const realHeavy = [
    'docker build -t pedidos-web:local .',
    'docker compose build',
    'cargo build --release',
    'cargo mutants --timeout 30 --file src/lib.rs',
  ];
  for (const cmd of realHeavy) {
    const res = evaluateCommand(cmd, budget, lowRam);
    assert.equal(res.heavy, true, `Missed real heavy command: ${cmd}`);
    assert.ok(res.reasons.length > 0);
  }
});

test('2. Read-Before-Write scopes requiredReads cleanly, ignores outside paths, and shares verified reads across subagents', () => {
  const repo = mkTemp();
  process.env.AGENTS_REGISTRY_PATH = path.join(repo, '.test-registry.json');
  runInstall([repo, '--agents=claude']);
  const manifest = loadManifest(repo);

  // Plain utility .ts file only requires global (2 files), NOT 10 skills.
  const plainDomains = resolveReadDomains('deploy/fleet/fleet.ts', manifest);
  assert.deepEqual(plainDomains, ['global']);
  const plainReqs = collectDomainRequirements(plainDomains, manifest).requiredReads;
  assert.equal(plainReqs.length, 2);

  // Auth route requires global + security router (3 files total, not 10).
  const authDomains = resolveReadDomains('src/api/auth/login.ts', manifest);
  assert.ok(authDomains.includes('security'));
  assert.equal(collectDomainRequirements(authDomains, manifest).requiredReads.length, 3);

  // Generic webhook service requires global + security (3 files), NOT unrelated integrations skills.
  const webhookDomains = resolveReadDomains('src/services/webhooks.ts', manifest);
  assert.ok(webhookDomains.includes('security'));
  assert.equal(webhookDomains.includes('integrations'), false);
  assert.equal(collectDomainRequirements(webhookDomains, manifest).requiredReads.length, 3);

  // Test file requires global + testing router.
  const testDomains = resolveReadDomains('tests/unit/fleet.test.ts', manifest);
  assert.ok(testDomains.includes('testing'));

  // Path outside projectRoot (e.g. temp scratchpad) is never blocked.
  const outsidePath = path.join(os.tmpdir(), 'claude-scratchpad', 'compose.yaml');
  const outsideRes = evaluateGate({
    projectRoot: repo,
    sessionId: 'sub-outside',
    toolName: 'Write',
    toolKind: 'write',
    paths: [outsidePath],
    payload: { tool_name: 'Write', tool_input: { file_path: outsidePath, content: 'services: {}' } },
    harness: 'claude',
  }, manifest);
  assert.equal(outsideRes.allowed, true);

  // Subagent 1 reads global required files -> Subagent 2 inherits verified SHA-256 reads.
  for (const req of plainReqs) recordRead(repo, 'subagent-1', req);
  const sub2Allowed = evaluateGate({
    projectRoot: repo,
    sessionId: 'subagent-2',
    toolName: 'Edit',
    toolKind: 'write',
    paths: [path.join(repo, 'deploy/fleet/fleet.ts')],
    payload: { tool_name: 'Edit', tool_input: { file_path: 'deploy/fleet/fleet.ts', old_string: 'a', new_string: 'b' } },
    harness: 'claude',
  }, manifest, { PINGELO_EXECUTION_MODE: 'standard' });
  assert.equal(sub2Allowed.allowed, true);

  // Modifying 1 byte of AGENTS.md immediately invalidates shared cache for subagent-2.
  fs.appendFileSync(path.join(repo, 'AGENTS.md'), ' ');
  const sub2Stale = evaluateGate({
    projectRoot: repo,
    sessionId: 'subagent-2',
    toolName: 'Edit',
    toolKind: 'write',
    paths: [path.join(repo, 'deploy/fleet/fleet.ts')],
    payload: { tool_name: 'Edit', tool_input: { file_path: 'deploy/fleet/fleet.ts', old_string: 'a', new_string: 'b' } },
    harness: 'claude',
  }, manifest, { PINGELO_EXECUTION_MODE: 'standard' });
  assert.equal(sub2Stale.allowed, false);
  assert.match(sub2Stale.reason, /modified since last read/);
});

test('3. machine-budget merges defaults -> machine config -> project config -> env overrides', () => {
  const repo = mkTemp();
  const machineFile = path.join(repo, 'machine-budget-global.json');
  fs.writeFileSync(machineFile, JSON.stringify({ mode: 'warn', minFreeRamGB: 1.5, maxJobs: 2 }), 'utf8');

  // Machine config overrides defaults without needing a per-repo file.
  const fromMachine = loadBudget(repo, { PINGELO_MACHINE_BUDGET_PATH: machineFile });
  assert.equal(fromMachine.mode, 'warn');
  assert.equal(fromMachine.minFreeRamGB, 1.5);
  assert.equal(fromMachine.maxJobs, 2);
  assert.equal(fromMachine.maxHeavyJobs, 1);

  // Project config overrides machine config.
  fs.mkdirSync(path.join(repo, '.agents'), { recursive: true });
  fs.writeFileSync(path.join(repo, '.agents', 'machine-budget.json'), JSON.stringify({ minFreeRamGB: 1.0 }), 'utf8');
  const fromProject = loadBudget(repo, { PINGELO_MACHINE_BUDGET_PATH: machineFile });
  assert.equal(fromProject.mode, 'warn');
  assert.equal(fromProject.minFreeRamGB, 1.0);
  assert.equal(fromProject.maxJobs, 2);

  // Env vars override both when set.
  const fromEnv = loadBudget(repo, {
    PINGELO_MACHINE_BUDGET_PATH: machineFile,
    PINGELO_BUDGET_MODE: 'ask',
    PINGELO_MIN_FREE_RAM_GB: '0.8',
  });
  assert.equal(fromEnv.mode, 'ask');
  assert.equal(fromEnv.minFreeRamGB, 0.8);
});
