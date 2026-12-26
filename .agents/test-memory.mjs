import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { auditFile } from './hooks/audit-rules.mjs';
import { loadManifest, loadRuleCatalog } from './hooks/lib/harness.mjs';
import { MEMORY_FIXTURES } from './hooks/lib/test-fixtures-memory.mjs';
import { getAllStaticRuleIds } from './hooks/rules/index.mjs';

// The installer also turns on the pingelo server of this machine when this is set: the suite must not depend on it.
delete process.env.PINGELO_MCP_HOME;
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..');
const INSTALLER = path.join(REPO_ROOT, '.agents', 'install.mjs');
const SYNC_CLI = path.join(REPO_ROOT, '.agents', 'sync.mjs');
const MANIFEST = loadManifest(REPO_ROOT);
const CATALOG = loadRuleCatalog(REPO_ROOT);

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function initGitRepo(dir) {
  execFileSync('git', ['init', '-q'], { cwd: dir });
  execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: dir });
  execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: dir });
}

function runNode(scriptAbs, args = [], opts = {}) {
  const t0 = performance.now();
  const res = spawnSync(process.execPath, [scriptAbs, ...args], {
    cwd: opts.cwd || REPO_ROOT,
    input: opts.input,
    env: opts.env || process.env,
    encoding: 'utf8',
  });
  return { ...res, durationMs: performance.now() - t0 };
}

