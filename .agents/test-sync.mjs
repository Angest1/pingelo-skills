import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { loadManifest } from './hooks/lib/harness.mjs';
import { buildSessionMessage } from './hooks/session-start.mjs';

// The assertions are in the default language, whatever this machine uses.
delete process.env.PINGELO_LANG;
// The installer also turns on the pingelo server of this machine when this is set: the suite must not depend on it.
delete process.env.PINGELO_MCP_HOME;

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..');

function git(dir, args) {
  return execFileSync('git', args, {
    cwd: dir,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function initGitRepo(dir, initialBranch = 'main') {
  fs.mkdirSync(dir, { recursive: true });
  git(dir, ['init', '-q', '-b', initialBranch]);
  git(dir, ['config', 'user.name', 'Test Bot']);
  git(dir, ['config', 'user.email', 'test@example.com']);
}

function copyDir(src, dest, skip = new Set()) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d, skip);
    else if (entry.isFile()) fs.copyFileSync(s, d);
  }
}

/**
 * Creates a lightweight real Git Hub repo containing real install.mjs, sync.mjs, sync/*,
 * hooks/*, and a small subset of real skills so E2E tests are fast and hermetic.
 */
function createTempHub(root) {
  const hubDir = path.join(root, 'hub-skills');
  initGitRepo(hubDir, 'main');
  fs.writeFileSync(path.join(hubDir, 'VERSION'), '1.0.0\n', 'utf8');
  fs.mkdirSync(path.join(hubDir, '.agents', 'skills'), { recursive: true });

  // Copy real install.mjs, sync.mjs, sync/, hooks/
  fs.copyFileSync(path.join(REPO_ROOT, '.agents', 'install.mjs'), path.join(hubDir, '.agents', 'install.mjs'));
  fs.copyFileSync(path.join(REPO_ROOT, '.agents', 'sync.mjs'), path.join(hubDir, '.agents', 'sync.mjs'));
  copyDir(path.join(REPO_ROOT, '.agents', 'sync'), path.join(hubDir, '.agents', 'sync'));
  copyDir(path.join(REPO_ROOT, '.agents', 'hooks'), path.join(hubDir, '.agents', 'hooks'), new Set(['.state']));

  // Copy two real skills for realistic testing
  for (const skill of ['implementation', 'minimal-change']) {
    copyDir(
      path.join(REPO_ROOT, '.agents', 'skills', skill),
      path.join(hubDir, '.agents', 'skills', skill),
    );
  }

  git(hubDir, ['add', '.']);
  git(hubDir, ['commit', '-q', '-m', 'chore: initial hub commit']);
  return hubDir;
}

function runNode(scriptPath, args, cwd, env, stdin = '') {
  const t0 = performance.now();
  const res = spawnSync(process.execPath, [scriptPath, ...args], {
    cwd,
    env: { ...process.env, ...env },
    input: stdin,
    encoding: 'utf8',
  });
  return { ...res, durationMs: performance.now() - t0 };
}

test('1. SRP line budget: all sync, installer, hook, and test files <= 400 lines', () => {
  const files = [
    '.agents/sync.mjs',
    '.agents/test-sync.mjs',
    '.agents/install.mjs',
    '.agents/hooks/session-start.mjs',
    ...fs.readdirSync(path.join(REPO_ROOT, '.agents', 'sync')).map((f) => `.agents/sync/${f}`),
  ];
  for (const rel of files) {
    const lineCount = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8').split(/\r?\n/).length;
    assert.ok(lineCount <= 400, `${rel} exceeds 400 lines (${lineCount})`);
  }
});

