import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { HOOK_PATH, SKILL_DIR, verifyPinned } from '../scripts/vendor-pingelo-mcp.mjs';
import { listManagedFiles } from './sync/lockfile.mjs';

// The installer also turns on the pingelo server of this machine when this is set: the suite must not depend on it.
delete process.env.PINGELO_MCP_HOME;

const HUB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INSTALLER = path.join(HUB, '.agents', 'install.mjs');
const GUARD = 'pingelo-mcp-guard.mjs';
const BLOCKED = '[BLOCKED: excluded by pingelo security policy]';
const CONFIGS = ['.claude/settings.json', '.gemini/settings.json', '.cursor/hooks.json'];

function withProject(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pingelo-guard-'));
  try {
    execFileSync('git', ['init', '-q'], { cwd: dir });
    fn(dir, (...flags) =>
      execFileSync(process.execPath, [INSTALLER, dir, ...flags], {
        stdio: 'pipe',
        env: { ...process.env, AGENTS_REGISTRY_PATH: path.join(dir, '.test-registry.json') },
      }));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function runGuard(cwd, payload) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('PINGELO_')));
  return spawnSync(process.execPath, [path.join(cwd, HOOK_PATH)], { cwd, env, input: JSON.stringify({ cwd, ...payload }), encoding: 'utf8' });
}

/** Events of a client whose entries call the guard, one item per entry. */
function guardEvents(dir, config) {
  const { hooks = {} } = JSON.parse(fs.readFileSync(path.join(dir, config), 'utf8'));
  return Object.entries(hooks).flatMap(([event, list]) => list.filter((e) => JSON.stringify(e).includes(GUARD)).map(() => event));
}

test('1. The vendored package matches its pins, and an edited copy is detected', () => {
  assert.deepEqual(verifyPinned(HUB), []);
  withProject((dir) => {
    fs.copyFileSync(path.join(HUB, 'skills-lock.json'), path.join(dir, 'skills-lock.json'));
    fs.cpSync(path.join(HUB, SKILL_DIR), path.join(dir, SKILL_DIR), { recursive: true });
    fs.mkdirSync(path.join(dir, '.agents', 'hooks'), { recursive: true });
    const hook = fs.readFileSync(path.join(HUB, HOOK_PATH), 'utf8');
    fs.writeFileSync(path.join(dir, HOOK_PATH), hook.replace(/\r?\n/g, '\r\n'));
    assert.deepEqual(verifyPinned(dir), [], 'a CRLF checkout is not an edit');
    fs.appendFileSync(path.join(dir, HOOK_PATH), '// edit\n');
    fs.appendFileSync(path.join(dir, SKILL_DIR, 'RULES.md'), 'edit\n');
    assert.equal(verifyPinned(dir).length, 2);
  });
});

test('2. The guard is wired once per event after two installs and removed on uninstall', () => {
  withProject((dir, install) => {
    install();
    install();
    assert.deepEqual(guardEvents(dir, '.claude/settings.json'), ['PreToolUse']);
    assert.deepEqual(guardEvents(dir, '.gemini/settings.json'), ['BeforeTool']);
    assert.deepEqual(guardEvents(dir, '.cursor/hooks.json').sort(), ['beforeShellExecution', 'preToolUse']);
    install('--check');

    fs.unlinkSync(path.join(dir, HOOK_PATH));
    assert.throws(() => install('--check'), /pingelo-mcp-guard\.mjs/);

    install('--uninstall');
    for (const config of CONFIGS) assert.deepEqual(guardEvents(dir, config), [], config);
  });
});

test('3. No file that the hub distributes is blocked by the guard', () => {
  withProject((dir, install) => {
    install();
    const files = Object.keys(listManagedFiles(HUB, { isHub: true }));
    assert.ok(files.includes('.agents/skills/key-hygiene/SKILL.md') && files.some((f) => f.startsWith('.agents/remediation/')));
    const read = (paths) => runGuard(dir, { hook_event_name: 'BeforeTool', tool_name: 'read_many_files', tool_input: { paths } });
    const res = read(files);
    assert.equal(res.status, 0, res.stdout);
    // Same call with one sensitive path: proves that the guard looked at the whole list.
    const blocked = read([...files, '.agents/skills/old-secret-notes/SKILL.md']);
    assert.equal(blocked.status, 2);
    assert.equal(JSON.parse(blocked.stdout).reason, BLOCKED);
  });
});

test('4. The secret barrier answers the payload of every wired client', () => {
  withProject((dir, install) => {
    install();
    const calls = {
      'claude Read': { hook_event_name: 'PreToolUse', tool_name: 'Read', tool_input: { file_path: path.join(dir, '.env') } },
      'claude Bash': { hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'cat .env' } },
      'gemini read_file': { hook_event_name: 'BeforeTool', tool_name: 'read_file', tool_input: { absolute_path: path.join(dir, '.env') } },
      'cursor Read': { hook_event_name: 'preToolUse', tool_name: 'Read', tool_input: { path: '.env' } },
      'cursor shell': { hook_event_name: 'beforeShellExecution', command: 'cat .env' },
    };
    for (const [name, payload] of Object.entries(calls)) assert.equal(runGuard(dir, payload).status, 2, name);
    const ok = runGuard(dir, { hook_event_name: 'PreToolUse', tool_name: 'Read', tool_input: { file_path: 'AGENTS.md' } });
    assert.equal(ok.status, 0);
  });
});

test('5. The search barrier stays silent until the project itself uses pingelo', () => {
  withProject((dir, install) => {
    install();
    fs.mkdirSync(path.join(dir, 'src'));
    for (let i = 0; i < 32; i += 1) fs.writeFileSync(path.join(dir, 'src', `f${i}.ts`), 'export {};\n');
    // Refresh cached repo-profile after creating >30 source files (standard profile).
    fs.rmSync(path.join(dir, '.pingelo-cache', 'repo-profile.json'), { force: true });
    const search = () => runGuard(dir, { hook_event_name: 'PreToolUse', tool_name: 'Grep', tool_input: { pattern: 'x' } });
    assert.equal(search().stdout, '', 'the wiring of the hook is not a pingelo configuration');
    fs.writeFileSync(path.join(dir, '.mcp.json'), JSON.stringify({ mcpServers: { pingelo: { command: 'node' } } }));
    const res = search();
    assert.equal(res.status, 0);
    assert.match(res.stdout, /pingelo_map/);
  });
});

test('6. With PINGELO_MCP_HOME set, only the first install turns the server on, and uninstall turns it off', () => {
  withProject((dir) => {
    const home = path.join(dir, 'fake-home');
    const calls = path.join(dir, 'calls.txt');
    fs.mkdirSync(path.join(home, 'scripts'), { recursive: true });
    fs.writeFileSync(
      path.join(home, 'scripts', 'pingelo.mjs'),
      `import fs from 'node:fs';\nfs.appendFileSync(${JSON.stringify(calls)}, JSON.stringify(process.argv.slice(2)) + '\\n');\n`,
    );
    const env = { ...process.env, PINGELO_MCP_HOME: home, AGENTS_REGISTRY_PATH: path.join(dir, '.test-registry.json') };
    for (const flags of [[], [], ['--uninstall']]) execFileSync(process.execPath, [INSTALLER, dir, ...flags], { stdio: 'pipe', env });
    const seen = fs.readFileSync(calls, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    assert.deepEqual(seen, [['on', dir, '--config-only'], ['off', dir, '--config-only']]);
  });
});
