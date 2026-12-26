import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const INSTALL = path.join(path.dirname(fileURLToPath(import.meta.url)), 'install.mjs');

function sandbox(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'visibility-'));
  t.after(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return dir;
}
const git = (dir, ...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim();
const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), 'utf8');
function write(dir, rel, body) {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), body);
}
function install(dir, ...args) {
  const env = { ...process.env, AGENTS_REGISTRY_PATH: path.join(os.tmpdir(), `visibility-registry-${process.pid}.json`) };
  delete env.PINGELO_MCP_HOME;
  return execFileSync(process.execPath, [INSTALL, dir, ...args], { encoding: 'utf8', env });
}
const untracked = (dir) => git(dir, 'status', '--porcelain', '--untracked-files=all').split('\n').filter(Boolean);

test('a fresh install leaves git with nothing to commit and does not write .gitignore', (t) => {
  const dir = sandbox(t);
  git(dir, 'init', '-q');
  install(dir);
  assert.deepEqual(untracked(dir), []);
  assert.equal(fs.existsSync(path.join(dir, '.gitignore')), false);
  assert.ok(fs.existsSync(path.join(dir, 'AGENTS.md')));
});

test('a second run keeps the exclusions and the lines the person had', (t) => {
  const dir = sandbox(t);
  git(dir, 'init', '-q');
  write(dir, '.git/info/exclude', 'mine.txt\n');
  install(dir);
  const first = read(dir, '.git/info/exclude');
  install(dir);
  install(dir, '--bridges-only');
  assert.equal(read(dir, '.git/info/exclude'), first);
  assert.match(first, /^mine\.txt$/m);
  assert.deepEqual(untracked(dir), []);
});

test('files the project already had stay visible to git and are reported', (t) => {
  const dir = sandbox(t);
  git(dir, 'init', '-q');
  write(dir, 'AGENTS.md', '# Our rules\n');
  write(dir, '.claude/commands/ours.md', 'ours\n');
  const out = install(dir);
  assert.match(out, /not excluded: .*AGENTS\.md/);
  assert.deepEqual(untracked(dir).sort(), ['?? .claude/commands/ours.md', '?? AGENTS.md']);
});

test('--versioned shares the workflow and a later run remembers it', (t) => {
  const dir = sandbox(t);
  git(dir, 'init', '-q');
  install(dir, '--versioned');
  install(dir);
  assert.ok(untracked(dir).includes('?? AGENTS.md'));
  assert.match(read(dir, '.gitignore'), /^\.agents\/local\/HANDOFF\.md$/m);
});

test('a project that already tracks .agents/ keeps versioning it', (t) => {
  const dir = sandbox(t);
  git(dir, 'init', '-q');
  write(dir, '.agents/memory/MEMORY.md', '# team memory\n');
  git(dir, 'add', '.');
  assert.match(install(dir), /are versioned with the project/);
});

test('installing before git init excludes the files on the next run', (t) => {
  const dir = sandbox(t);
  assert.match(install(dir), /Not a git repository/);
  git(dir, 'init', '-q');
  install(dir);
  assert.deepEqual(untracked(dir), []);
});

test('a package inside a repository and a linked worktree are covered', (t) => {
  const root = sandbox(t);
  const main = path.join(root, 'main');
  fs.mkdirSync(path.join(main, 'app'), { recursive: true });
  git(main, 'init', '-q');
  write(main, 'app/index.js', '\n');
  git(main, 'add', '.');
  git(main, '-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-qm', 'init');
  install(path.join(main, 'app'));
  assert.deepEqual(untracked(main), []);
  const linked = path.join(root, 'linked');
  git(main, 'worktree', 'add', '-q', linked);
  install(linked);
  assert.deepEqual(untracked(linked), []);
});