test('2. Full Hub-and-Spoke E2E lifecycle: migrate, pull, 3-way conflict, leak-guard, promote -> merge -> pull --all, CRLF/LF, and session-start < 100ms', () => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'pingelo-sync-e2e-'));
  const registryPath = path.join(sandbox, 'registry.json');
  const env = { AGENTS_REGISTRY_PATH: registryPath };

  try {
    const hubDir = createTempHub(sandbox);
    const hubSync = path.join(hubDir, '.agents', 'sync.mjs');
    const hubInstall = path.join(hubDir, '.agents', 'install.mjs');

    // --- Setup proyecto-legacy (no skills-lock.json, modified old SKILL.md, legacy .cursor/rules, .agents/local, DESIGN.md) ---
    const legacyDir = path.join(sandbox, 'proyecto-legacy');
    initGitRepo(legacyDir, 'main');
    fs.mkdirSync(path.join(legacyDir, '.agents', 'skills', 'implementation'), { recursive: true });
    fs.writeFileSync(
      path.join(legacyDir, '.agents', 'skills', 'implementation', 'SKILL.md'),
      '# Old Legacy Implementation Skill\nCustom local tweak.\n',
      'utf8',
    );
    fs.mkdirSync(path.join(legacyDir, '.cursor', 'rules'), { recursive: true });
    fs.writeFileSync(path.join(legacyDir, '.cursor', 'rules', 'old-rule.mdc'), '# Old Cursor rule\n', 'utf8');
    fs.mkdirSync(path.join(legacyDir, '.agents', 'local'), { recursive: true });
    fs.writeFileSync(path.join(legacyDir, '.agents', 'local', 'private-notes.md'), 'Keep private!\n', 'utf8');
    fs.writeFileSync(path.join(legacyDir, 'DESIGN.md'), '# Legacy Design System\n', 'utf8');

    // --- 2a. migrate on legacy project ---
    const mig = runNode(hubSync, ['migrate', legacyDir], hubDir, env);
    assert.equal(mig.status, 0, mig.stderr);

    const backupDirs = fs
      .readdirSync(path.join(legacyDir, '.agents'))
      .filter((n) => n.startsWith('.backup-migrate-'));
    assert.equal(backupDirs.length, 1, 'Expected exactly one .backup-migrate-* directory');
    const backupSkill = path.join(
      legacyDir,
      '.agents',
      backupDirs[0],
      '.agents',
      'skills',
      'implementation',
      'SKILL.md',
    );
    assert.ok(fs.existsSync(backupSkill), 'Differing legacy SKILL.md must be backed up');
    assert.match(fs.readFileSync(backupSkill, 'utf8'), /Custom local tweak/);
    assert.ok(
      fs.existsSync(path.join(legacyDir, '.agents', backupDirs[0], '.cursor', 'rules', 'old-rule.mdc')),
      'Legacy .cursor/rules file must be backed up',
    );
    assert.ok(
      fs.existsSync(path.join(legacyDir, '.cursor', 'rules', 'old-rule.mdc')),
      'External legacy folder must NOT be auto-deleted (D-003)',
    );
    assert.ok(fs.existsSync(path.join(legacyDir, '.agents', 'skills-lock.json')), 'skills-lock.json must be created');
    assert.ok(fs.existsSync(path.join(legacyDir, '.agents', 'local', 'candidates')), '.agents/local/candidates/ must exist');
    assert.equal(fs.readFileSync(path.join(legacyDir, '.agents', 'local', 'private-notes.md'), 'utf8'), 'Keep private!\n');
    assert.equal(fs.readFileSync(path.join(legacyDir, 'DESIGN.md'), 'utf8'), '# Legacy Design System\n');

    const regAfterMig = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
    assert.ok(regAfterMig.projects.some((p) => p.name === 'proyecto-legacy'), 'proyecto-legacy must be registered');

    // --- Setup proyecto-b via install.mjs ---
    const projB = path.join(sandbox, 'proyecto-b');
    initGitRepo(projB, 'main');
    fs.writeFileSync(path.join(projB, 'package.json'), JSON.stringify({ name: 'proyecto-b' }, null, 2));
    const instB = runNode(hubInstall, [projB], hubDir, env);
    assert.equal(instB.status, 0, instB.stderr);

    // --- 2b. Clean pull ---
    const hubSkillPath = path.join(hubDir, '.agents', 'skills', 'minimal-change', 'SKILL.md');
    fs.appendFileSync(hubSkillPath, '\n<!-- hub-update-v2 -->\n', 'utf8');
    git(hubDir, ['add', '.']);
    git(hubDir, ['commit', '-q', '-m', 'docs(skills): update minimal-change']);
    const hubCommit2 = git(hubDir, ['rev-parse', 'HEAD']);

    const pullB = runNode(path.join(projB, '.agents', 'sync.mjs'), ['pull'], projB, env);
    assert.equal(pullB.status, 0, pullB.stderr);
    const lockB = JSON.parse(fs.readFileSync(path.join(projB, '.agents', 'skills-lock.json'), 'utf8'));
    assert.equal(lockB.syncedCommit, hubCommit2);
    assert.match(
      fs.readFileSync(path.join(projB, '.agents', 'skills', 'minimal-change', 'SKILL.md'), 'utf8'),
      /hub-update-v2/,
    );

    // --- 2c. 3-way conflict preservation ---
    const projBSkill = path.join(projB, '.agents', 'skills', 'minimal-change', 'SKILL.md');
    fs.appendFileSync(projBSkill, '\n<!-- local-conflict-edit -->\n', 'utf8');
    fs.appendFileSync(hubSkillPath, '\n<!-- hub-conflict-edit -->\n', 'utf8');
    git(hubDir, ['add', '.']);
    git(hubDir, ['commit', '-q', '-m', 'docs(skills): conflicting hub edit']);

    const conflictPull = runNode(path.join(projB, '.agents', 'sync.mjs'), ['pull'], projB, env);
    assert.notEqual(conflictPull.status, 0, 'Pull with unresolved conflict must exit non-zero (D-001)');
    assert.match(conflictPull.stderr, /\[CONFLICT\]/);
    assert.match(fs.readFileSync(projBSkill, 'utf8'), /local-conflict-edit/, 'Local file must NOT be overwritten');
    assert.ok(fs.existsSync(`${projBSkill}.hub-incoming`), '.hub-incoming file must be created');
    assert.match(fs.readFileSync(`${projBSkill}.hub-incoming`, 'utf8'), /hub-conflict-edit/);

    // Resolve conflict cleanly using --force so we can test promote cleanly next
    const forcePull = runNode(path.join(projB, '.agents', 'sync.mjs'), ['pull', '--force'], projB, env);
    assert.equal(forcePull.status, 0, forcePull.stderr);
    assert.equal(fs.existsSync(`${projBSkill}.hub-incoming`), false, 'pull --force must remove the stale .hub-incoming copy');

    // --- 2d. Anti-leak guard in promote ---
    const projBImpl = path.join(projB, '.agents', 'skills', 'implementation', 'SKILL.md');
    const cleanImplBase = fs.readFileSync(projBImpl, 'utf8');
    fs.writeFileSync(
      projBImpl,
      `${cleanImplBase}\n# Bad leak for proyecto-b\nPath: C:\\Users\\dev\\secreto\\token.txt\n`,
      'utf8',
    );
    const leakedPromote = runNode(path.join(projB, '.agents', 'sync.mjs'), ['promote'], projB, env);
    assert.notEqual(leakedPromote.status, 0, 'Promote must block when leaks are detected');
    assert.match(leakedPromote.stderr, /\[LEAK-GUARD\]/);
    assert.match(leakedPromote.stderr, /implementation\/SKILL\.md:\d+/);
    assert.match(leakedPromote.stderr, /Absolute Windows user path/);
    assert.match(leakedPromote.stderr, /proyecto-b/);

    // --- 2e. Full round-trip: clean promote -> merge in Hub -> pull --all ---
    fs.writeFileSync(
      projBImpl,
      `${cleanImplBase}\n<!-- agnostic-improvement-from-spoke -->\n`,
      'utf8',
    );
    const cleanPromote = runNode(path.join(projB, '.agents', 'sync.mjs'), ['promote'], projB, env);
    assert.equal(cleanPromote.status, 0, cleanPromote.stderr);

    const promotedBranch = git(hubDir, ['rev-parse', '--abbrev-ref', 'HEAD']);
    assert.match(promotedBranch, /^feat\/promote-proyecto-b-/);

    // Merge promoted branch into Hub main
    git(hubDir, ['checkout', '-q', 'main']);
    git(hubDir, ['merge', '-q', '--no-ff', promotedBranch, '-m', 'merge: promoted improvement']);

    // Propagate to all registered projects via pull --all
    const pullAll = runNode(hubSync, ['pull', '--all'], hubDir, env);
    assert.equal(pullAll.status, 0, pullAll.stderr);
    assert.match(
      fs.readFileSync(path.join(legacyDir, '.agents', 'skills', 'implementation', 'SKILL.md'), 'utf8'),
      /agnostic-improvement-from-spoke/,
      'proyecto-legacy must receive the promoted improvement via pull --all',
    );
    assert.equal(
      fs.readFileSync(path.join(legacyDir, '.agents', 'local', 'private-notes.md'), 'utf8'),
      'Keep private!\n',
      '.agents/local/ must never be touched by pull --all',
    );
    assert.equal(
      fs.readFileSync(path.join(legacyDir, 'DESIGN.md'), 'utf8'),
      '# Legacy Design System\n',
      'DESIGN.md must never be touched by pull --all',
    );

    // --- 2f. CRLF/LF normalization (zero false positive in status) ---
    const legacyImpl = path.join(legacyDir, '.agents', 'skills', 'implementation', 'SKILL.md');
    const lfText = fs.readFileSync(legacyImpl, 'utf8').replace(/\r\n/g, '\n');
    fs.writeFileSync(legacyImpl, lfText.replace(/\n/g, '\r\n'), 'utf8');
    const statusCrlf = runNode(hubSync, ['status', legacyDir], hubDir, env);
    assert.equal(statusCrlf.status, 0, statusCrlf.stderr);
    assert.match(statusCrlf.stdout, /proyecto-legacy\s+\S+\s+\S+\s+UP-TO-DATE\s+0\s+0\s+0/);

    // --- 2g. session-start.mjs passive drift & local-discovery notices (< 100ms) ---
    // Make Hub move 1 commit ahead AND create a local modification in proyecto-legacy
    fs.appendFileSync(hubSkillPath, '\n<!-- hub-ahead-for-session-start -->\n', 'utf8');
    git(hubDir, ['add', '.']);
    git(hubDir, ['commit', '-q', '-m', 'docs(skills): ahead commit for session-start']);
    fs.appendFileSync(legacyImpl, '\n<!-- local-edit-for-session-start -->\n', 'utf8');

    const hookPayload = JSON.stringify({ hook_event_name: 'SessionStart', session_id: 'sync-test' });
    const sessionScript = path.join(legacyDir, '.agents', 'hooks', 'session-start.mjs');
    const hookRun = runNode(sessionScript, [], legacyDir, env, hookPayload);
    assert.equal(hookRun.status, 0, hookRun.stderr);
    assert.match(hookRun.stdout, /\[skills-sync\] Skills out of date/);
    assert.match(hookRun.stdout, /\[skills-sync\] 1 local improvements not promoted to the Hub/);

    // Measure passive check execution time in-process (excluding Windows node.exe cold spawn)
    const legacyManifest = loadManifest(legacyDir);
    const t0 = performance.now();
    const msg = buildSessionMessage(legacyDir, legacyManifest);
    const checkMs = performance.now() - t0;
    assert.match(msg, /\[skills-sync\] Skills out of date/);
    assert.match(msg, /\[skills-sync\] 1 local improvements not promoted to the Hub/);
    assert.ok(checkMs < 100, `buildSessionMessage passive check took ${checkMs.toFixed(1)}ms (>= 100ms)`);
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test('3. migrate & pull never lock or delete project-owned skills (even with stale lock entries)', () => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'pingelo-sync-proj-skills-'));
  const registryPath = path.join(sandbox, 'registry.json');
  const env = { AGENTS_REGISTRY_PATH: registryPath };

  try {
    const hubDir = createTempHub(sandbox);
    const hubSync = path.join(hubDir, '.agents', 'sync.mjs');
    const spokeDir = path.join(sandbox, 'spoke-with-custom-skills');
    initGitRepo(spokeDir, 'main');

    const customRel = '.agents/skills/custom-domain-skill/SKILL.md';
    const customAbs = path.join(spokeDir, customRel);
    fs.mkdirSync(path.dirname(customAbs), { recursive: true });
    fs.writeFileSync(
      customAbs,
      '---\nname: custom-domain-skill\ndescription: Project-specific skill owned by this repo.\nmetadata:\n  kind: project\n---\n# Custom\n',
      'utf8',
    );

    const mig = runNode(hubSync, ['migrate', spokeDir, '--agents=claude'], hubDir, env);
    assert.equal(mig.status, 0, mig.stderr);

    const lockPath = path.join(spokeDir, '.agents', 'skills-lock.json');
    const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    assert.equal(lock.files[customRel], undefined, 'migrate/install must NOT record project-owned skills in skills-lock.json');

    const pull1 = runNode(hubSync, ['pull', spokeDir], hubDir, env);
    assert.equal(pull1.status, 0, pull1.stderr);
    assert.ok(fs.existsSync(customAbs), 'pull must preserve project-owned skills');

    // Defense-in-depth: simulate a legacy lockfile that erroneously recorded a kind: project skill
    lock.files[customRel] = 'sha256:0000000000000000000000000000000000000000000000000000000000000000';
    fs.writeFileSync(lockPath, JSON.stringify(lock, null, 2), 'utf8');
    const pull2 = runNode(hubSync, ['pull', spokeDir], hubDir, env);
    assert.equal(pull2.status, 0, pull2.stderr);
    assert.ok(fs.existsSync(customAbs), 'pull must never delete a kind: project skill even if erroneously listed in lock');
    const lockAfter = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    assert.equal(lockAfter.files[customRel], undefined, 'stale kind: project entry must be purged from lockfile');
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test('4. pull updates hub scripts/audit into the project .agents/audit (mapped root) and records it in the lock', () => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'pingelo-sync-audit-'));
  const env = { AGENTS_REGISTRY_PATH: path.join(sandbox, 'registry.json') };
  try {
    const hubDir = createTempHub(sandbox);
    const hubSync = path.join(hubDir, '.agents', 'sync.mjs');
    fs.mkdirSync(path.join(hubDir, 'scripts', 'audit'), { recursive: true });
    fs.writeFileSync(path.join(hubDir, 'scripts', 'audit', 'check.sh'), 'echo v1\n', 'utf8');
    git(hubDir, ['add', '.']);
    git(hubDir, ['commit', '-q', '-m', 'audit v1']);
    const spokeDir = path.join(sandbox, 'spoke');
    initGitRepo(spokeDir, 'main');
    assert.equal(runNode(hubSync, ['migrate', spokeDir, '--agents=claude'], hubDir, env).status, 0);
    const local = path.join(spokeDir, '.agents', 'audit', 'check.sh');
    assert.equal(fs.readFileSync(local, 'utf8'), 'echo v1\n', 'install copies scripts/audit');

    fs.writeFileSync(path.join(hubDir, 'scripts', 'audit', 'check.sh'), 'echo v2\n', 'utf8');
    fs.writeFileSync(path.join(hubDir, 'scripts', 'audit', 'new.py'), 'print(1)\n', 'utf8');
    git(hubDir, ['add', '.']);
    git(hubDir, ['commit', '-q', '-m', 'audit v2']);
    const pull = runNode(hubSync, ['pull', spokeDir], hubDir, env);
    assert.equal(pull.status, 0, pull.stderr);
    assert.equal(fs.readFileSync(local, 'utf8'), 'echo v2\n', 'pull updates a mapped file');
    assert.ok(fs.existsSync(path.join(spokeDir, '.agents', 'audit', 'new.py')), 'pull adds a new mapped file');
    const lock = JSON.parse(fs.readFileSync(path.join(spokeDir, '.agents', 'skills-lock.json'), 'utf8'));
    assert.ok(lock.files['.agents/audit/new.py'], 'lock records the project path');
    assert.equal(lock.files['scripts/audit/new.py'], undefined, 'lock never records the hub path');
    assert.equal(fs.existsSync(path.join(spokeDir, 'scripts')), false, 'nothing is written under the project scripts/');
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});
