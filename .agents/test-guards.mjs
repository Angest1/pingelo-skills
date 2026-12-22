import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { BACKUP_DIR_REL, HANDOFF_REL, KEEP_BACKUPS, backupHandoff, guardHandoffWrite } from './hooks/lib/handoff-guard.mjs';
import { defaultBudget, evaluateCommand } from './hooks/lib/machine-budget.mjs';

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
    assert.match(reason, /BLOQUEADO \[handoff sin secretos/);
    assert.match(reason, /línea 2/);
    assert.equal(guardHandoffWrite(write(handoff, '# Handoff\nADMIN_PASSWORD=<valor en .env>\n')), null);
    const edit = { projectRoot: root, paths: [handoff], payload: { tool_input: { file_path: handoff, old_string: 'a', new_string: `x ${secret}` } } };
    assert.match(guardHandoffWrite(edit), /BLOQUEADO/);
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
