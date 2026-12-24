import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { BACKUP_DIR_REL, HANDOFF_REL, KEEP_BACKUPS, backupHandoff, guardHandoffWrite } from './hooks/lib/handoff-guard.mjs';
import { defaultBudget, evaluateCommand } from './hooks/lib/machine-budget.mjs';
import { rules as securityRules } from './hooks/rules/security.mjs';
import { rules as testingRules } from './hooks/rules/testing.mjs';
import { CLAUDE_COMMANDS, writeClaudeCommands } from './sync/claude-commands.mjs';

// The assertions are in the default language, whatever this machine uses.
delete process.env.PINGELO_LANG;

function tempProject() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pingelo-guards-'));
  fs.mkdirSync(path.join(dir, '.agents', 'local'), { recursive: true });
  return dir;
}

test('1. Handoff guard (OPS-04.17): dated backup before a write, no duplicates, at most 20 kept', () => {
  const root = tempProject();
  try {
    const handoff = path.join(root, HANDOFF_REL);
    assert.equal(backupHandoff(root), null, 'no handoff yet: nothing to back up');
    fs.writeFileSync(handoff, '# Handoff\nestado 1\n');
    const ev = { projectRoot: root, paths: [handoff], payload: { tool_input: { file_path: handoff, content: '# Handoff\nestado 2\n' } } };
    assert.equal(guardHandoffWrite(ev, new Date('2026-12-22T10:00:00Z')), null);
    const dir = path.join(root, BACKUP_DIR_REL);
    assert.deepEqual(fs.readdirSync(dir), ['HANDOFF-2026-12-22T10-00-00-000Z.md']);
    assert.equal(fs.readFileSync(path.join(dir, fs.readdirSync(dir)[0]), 'utf8'), '# Handoff\nestado 1\n');
    assert.equal(backupHandoff(root, new Date('2026-12-22T10:01:00Z')), null, 'identical content is not copied twice');
    for (let i = 0; i < KEEP_BACKUPS + 5; i += 1) {
      fs.writeFileSync(handoff, `# Handoff\nestado ${i + 3}\n`);
      backupHandoff(root, new Date(Date.UTC(2026, 11, 22, 11, i)));
    }
    const kept = fs.readdirSync(dir).sort();
    assert.equal(kept.length, KEEP_BACKUPS);
    assert.ok(fs.readFileSync(path.join(dir, kept[kept.length - 1]), 'utf8').includes(`estado ${KEEP_BACKUPS + 7}`));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('2. Handoff guard: a write that carries a secret is refused; placeholders and other files pass', () => {
  const root = tempProject();
  try {
    const handoff = path.join(root, HANDOFF_REL);
    fs.writeFileSync(handoff, '# Handoff\n');
    const secret = 'ADMIN_' + 'PASSWORD=' + 'Sup3rSecreta99';
    const write = (file, content) => ({ projectRoot: root, paths: [file], payload: { tool_input: { file_path: file, content } } });
    const reason = guardHandoffWrite(write(handoff, `# Handoff\n${secret}\n`));
    assert.match(reason, /BLOCKED \[no secrets in the handoff/);
    assert.match(reason, /line 2 /);
    assert.equal(guardHandoffWrite(write(handoff, '# Handoff\nADMIN_PASSWORD=<valor en .env>\n')), null);
    const edit = { projectRoot: root, paths: [handoff], payload: { tool_input: { file_path: handoff, old_string: 'a', new_string: `x ${secret}` } } };
    assert.match(guardHandoffWrite(edit), /^BLOCKED/);
    process.env.PINGELO_LANG = 'es';
    assert.match(guardHandoffWrite(edit), /^BLOQUEADO .*línea 1 /, 'PINGELO_LANG=es answers in Spanish');
    delete process.env.PINGELO_LANG;
    assert.equal(guardHandoffWrite(write(path.join(root, 'docs', 'nota.md'), secret)), null, 'only the handoff is guarded');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('3. Machine budget (OPS-06.12, OPS-06.13): release with full LTO on low RAM, and tests writing temp files to the system drive', () => {
  const budget = defaultBudget(8);
  const base = { freeDiskGB: 100, freeRamGB: 12, heavyJobsRunning: 0 };
  const lto = { ...base, freeRamGB: 6, releaseFullLto: true };
  assert.equal(evaluateCommand('cargo test -p app --release --test perf', budget, lto).reasons.length, 1);
  assert.deepEqual(evaluateCommand('CARGO_PROFILE_RELEASE_LTO=off cargo test -p app --release', budget, lto).reasons, []);
  assert.deepEqual(evaluateCommand('cargo test -p app --release', budget, { ...lto, freeRamGB: 12 }).reasons, []);
  const temp = { ...base, tempOnSystemDrive: true };
  assert.match(evaluateCommand('cargo test --workspace', budget, temp).reasons.join(), /OPS-06\.13/);
  assert.deepEqual(evaluateCommand("TMP='E:\\tmp' TEMP='E:\\tmp' cargo test --workspace", budget, temp).reasons, []);
});

test('4. Machine budget: mutate-switch.py is a heavy job; reading its help is not', () => {
  const budget = defaultBudget(8);
  const low = { freeDiskGB: 5, freeRamGB: 12, heavyJobsRunning: 0 };
  const run = 'python .agents/audit/mutate-switch.py --worktree ../wt --crate app --out ../msw --diff main';
  assert.match(evaluateCommand(run, budget, low).reasons.join(), /OPS-06\.1/);
  assert.deepEqual(evaluateCommand(run, budget, { ...low, freeDiskGB: 100 }), { heavy: true, reasons: [] });
  assert.equal(evaluateCommand('python .agents/audit/mutate-switch.py --help', budget, low).heavy, false);
});

test('5. Claude commands: pointers for installed skills only, project files untouched, stale ones removed', () => {
  const root = tempProject();
  try {
    const skill = (n) => { fs.mkdirSync(path.join(root, '.agents', 'skills', n), { recursive: true }); fs.writeFileSync(path.join(root, '.agents', 'skills', n, 'SKILL.md'), 'x'); };
    const file = (n) => path.join(root, '.claude', 'skills', n, 'SKILL.md');
    ['grill-me', 'planning', 'code-review'].forEach(skill);
    fs.mkdirSync(path.dirname(file('planning')), { recursive: true });
    fs.writeFileSync(file('planning'), 'mine');
    assert.deepEqual(writeClaudeCommands(root), { written: 2, kept: ['planning'] });
    assert.match(fs.readFileSync(file('grill-me'), 'utf8'), /^---\nname: grill-me\ndescription: .+\n---\n[^]*\.agents\/skills\/grill-me\/SKILL\.md[^]*\$ARGUMENTS/);
    assert.match(fs.readFileSync(file('pingelo-code-review'), 'utf8'), /\.agents\/skills\/code-review\/SKILL\.md/);
    assert.equal(fs.existsSync(file('code-review')), false, 'the built-in /code-review is not shadowed');
    assert.equal(fs.existsSync(file('security-audit')), false, 'its skill is not installed');
    writeClaudeCommands(root, []);
    assert.deepEqual(fs.readdirSync(path.join(root, '.claude', 'skills')), ['planning']);
    assert.equal(fs.readFileSync(file('planning'), 'utf8'), 'mine');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('6. Claude commands: every entry points to a skill of this library', () => {
  for (const c of CLAUDE_COMMANDS) {
    assert.doesNotMatch(c.description, /: | #|^["'\[{&*!|>%@`]/, `${c.command}: the description must be a plain YAML value`);
    assert.ok(fs.existsSync(new URL(`./skills/${c.skill}/SKILL.md`, import.meta.url)), c.skill);
  }
});

test('Stop audit: one block per turn, no repeats in the session, new errors still block', () => {
  const root = tempProject();
  try {
    const hooks = path.join(path.dirname(fileURLToPath(import.meta.url)), 'hooks');
    fs.cpSync(hooks, path.join(root, '.agents', 'hooks'), { recursive: true });
    fs.writeFileSync(path.join(root, '.gitignore'), '.agents/\n.env\n');
    execFileSync('git', ['init', '-q'], { cwd: root });
    fs.mkdirSync(path.join(root, 'src'));
    const app = path.join(root, 'src', 'app.js');
    fs.writeFileSync(app, 'debugger;\n');
    const stop = (extra = {}) =>
      spawnSync(process.execPath, [path.join(root, '.agents/hooks/audit-rules.mjs'), '--changed', '--hook'], {
        cwd: root,
        encoding: 'utf8',
        input: JSON.stringify({ hook_event_name: 'Stop', session_id: 's1', cwd: root, stop_hook_active: false, ...extra }),
      });

    assert.equal(stop({ stop_hook_active: true }).status, 0, 'never blocks a turn that a Stop hook already continued');
    const first = stop();
    assert.equal(first.status, 2, first.stderr);
    assert.match(JSON.parse(first.stdout).reason, /src\/app\.js:1 \[code-no-debugger\]/);

    const again = stop({ stop_hook_active: true });
    assert.equal(again.status, 0);
    assert.match(JSON.parse(again.stdout).systemMessage, /1 error\(s\) still open/);
    assert.equal(again.stderr, '');
    fs.writeFileSync(app, '// a line above moves the finding\ndebugger;\n');
    assert.equal(stop().status, 0, 'a later turn does not repeat a known error');
    assert.equal(stop({ session_id: 's2' }).status, 2, 'another session is told once');

    fs.writeFileSync(path.join(root, 'src', 'other.js'), 'debugger;\n');
    const fresh = stop();
    assert.equal(fresh.status, 2);
    assert.match(fresh.stderr, /src\/other\.js:1/);
    assert.doesNotMatch(fresh.stderr, /src\/app\.js/);

    fs.rmSync(path.join(root, 'src', 'other.js'));
    fs.writeFileSync(app, 'export {};\n');
    const clean = stop();
    assert.equal(clean.status, 0);
    assert.equal(clean.stdout, '');
    fs.writeFileSync(app, 'debugger;\n');
    assert.equal(stop().status, 2, 'an error that was fixed and came back is new');

    const commit = spawnSync(process.execPath, [path.join(root, '.agents/hooks/audit-rules.mjs'), '--changed'], { cwd: root, encoding: 'utf8' });
    assert.equal(commit.status, 1, 'outside the Stop hook every error still fails');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('Static rules: bound SQL tags and awaits on the opening line pass, their unsafe twins do not', () => {
  const hits = (ruleId, content) => {
    const file = 'tests/x.test.ts';
    const rule = [...securityRules, ...testingRules].find((r) => r.id === ruleId);
    return rule.check({ relPath: file, content, lines: content.split('\n') }).map((f) => f.line);
  };
  const sql = 'sec-no-sql-string-interpolation';
  assert.deepEqual(hits(sql, 'db.execute(sql`select * from t where id = ${id}`)'), []);
  assert.deepEqual(hits(sql, 'db.select({ n: sql<number>`select ${x}` })'), []);
  assert.deepEqual(hits(sql, 'prisma.$queryRaw`SELECT * FROM t WHERE id = ${id}`'), []);
  assert.deepEqual(hits(sql, 'db.query(`select * from t where id = ${id}`)'), [1]);
  assert.deepEqual(hits(sql, 'db.execute(sql.raw(`select * from ${t}`))'), [1]);
  assert.deepEqual(hits(sql, 'db.execute(sql`select * from t where ${sql.raw(input)}`)'), [1]);
  assert.deepEqual(hits(sql, 'prisma.$queryRawUnsafe(`SELECT * FROM t WHERE id = ${id}`)'), [1]);
  assert.deepEqual(hits(sql, 'f(sql`select 1`, `select * from t where id = ${id}`)'), [1]);
  assert.deepEqual(hits(sql, 'mysql`select * from t where id = ${id}`'), [1]);

  const asserts = 'tst-await-promise-assert';
  assert.deepEqual(hits(asserts, '    await expect(\n      run(),\n    ).rejects.toThrow();'), []);
  assert.deepEqual(hits(asserts, '    await expect(run())\n      .rejects.toThrow();'), []);
  assert.deepEqual(hits(asserts, '    await setup();\n    expect(\n      run(),\n    ).rejects.toThrow();'), [4]);
  assert.deepEqual(hits(asserts, '    await setup();\n    expect(run())\n      .rejects.toThrow();'), [3]);
});

// Each provider ends a turn, runs the hook and, if it blocks, asks the model again. The model here never fixes anything.
const PROVIDERS = {
  'Claude Code': (n, cwd) => ({ hook_event_name: 'Stop', session_id: 'x', cwd, stop_hook_active: n > 0 }),
  Codex: (n, cwd) => ({ hook_event_name: 'Stop', session_id: 'x', turn_id: 't', cwd, stop_hook_active: n > 0 }),
  'Gemini CLI': (n, cwd) => ({ hook_event_name: 'AfterAgent', session_id: 'x', cwd, stop_hook_active: n > 0 }),
  Antigravity: (n, cwd) => ({ hookEventName: 'Stop', conversationId: 'x', workspacePaths: [cwd], executionNum: n, continuationActive: n > 0 }),
  'Cursor, hooks imported from .claude': (n, cwd) => ({ hook_event_name: 'stop', conversation_id: 'x', workspace_roots: [cwd], status: 'completed', loop_count: n }),
  'unknown, with a session and no loop flag': (n, cwd) => ({ hook_event_name: 'Stop', session_id: 'x', cwd }),
  'unknown, with neither': (n, cwd) => ({ hook_event_name: 'Stop', cwd }),
};

test('Stop audit: no provider gets into a loop, with or without a writable state', async (t) => {
  for (const [name, event] of Object.entries(PROVIDERS)) {
    for (const stateWorks of [true, false]) {
      await t.test(`${name}, ${stateWorks ? 'state' : 'no state'}`, () => {
        const root = tempProject();
        try {
          fs.cpSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'hooks'), path.join(root, '.agents', 'hooks'), { recursive: true });
          fs.writeFileSync(path.join(root, '.gitignore'), '.agents/\n.env\n');
          execFileSync('git', ['init', '-q'], { cwd: root });
          fs.writeFileSync(path.join(root, 'app.js'), 'debugger;\n');
          if (!stateWorks) fs.writeFileSync(path.join(root, '.agents', '.state'), 'a file where the folder should be');
          const endTurn = () => {
            for (let n = 0; n < 4; n += 1) {
              const res = spawnSync(process.execPath, [path.join(root, '.agents/hooks/audit-rules.mjs'), '--changed', '--hook'], { cwd: root, encoding: 'utf8', input: JSON.stringify(event(n, root)) });
              if (res.status === 0) return n;
              assert.equal(res.status, 2, res.stderr);
            }
            return Infinity;
          };
          assert.equal(endTurn(), stateWorks ? 1 : 0, 'extra model calls in the first turn');
          assert.equal(endTurn(), 0, 'extra model calls in the next turn');
        } finally {
          fs.rmSync(root, { recursive: true, force: true });
        }
      });
    }
  }
});
