// Harness shared by test-reframe-game.mjs, test-reframe-app.mjs and test-video-prod.mjs. Hub only: the installer skips test-fixtures-*.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashFileNormalized, readLockfile } from '../../sync/lockfile.mjs';
import { loadManifest } from './harness.mjs';

export const HUB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const ALL_READS = [...new Set(Object.values(loadManifest(HUB).domains).flatMap((d) => d.requiredReads || []))];
const CLEAN_ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('PINGELO_')));
const HOOK_FILES = ['gate-reads.mjs', ...['craft-router', 'reframe-core', 'game-reframe', 'app-reframe', 'video-prod'].map((n) => `lib/${n}.mjs`)].map((f) => `.agents/hooks/${f}`);
export const block = (n, tag = 'line') => Array.from({ length: n }, (_, i) => `  ${tag}${i}();`).join('\n');

const temps = [];
let sessions = 0;

export function tempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pingelo-reframe-'));
  temps.push(dir);
  return dir;
}
export const removeTemps = () => temps.forEach((d) => fs.rmSync(d, { recursive: true, force: true }));

export function install(dir) {
  const env = { ...CLEAN_ENV, AGENTS_REGISTRY_PATH: path.join(dir, '.test-registry.json') };
  execFileSync(process.execPath, [path.join(HUB, '.agents', 'install.mjs'), dir, '--agents=all'], { stdio: 'pipe', env });
}

export function installed() {
  const dir = tempDir();
  install(dir);
  return dir;
}

export function put(dir, rel, text = '') {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), text);
}

export const npm = (...deps) => JSON.stringify({ dependencies: Object.fromEntries(deps.map((d) => [d, '1'])) });

/** Runs `isOwn(root, rel)` on a throwaway project with those files. */
export function detects(isOwn, files, rel) {
  const dir = tempDir();
  for (const [name, text] of Object.entries(files)) put(dir, name, text);
  return isOwn(dir, rel);
}

/** Runs the command that the installer wired for an event, so the test also covers the wiring. */
export function hook(dir, event, payload, env = {}) {
  const settings = JSON.parse(fs.readFileSync(path.join(dir, '.claude', 'settings.json'), 'utf8'));
  const entry = settings.hooks[event].find((e) => new RegExp(`^(${e.matcher})$`).test(payload.tool_name));
  const script = entry.hooks[0].command.match(/"([^"]+)"/)[1];
  return spawnSync(process.execPath, [path.join(dir, script)], {
    cwd: dir,
    env: { ...CLEAN_ENV, PINGELO_EXECUTION_MODE: 'standard', ...env },
    input: JSON.stringify({ hook_event_name: event, cwd: dir, ...payload }),
    encoding: 'utf8',
  });
}

/** A session that already read what the other domains require, so only the craft step can block. */
export function session(dir) {
  const id = `s${(sessions += 1)}`;
  const reads = {};
  for (const rel of ALL_READS) {
    const sha256 = hashFileNormalized(path.join(dir, rel)).replace('sha256:', '');
    reads[process.platform === 'win32' ? rel.toLowerCase() : rel] = { path: rel, sha256 };
  }
  put(dir, `.agents/.state/session-${id}.json`, JSON.stringify({ sessionId: id, reads }));
  const call = (event) => (tool, input, env) => hook(dir, event, { session_id: id, tool_name: tool, tool_input: input }, env);
  return { pre: call('PreToolUse'), read: (rel) => call('PostToolUse')('Read', { file_path: path.join(dir, rel) }) };
}

export const passes = (res) => assert.deepEqual([res.status, res.stdout], [0, ''], res.stderr);
export function blocks(skill, res, ...patterns) {
  assert.equal(res.status, 2, res.stdout);
  const out = JSON.parse(res.stdout);
  assert.equal(out.decision, 'block');
  for (const p of [new RegExp(`read .agents/skills/${skill}/SKILL\\.md`), ...patterns]) assert.match(out.reason, p);
  const fired = [...out.reason.matchAll(/\[(reframe-game|reframe-app|video-prod) \|/g)].map((m) => m[1]);
  assert.deepEqual(fired, [skill], 'only one skill may fire');
}

/** Two installs leave the same skill, reference, hooks, Claude Code command and lock hashes. */
export function assertIdempotentInstall(dir, skill, ...resources) {
  const files = [skill, ...resources, ...HOOK_FILES];
  const snapshot = () => {
    const lock = readLockfile(dir);
    for (const rel of files) {
      assert.equal(hashFileNormalized(path.join(dir, rel)), hashFileNormalized(path.join(HUB, rel)), rel);
      assert.equal(lock.files[rel], hashFileNormalized(path.join(dir, rel)), `lock: ${rel}`);
    }
    return [lock.files, fs.readFileSync(path.join(dir, '.claude', 'settings.json'), 'utf8'), fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8')];
  };
  const first = snapshot();
  install(dir);
  assert.deepEqual(snapshot(), first);
  const command = path.join(dir, '.claude', 'skills', path.basename(path.dirname(skill)), 'SKILL.md');
  assert.ok(fs.readFileSync(command, 'utf8').includes(skill));
}
