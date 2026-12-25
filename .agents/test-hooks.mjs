import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { auditFile } from './hooks/audit-rules.mjs';
import { loadManifest, loadRuleCatalog } from './hooks/lib/harness.mjs';
import { loadDesignExceptions } from './hooks/lib/ignore.mjs';
import { computeNormalizedHash } from './hooks/lib/state.mjs';
import { defaultBudget, evaluateCommand } from './hooks/lib/machine-budget.mjs';
import { CORE_DOMAIN_FIXTURES } from './hooks/lib/test-fixtures-core.mjs';
import { MEMORY_FIXTURES } from './hooks/lib/test-fixtures-memory.mjs';
import { UI_AND_GLOBAL_FIXTURES } from './hooks/lib/test-fixtures-ui.mjs';
import { getAllStaticRuleIds } from './hooks/rules/index.mjs';

// The installer also turns on the pingelo server of this machine when this is set: the suite must not depend on it.
delete process.env.PINGELO_MCP_HOME;
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..');
const MANIFEST = loadManifest(REPO_ROOT);
const CATALOG = loadRuleCatalog(REPO_ROOT);
const ALL_FIXTURES = [...UI_AND_GLOBAL_FIXTURES, ...CORE_DOMAIN_FIXTURES, ...MEMORY_FIXTURES];

function runHookScript(scriptRel, payload, cwd = REPO_ROOT) {
  const script = path.join(cwd, scriptRel);
  const t0 = performance.now();
  const res = spawnSync(process.execPath, [script], {
    cwd,
    input: JSON.stringify(payload),
    encoding: 'utf8',
  });
  return { ...res, durationMs: performance.now() - t0 };
}

function makeTempProject() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pingelo-hooks-test-'));
  execFileSync('git', ['init', '-q'], { cwd: dir });
  return dir;
}

test('1. Catalog & manifest integrity: zero orphaned skills, remediations, or static rules, and all files <= 400 lines', () => {
  const manifestSkills = new Set();
  const manifestRems = new Set();
  for (const cfg of Object.values(MANIFEST.domains)) {
    for (const s of cfg.skills || []) manifestSkills.add(s);
    for (const r of cfg.remediations || []) manifestRems.add(r);
  }
  const catalogSources = new Set(CATALOG.rules.map((r) => r.source));

  const diskSkills = fs
    .readdirSync(path.join(REPO_ROOT, '.agents', 'skills'))
    .filter((d) => fs.existsSync(path.join(REPO_ROOT, '.agents', 'skills', d, 'SKILL.md')))
    .map((d) => `.agents/skills/${d}/SKILL.md`);
  for (const s of diskSkills) {
    assert.ok(manifestSkills.has(s) && catalogSources.has(s), `Orphaned skill: ${s}`);
  }

  const diskRems = fs
    .readdirSync(path.join(REPO_ROOT, 'prompts', 'remediation'))
    .filter((f) => f.endsWith('.md') && f !== 'README.md')
    .map((f) => `prompts/remediation/${f}`);
  for (const r of diskRems) {
    assert.ok(manifestRems.has(r) && catalogSources.has(r), `Orphaned remediation: ${r}`);
  }

  const activeStatic = getAllStaticRuleIds();
  const catalogStatic = CATALOG.rules.filter((r) => r.enforcement !== 'gate-and-checklist');
  for (const r of catalogStatic) {
    assert.ok(activeStatic.has(r.id), `Static rule not registered in rules/index.mjs: ${r.id}`);
  }
  assert.equal(ALL_FIXTURES.length, activeStatic.size, 'Every static rule must have a dirty + clean test fixture');

  // Verify SRP line budget (<= 400 lines) across all created hook/installer/test files
  const filesToCheck = [
    '.agents/install.mjs',
    '.agents/test-hooks.mjs',
    '.agents/test-memory.mjs',
    '.agents/hooks/manifest.json',
    '.agents/hooks/rule-catalog.json',
    '.agents/hooks/session-start.mjs',
    '.agents/hooks/pre-compact.mjs',
    '.agents/hooks/track-reads.mjs',
    '.agents/hooks/gate-reads.mjs',
    '.agents/hooks/heavy-command-guard.mjs',
    '.agents/hooks/audit-rules.mjs',
    ...fs.readdirSync(path.join(REPO_ROOT, '.agents/hooks/lib')).map((f) => `.agents/hooks/lib/${f}`),
    ...fs.readdirSync(path.join(REPO_ROOT, '.agents/hooks/rules')).map((f) => `.agents/hooks/rules/${f}`),
  ];
  for (const rel of filesToCheck) {
    const lines = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8').split(/\r?\n/).length;
    assert.ok(lines <= 400, `${rel} exceeds 400 lines (${lines})`);
  }
});