function writeFile(root, rel, content) {
  const abs = path.join(root, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
  return abs;
}

test('1. Non-destructive scaffolding in install.mjs: creates MEMORY.md once, preserves user edits, wires PreCompact & bridges', () => {
  const tmp = makeTempDir('pingelo-mem-install-');
  const env = { ...process.env, AGENTS_REGISTRY_PATH: path.join(tmp, '.registry.json') };
  try {
    initGitRepo(tmp);
    const first = runNode(INSTALLER, [tmp, '--versioned'], { env });
    assert.equal(first.status, 0, first.stderr);

    const memPath = path.join(tmp, '.agents', 'memory', 'MEMORY.md');
    const topicsDir = path.join(tmp, '.agents', 'memory', 'topics');
    assert.ok(fs.existsSync(memPath), 'MEMORY.md should be scaffolded on fresh install');
    assert.ok(fs.existsSync(topicsDir), 'topics/ directory should be created');
    assert.ok(fs.existsSync(path.join(tmp, '.agents', 'skills', 'memory-protocol', 'SKILL.md')));
    assert.ok(fs.existsSync(path.join(tmp, '.agents', 'hooks', 'pre-compact.mjs')));

    const gitignore = fs.readFileSync(path.join(tmp, '.gitignore'), 'utf8');
    assert.match(gitignore, /^\.agents\/local\/HANDOFF\.md$/m);
    assert.match(gitignore, /^\.agents\/local\/MEMORY\.local\.md$/m);
    assert.doesNotMatch(gitignore, /^\.agents\/memory/m, '.agents/memory/ must stay Git-tracked');

    const claudeCfg = JSON.parse(fs.readFileSync(path.join(tmp, '.claude', 'settings.json'), 'utf8'));
    assert.ok(JSON.stringify(claudeCfg.hooks?.PreCompact || []).includes('pre-compact.mjs'));

    for (const bridge of ['AGENTS.md', 'CLAUDE.md', '.gemini/GEMINI.md', '.cursor/rules/00-agent-skills.mdc']) {
      const txt = fs.readFileSync(path.join(tmp, bridge), 'utf8');
      assert.match(txt, /\.agents\/memory\/MEMORY\.md/, `${bridge} must point to MEMORY.md`);
      assert.match(txt, /\.agents\/skills\/memory-protocol\/SKILL\.md/, `${bridge} must point to memory-protocol/SKILL.md`);
    }

    const customContent = '# Project Memory Index\n\n## Gotchas\n- [Custom](topics/custom.md) — User owned.\n';
    fs.writeFileSync(memPath, customContent, 'utf8');
    const second = runNode(INSTALLER, [tmp], { env });
    assert.equal(second.status, 0, second.stderr);
    assert.equal(fs.readFileSync(memPath, 'utf8'), customContent, 'Re-running install.mjs must never overwrite MEMORY.md');

    const check = runNode(INSTALLER, [tmp, '--check'], { env });
    assert.equal(check.status, 0, check.stderr);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('2. sync.mjs pull & migrate protect .agents/memory/** and preserve legacy memory paths', () => {
  const root = makeTempDir('pingelo-mem-sync-');
  const hubDir = path.join(root, 'hub');
  const projDir = path.join(root, 'proj');
  const legacyDir = path.join(root, 'legacy');
  const env = { ...process.env, AGENTS_REGISTRY_PATH: path.join(root, '.registry.json') };
  try {
    fs.mkdirSync(hubDir, { recursive: true });
    fs.cpSync(path.join(REPO_ROOT, '.agents'), path.join(hubDir, '.agents'), {
      recursive: true,
      filter: (src) => !src.includes(`${path.sep}.state`),
    });
    writeFile(hubDir, 'VERSION', '1.0.0\n');
    initGitRepo(hubDir);
    execFileSync('git', ['add', '-A'], { cwd: hubDir });
    execFileSync('git', ['commit', '-q', '-m', 'init hub'], { cwd: hubDir });

    fs.mkdirSync(projDir, { recursive: true });
    initGitRepo(projDir);
    const inst = runNode(path.join(hubDir, '.agents', 'install.mjs'), [projDir], { env });
    assert.equal(inst.status, 0, inst.stderr);

    const userIndex = '# Project Memory Index\n- [DB](topics/db.md) — Pool rule.\n';
    const userTopic = '---\nid: db\ntype: gotcha\ndescription: Pool rule.\nlast_verified: 2026-12-14\nanchors:\n  - AGENTS.md\n---\n';
    writeFile(projDir, '.agents/memory/MEMORY.md', userIndex);
    writeFile(projDir, '.agents/memory/topics/db.md', userTopic);

    // Modify Hub skill and commit
    const hubSkill = path.join(hubDir, '.agents', 'skills', 'memory-protocol', 'references', 'memory-rules.md');
    fs.appendFileSync(hubSkill, '\n<!-- hub update -->\n', 'utf8');
    execFileSync('git', ['add', '-A'], { cwd: hubDir });
    execFileSync('git', ['commit', '-q', '-m', 'hub update'], { cwd: hubDir });

    const pull = runNode(path.join(hubDir, '.agents', 'sync.mjs'), ['pull', projDir, `--hub=${hubDir}`], { env });
    assert.equal(pull.status, 0, pull.stderr);
    assert.match(pull.stdout, /0 conflict\(s\)/);
    assert.equal(fs.readFileSync(path.join(projDir, '.agents/memory/MEMORY.md'), 'utf8'), userIndex);
    assert.equal(fs.readFileSync(path.join(projDir, '.agents/memory/topics/db.md'), 'utf8'), userTopic);

    // Legacy project with root MEMORY.md and memory-bank/
    fs.mkdirSync(legacyDir, { recursive: true });
    initGitRepo(legacyDir);
    writeFile(legacyDir, 'MEMORY.md', '# Old root memory\n');
    writeFile(legacyDir, 'memory-bank/notes.md', '# Old bank\n');
    const mig = runNode(SYNC_CLI, ['migrate', legacyDir, `--hub=${hubDir}`], { env });
    assert.equal(mig.status, 0, mig.stderr);
    assert.match(mig.stdout, /legacy memory path\(s\) preserved untouched: MEMORY\.md, memory-bank/i);
    assert.equal(fs.readFileSync(path.join(legacyDir, 'MEMORY.md'), 'utf8'), '# Old root memory\n');
    assert.equal(fs.readFileSync(path.join(legacyDir, 'memory-bank/notes.md'), 'utf8'), '# Old bank\n');
    assert.ok(fs.existsSync(path.join(legacyDir, '.agents/memory/MEMORY.md')));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('3. session-start.mjs & pre-compact.mjs inject memory index, active handoff alert, and run in < 100ms', () => {
  const tmp = makeTempDir('pingelo-mem-hooks-');
  const env = { ...process.env, AGENTS_REGISTRY_PATH: path.join(tmp, '.registry.json') };
  try {
    initGitRepo(tmp);
    assert.equal(runNode(INSTALLER, [tmp], { env }).status, 0);

    // Untouched template HANDOFF.md should NOT trigger active handoff alert
    const tpl = fs.readFileSync(path.join(REPO_ROOT, '.agents/skills/memory-protocol/templates/HANDOFF.md'), 'utf8');
    writeFile(tmp, '.agents/local/HANDOFF.md', tpl);
    const ssTemplate = runNode(path.join(tmp, '.agents/hooks/session-start.mjs'), [], {
      cwd: tmp,
      input: JSON.stringify({ hook_event_name: 'SessionStart', cwd: tmp }),
    });
    assert.equal(ssTemplate.status, 0);
    assert.doesNotMatch(ssTemplate.stdout, /MEMORY-HANDOFF: ACTIVE/);

    // Active HANDOFF + MEMORY.local.md + >150 lines MEMORY.md
    writeFile(tmp, '.agents/local/HANDOFF.md', '# Session Handoff\n\n## Current Goal\nFinish OAuth callback fix.\n');
    writeFile(tmp, '.agents/local/MEMORY.local.md', 'Local port: 5439\n');
    const longIndex = ['# Project Memory Index', ...Array.from({ length: 160 }, (_, i) => `- Entry ${i + 1}`)].join('\n');
    writeFile(tmp, '.agents/memory/MEMORY.md', longIndex);

    // One warm-up, then the median of 3 spawns, as in test-hooks: one cold Node start on a busy machine is not the hook's cost.
    const runSessionStart = () => runNode(path.join(tmp, '.agents/hooks/session-start.mjs'), [], {
      cwd: tmp,
      input: JSON.stringify({ hook_event_name: 'SessionStart', cwd: tmp }),
    });
    runSessionStart(); // warm-up: the first spawn pays the cold file cache (TST-01.22)
    const ssRuns = [runSessionStart(), runSessionStart(), runSessionStart()].sort((x, y) => x.durationMs - y.durationMs);
    const ss = ssRuns[1];
    // The budget is the hook's own cost: subtract a bare Node start measured the same way, at the same moment.
    const bare = () => runNode('-e', [''], { cwd: tmp, input: '' });
    bare();
    const nodeStartMs = [bare(), bare(), bare()].map((r) => r.durationMs).sort((x, y) => x - y)[1];
    for (const r of ssRuns) assert.equal(r.status, 0);
    assert.match(ss.stdout, /MEMORY-HANDOFF: ACTIVE/);
    assert.match(ss.stdout, /MEMORY-LOCAL/);
    assert.match(ss.stdout, /PROJECT MEMORY INDEX/);
    assert.match(ss.stdout, /MEMORY-WARN/);
    assert.ok(ss.durationMs - nodeStartMs < 100, `session-start.mjs took ${(ss.durationMs - nodeStartMs).toFixed(1)}ms over a bare Node start of ${nodeStartMs.toFixed(1)}ms (median of 3, budget < 100ms)`);

    // PreCompact hook detects modified workspace files and emits flush instructions
    writeFile(tmp, 'src/demo.js', 'export const x = 1;\n');
    execFileSync('git', ['add', 'src/demo.js'], { cwd: tmp });
    execFileSync('git', ['commit', '-q', '-m', 'add demo'], { cwd: tmp });
    writeFile(tmp, 'src/demo.js', 'export const x = 2;\n');
    const runPreCompact = () => runNode(path.join(tmp, '.agents/hooks/pre-compact.mjs'), [], {
      cwd: tmp,
      input: JSON.stringify({ hook_event_name: 'PreCompact', cwd: tmp }),
    });
    runPreCompact(); // warm-up
    const pc = [runPreCompact(), runPreCompact(), runPreCompact()].sort((x, y) => x.durationMs - y.durationMs)[1];
    assert.equal(pc.status, 0);
    assert.match(pc.stdout, /PRE-COMPACT MEMORY FLUSH PROTOCOL/);
    assert.match(pc.stdout, /src\/demo\.js/);
    assert.match(pc.stdout, /"hookEventName":"PreCompact"/);
    assert.ok(pc.durationMs - nodeStartMs < 150, `pre-compact.mjs took ${(pc.durationMs - nodeStartMs).toFixed(1)}ms over a bare Node start (median of 3, budget < 150ms)`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('4. Read-Before-Write gate on memory domain blocks until memory-protocol/SKILL.md is read', () => {
  const tmp = makeTempDir('pingelo-mem-gate-');
  const env = { ...process.env, AGENTS_REGISTRY_PATH: path.join(tmp, '.registry.json') };
  try {
    initGitRepo(tmp);
    assert.equal(runNode(INSTALLER, [tmp], { env }).status, 0);
    const sid = 'mem-gate-session';

    // Attempt to edit topic without reading memory-protocol/SKILL.md -> BLOCK
    const blocked = runNode(path.join(tmp, '.agents/hooks/gate-reads.mjs'), [], {
      cwd: tmp,
      input: JSON.stringify({
        hook_event_name: 'PreToolUse',
        tool_name: 'Edit',
        session_id: sid,
        cwd: tmp,
        tool_input: { file_path: '.agents/memory/topics/gotchas.md' },
      }),
    });
    assert.equal(blocked.status, 2);
    assert.match(blocked.stdout, /"decision":"block"/);
    assert.match(blocked.stderr, /memory-protocol\/SKILL\.md/);

    // Editing ephemeral HANDOFF.md is NOT blocked
    const handoffAllowed = runNode(path.join(tmp, '.agents/hooks/gate-reads.mjs'), [], {
      cwd: tmp,
      input: JSON.stringify({
        hook_event_name: 'PreToolUse',
        tool_name: 'Write',
        session_id: sid,
        cwd: tmp,
        tool_input: { file_path: '.agents/local/HANDOFF.md' },
      }),
    });
    assert.equal(handoffAllowed.status, 0);

    // Track read of memory-protocol/SKILL.md -> ALLOW
    const tracked = runNode(path.join(tmp, '.agents/hooks/track-reads.mjs'), [], {
      cwd: tmp,
      input: JSON.stringify({
        hook_event_name: 'PostToolUse',
        tool_name: 'Read',
        session_id: sid,
        cwd: tmp,
        tool_input: { file_path: '.agents/skills/memory-protocol/SKILL.md' },
      }),
    });
    assert.equal(tracked.status, 0);

    const allowed = runNode(path.join(tmp, '.agents/hooks/gate-reads.mjs'), [], {
      cwd: tmp,
      input: JSON.stringify({
        hook_event_name: 'PreToolUse',
        tool_name: 'Edit',
        session_id: sid,
        cwd: tmp,
        tool_input: { file_path: '.agents/memory/topics/gotchas.md' },
      }),
    });
    assert.equal(allowed.status, 0, allowed.stderr);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('5. All 7 rules in rules/memory.mjs: dirty fixtures trigger exact rule-id, clean fixtures exit 0', () => {
  const catalogIds = new Set([...CATALOG.rules.map((r) => r.id), ...getAllStaticRuleIds()]);
  const emptyExceptions = new Set();

  for (const fx of MEMORY_FIXTURES) {
    const tmp = makeTempDir('pingelo-mem-rule-');
    try {
      for (const [rel, body] of Object.entries(fx.setupFiles || {})) {
        writeFile(tmp, rel, body);
      }
      const dirty = auditFile({
        projectRoot: tmp,
        relPath: fx.file,
        content: fx.dirty,
        manifest: MANIFEST,
        catalogIds,
        designExceptions: emptyExceptions,
      });
      const hit = dirty.findings.find((f) => f.ruleId === fx.ruleId);
      assert.ok(hit, `Expected dirty fixture to trigger ${fx.ruleId}`);

      const clean = auditFile({
        projectRoot: tmp,
        relPath: fx.file,
        content: fx.clean,
        manifest: MANIFEST,
        catalogIds,
        designExceptions: emptyExceptions,
      });
      assert.equal(clean.findings.length, 0, `Expected 0 findings on clean fixture for ${fx.ruleId}: ${JSON.stringify(clean.findings)}`);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }

  // Extra checks: warn band (151..180) + secret scanning in .agents/local/HANDOFF.md + CLI exit 0 on clean memory
  const tmp = makeTempDir('pingelo-mem-extra-');
  const env = { ...process.env, AGENTS_REGISTRY_PATH: path.join(tmp, '.registry.json') };
  try {
    initGitRepo(tmp);
    assert.equal(runNode(INSTALLER, [tmp], { env }).status, 0);

    const warnIndex = Array.from({ length: 155 }, (_, i) => `# Line ${i + 1}`).join('\n');
    const warnRes = auditFile({
      projectRoot: tmp,
      relPath: '.agents/memory/MEMORY.md',
      content: warnIndex,
      manifest: MANIFEST,
      catalogIds,
      designExceptions: emptyExceptions,
    });
    const warnHit = warnRes.findings.find((f) => f.ruleId === 'memory-index-line-limit');
    assert.equal(warnHit?.severity, 'warn');

    const fakeOpenAiKey = 'sk-proj-' + '1234567890abcdefghijklmnop';
    const handoffSecret = auditFile({
      projectRoot: tmp,
      relPath: '.agents/local/HANDOFF.md',
      content: `# Handoff\nKey: ${fakeOpenAiKey}\n`,
      manifest: MANIFEST,
      catalogIds,
      designExceptions: emptyExceptions,
    });
    assert.ok(handoffSecret.findings.some((f) => f.ruleId === 'memory-no-secrets'));

    // Clean CLI audit exits 0
    writeFile(tmp, 'src/app.js', 'export const ok = true;\n');
    writeFile(tmp, '.agents/memory/topics/clean.md', '---\nid: clean\ntype: feedback\ndescription: Clean topic.\nlast_verified: 2026-12-14\nanchors:\n  - src/app.js\n---\n\n# Clean\n');
    writeFile(tmp, '.agents/memory/MEMORY.md', '# Project Memory Index\n\n## Feedback\n- [Clean](topics/clean.md) — Clean topic.\n');
    const cliClean = runNode(path.join(tmp, '.agents/hooks/audit-rules.mjs'), [
      '--files',
      '.agents/memory/MEMORY.md',
      '.agents/memory/topics/clean.md',
    ], { cwd: tmp });
    assert.equal(cliClean.status, 0, cliClean.stdout + cliClean.stderr);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