test('2. Read-Before-Write multi-domain gate (Claude, Gemini, Cursor), SHA-256 invalidation & CRLF/LF normalization', () => {
  const tmp = makeTempProject();
  try {
    const env = { ...process.env, AGENTS_REGISTRY_PATH: path.join(tmp, '.test-registry.json') };
    execFileSync(process.execPath, [path.join(REPO_ROOT, '.agents', 'install.mjs'), tmp], { stdio: 'pipe', env });
    const sid = 'test-session-rbw';

    // 2a. Claude Code: attempt to edit a UI file without reading -> MUST BLOCK
    const blockClaude = runHookScript(
      '.agents/hooks/gate-reads.mjs',
      { hook_event_name: 'PreToolUse', tool_name: 'Edit', session_id: sid, tool_input: { file_path: 'src/Button.tsx' } },
      tmp,
    );
    assert.equal(blockClaude.status, 2);
    assert.match(blockClaude.stdout, /"decision":"block"/);
    assert.match(blockClaude.stderr, /ui-ux-core\/SKILL\.md/);

    // 2b. Gemini CLI: read wrong domain only (ops-devops) -> MUST STILL BLOCK UI edit
    runHookScript(
      '.agents/hooks/track-reads.mjs',
      {
        hook_event_name: 'AfterTool',
        tool_name: 'read_many_files',
        conversation_id: sid,
        tool_input: { paths: ['.agents/skills/container-vps-hardening/SKILL.md'] },
      },
      tmp,
    );
    const blockGemini = runHookScript(
      '.agents/hooks/gate-reads.mjs',
      { hook_event_name: 'BeforeTool', tool_name: 'edit_file', conversation_id: sid, tool_input: { Path: 'src/Button.tsx' } },
      tmp,
    );
    assert.equal(blockGemini.status, 2);
    assert.match(blockGemini.stdout, /"decision":"deny"/);

    // 2c. CRLF/LF normalization check
    assert.equal(computeNormalizedHash('a\r\nb\r\n'), computeNormalizedHash('a\nb\n'));

    // 2d. Read all requiredReads for global + ui-ux + security + legal-privacy (all domains matching .tsx)
    const reqs = new Set([
      ...MANIFEST.domains.global.requiredReads,
      ...MANIFEST.domains['ui-ux'].requiredReads,
      ...MANIFEST.domains.security.requiredReads,
      ...MANIFEST.domains['legal-privacy'].requiredReads,
    ]);
    // Convert one required file to CRLF before tracking to prove CRLF/LF invariance
    const uiCorePath = path.join(tmp, '.agents/skills/ui-ux-core/SKILL.md');
    fs.writeFileSync(uiCorePath, fs.readFileSync(uiCorePath, 'utf8').replace(/\n/g, '\r\n'));

    runHookScript(
      '.agents/hooks/track-reads.mjs',
      { hook_event_name: 'AfterTool', tool_name: 'read_many_files', session_id: sid, tool_input: { paths: [...reqs] } },
      tmp,
    );

    // Cursor preToolUse edit -> MUST ALLOW now
    const allowCursor = runHookScript(
      '.agents/hooks/gate-reads.mjs',
      { hook_event_name: 'preToolUse', tool_name: 'StrReplace', session_id: sid, tool_input: { path: 'src/Button.tsx' } },
      tmp,
    );
    assert.equal(allowCursor.status, 0, allowCursor.stderr);

    // 2e. Modify 1 byte in ui-ux-core/SKILL.md -> MUST BLOCK AGAIN due to SHA-256 mismatch
    fs.appendFileSync(uiCorePath, ' ');
    const reblock = runHookScript(
      '.agents/hooks/gate-reads.mjs',
      { hook_event_name: 'PreToolUse', tool_name: 'Edit', session_id: sid, tool_input: { file_path: 'src/Button.tsx' } },
      tmp,
    );
    assert.equal(reblock.status, 2);
    assert.match(reblock.stderr, /modified since last read/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('3. 100% deterministic auditor coverage: dirty & clean fixtures for all static rules + suppressions + DESIGN.md', () => {
  const catalogIds = new Set([...CATALOG.rules.map((r) => r.id), ...getAllStaticRuleIds()]);
  const emptyExceptions = new Set();

  for (const fx of ALL_FIXTURES) {
    let fixtureRoot = REPO_ROOT;
    let tempDir = null;
    if (fx.setupFiles) {
      tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pingelo-fx-'));
      fixtureRoot = tempDir;
      for (const [rel, body] of Object.entries(fx.setupFiles)) {
        const abs = path.join(tempDir, rel);
        fs.mkdirSync(path.dirname(abs), { recursive: true });
        fs.writeFileSync(abs, body, 'utf8');
      }
    }
    try {
      const dirtyRes = auditFile({
        projectRoot: fixtureRoot,
        relPath: fx.file,
        content: fx.dirty,
        manifest: MANIFEST,
        catalogIds,
        designExceptions: emptyExceptions,
      });
      const hit = dirtyRes.findings.find((f) => f.ruleId === fx.ruleId);
      assert.ok(hit, `Expected dirty fixture to trigger ${fx.ruleId} on ${fx.file}`);
      assert.equal(hit.line, fx.dirtyLine, `Expected ${fx.ruleId} at line ${fx.dirtyLine}, got ${hit.line}`);

      const cleanRes = auditFile({
        projectRoot: fixtureRoot,
        relPath: fx.file,
        content: fx.clean,
        manifest: MANIFEST,
        catalogIds,
        designExceptions: emptyExceptions,
      });
      const falsePos = cleanRes.findings.find((f) => f.ruleId === fx.ruleId);
      assert.equal(falsePos, undefined, `Clean fixture for ${fx.ruleId} triggered false positive: ${JSON.stringify(falsePos)}`);
    } finally {
      if (tempDir) fs.rmSync(tempDir, { recursive: true, force: true });
    }
  }

  // Valid suppression passes
  const suppressed = auditFile({
    projectRoot: REPO_ROOT,
    relPath: 'src/app.js',
    content: '// agent-lint-ignore code-no-debugger: intentional repro\ndebugger;\n',
    manifest: MANIFEST,
    catalogIds,
    designExceptions: emptyExceptions,
  });
  assert.equal(suppressed.findings.length, 0);

  // Missing reason fails with meta-invalid-ignore
  const invalidIgnore = auditFile({
    projectRoot: REPO_ROOT,
    relPath: 'src/app.js',
    content: '// agent-lint-ignore code-no-debugger\ndebugger;\n',
    manifest: MANIFEST,
    catalogIds,
    designExceptions: emptyExceptions,
  });
  assert.ok(invalidIgnore.findings.some((f) => f.ruleId === 'meta-invalid-ignore'));

  // DESIGN.md exception allows documented UI rule without disabling others
  const tmp = makeTempProject();
  try {
    fs.writeFileSync(path.join(tmp, 'DESIGN.md'), '<!-- agent-lint-allow: ui-slop-instrument-serif -->\n');
    const exceptions = loadDesignExceptions(tmp);
    const res = auditFile({
      projectRoot: tmp,
      relPath: 'src/theme.css',
      content: 'h1 { font-family: "Instrument Serif"; }\n.x { transition: all 200ms; }\n',
      manifest: MANIFEST,
      catalogIds,
      designExceptions: exceptions,
    });
    assert.equal(res.findings.some((f) => f.ruleId === 'ui-slop-instrument-serif'), false);
    assert.equal(res.findings.some((f) => f.ruleId === 'motion-no-transition-all'), true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('4. Idempotent installer (2x runs, preserves existing configs, --check, --uninstall) & hook latency < 100ms over a bare Node start', () => {
  const tmp = makeTempProject();
  try {
    // Seed pre-existing configs
    fs.writeFileSync(path.join(tmp, 'CLAUDE.md'), '# Existing Claude Notes\nKeep me.\n');
    fs.mkdirSync(path.join(tmp, '.claude'), { recursive: true });
    fs.writeFileSync(
      path.join(tmp, '.claude', 'settings.json'),
      JSON.stringify({ customFlag: true, hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'echo custom' }] }] } }, null, 2),
    );
    fs.mkdirSync(path.join(tmp, '.git', 'hooks'), { recursive: true });
    fs.writeFileSync(path.join(tmp, '.git', 'hooks', 'pre-commit'), '#!/bin/sh\necho "existing hook"\n');

    const installer = path.join(REPO_ROOT, '.agents', 'install.mjs');
    const env = { ...process.env, AGENTS_REGISTRY_PATH: path.join(tmp, '.test-registry.json') };
    execFileSync(process.execPath, [installer, tmp], { stdio: 'pipe', env });
    const afterFirst = fs.readFileSync(path.join(tmp, '.claude', 'settings.json'), 'utf8');
    const claudeFirst = fs.readFileSync(path.join(tmp, 'CLAUDE.md'), 'utf8');

    // Run a second time -> must be byte-identical (zero duplicates)
    execFileSync(process.execPath, [installer, tmp], { stdio: 'pipe', env });
    assert.equal(fs.readFileSync(path.join(tmp, '.claude', 'settings.json'), 'utf8'), afterFirst);
    assert.equal(fs.readFileSync(path.join(tmp, 'CLAUDE.md'), 'utf8'), claudeFirst);

    // Pre-existing configs preserved
    const settings = JSON.parse(afterFirst);
    assert.equal(settings.customFlag, true);
    assert.ok(settings.hooks.PreToolUse.some((h) => JSON.stringify(h).includes('echo custom')));
    assert.match(claudeFirst, /Keep me\./);
    assert.match(fs.readFileSync(path.join(tmp, '.git', 'hooks', 'pre-commit'), 'utf8'), /existing hook/);

    // --check passes
    execFileSync(process.execPath, [installer, tmp, '--check'], { stdio: 'pipe' });

    // Performance check, as in test-memory: one warm-up, the median of 3 runs, minus a bare Node start measured the same way.
    const medianMs = (fn) => {
      fn();
      const times = [fn(), fn(), fn()].map((r) => {
        assert.equal(r.status, 0);
        return r.durationMs;
      }).sort((a, b) => a - b);
      return times[1];
    };
    const ownCostMs = (fn) => {
      const total = medianMs(fn);
      const bare = medianMs(() => {
        const t0 = performance.now();
        const res = spawnSync(process.execPath, ['-e', ''], { cwd: tmp, input: '', encoding: 'utf8' });
        return { ...res, durationMs: performance.now() - t0 };
      });
      return total - bare;
    };
    const sMs = ownCostMs(() => runHookScript('.agents/hooks/session-start.mjs', { hook_event_name: 'SessionStart', session_id: 'perf' }, tmp));
    assert.ok(sMs < 100, `session-start.mjs took ${sMs.toFixed(1)}ms over a bare Node start (budget < 100ms)`);

    const gMs = ownCostMs(() =>
      runHookScript('.agents/hooks/gate-reads.mjs', { hook_event_name: 'PreToolUse', tool_name: 'Edit', session_id: 'perf', tool_input: { file_path: 'README.md' } }, tmp),
    );
    assert.ok(gMs < 100, `gate-reads.mjs took ${gMs.toFixed(1)}ms over a bare Node start (budget < 100ms)`);

    // --uninstall removes only owned entries and preserves existing configs
    execFileSync(process.execPath, [installer, tmp, '--uninstall'], { stdio: 'pipe' });
    const afterUn = JSON.parse(fs.readFileSync(path.join(tmp, '.claude', 'settings.json'), 'utf8'));
    assert.equal(afterUn.customFlag, true);
    assert.equal(JSON.stringify(afterUn).includes('.agents/hooks/'), false);
    assert.equal(fs.readFileSync(path.join(tmp, 'CLAUDE.md'), 'utf8').includes('BEGIN AGENT-SKILLS'), false);
    assert.match(fs.readFileSync(path.join(tmp, 'CLAUDE.md'), 'utf8'), /Keep me\./);
    assert.match(fs.readFileSync(path.join(tmp, '.git', 'hooks', 'pre-commit'), 'utf8'), /existing hook/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('5. Machine budget guard (OPS-06): heavy commands outside the budget ask, everything else passes silently', () => {
  const budget = { ...defaultBudget(8), maxJobs: 2 };
  const plenty = { freeDiskGB: 100, freeRamGB: 12, heavyJobsRunning: 0 };
  const light = evaluateCommand('git status && cargo test -p app --lib', budget, plenty);
  assert.deepEqual(light, { heavy: false, reasons: [] });

  const unscoped = evaluateCommand('cargo mutants -p app -j 3', budget, plenty);
  assert.equal(unscoped.heavy, true);
  assert.equal(unscoped.reasons.length, 3, unscoped.reasons.join(' | '));

  const scoped = evaluateCommand('cargo mutants --in-diff fase.diff --timeout 300 -j 1', budget, plenty);
  assert.deepEqual(scoped.reasons, []);
  assert.deepEqual(evaluateCommand('cargo mutants --list', budget, { freeDiskGB: 1, freeRamGB: 1, heavyJobsRunning: 3 }).reasons, []);

  const starved = evaluateCommand('cargo test --workspace', budget, { freeDiskGB: 8, freeRamGB: 2, heavyJobsRunning: 1 });
  assert.equal(starved.reasons.length, 3, starved.reasons.join(' | '));
  assert.equal(evaluateCommand('docker compose up -d --build', budget, { freeDiskGB: 8, freeRamGB: 12, heavyJobsRunning: 0 }).reasons.length, 1);

  const tmp = makeTempProject();
  try {
    fs.mkdirSync(path.join(tmp, '.agents', 'hooks', 'lib'), { recursive: true });
    fs.mkdirSync(path.join(tmp, '.agents', 'hooks', 'rules'), { recursive: true });
    for (const f of ['heavy-command-guard.mjs', 'manifest.json', 'lib/harness.mjs', 'lib/machine-budget.mjs', 'lib/handoff-guard.mjs', 'lib/lang.mjs', 'lib/matcher.mjs', 'rules/memory.mjs']) {
      fs.copyFileSync(path.join(REPO_ROOT, '.agents', 'hooks', f), path.join(tmp, '.agents', 'hooks', f));
    }
    const ev = (command) => ({ hook_event_name: 'PreToolUse', tool_name: 'Bash', session_id: 'mb', cwd: tmp, tool_input: { command } });
    const prevMb = process.env.PINGELO_MACHINE_BUDGET_PATH;
    process.env.PINGELO_MACHINE_BUDGET_PATH = path.join(tmp, '.no-machine-budget.json');
    try {
      const ask = runHookScript('.agents/hooks/heavy-command-guard.mjs', ev('cargo mutants'), tmp);
      assert.equal(ask.status, 0);
      assert.equal(JSON.parse(ask.stdout).hookSpecificOutput.permissionDecision, 'ask');
      const quiet = runHookScript('.agents/hooks/heavy-command-guard.mjs', ev('ls -la'), tmp);
      assert.equal(quiet.status, 0);
      assert.equal(quiet.stdout.trim(), '');
      fs.writeFileSync(path.join(tmp, '.agents', 'machine-budget.json'), JSON.stringify({ mode: 'off' }));
      assert.equal(runHookScript('.agents/hooks/heavy-command-guard.mjs', ev('cargo mutants'), tmp).stdout.trim(), '');
    } finally {
      if (prevMb === undefined) delete process.env.PINGELO_MACHINE_BUDGET_PATH;
      else process.env.PINGELO_MACHINE_BUDGET_PATH = prevMb;
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
