import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { checkReframeSkill, readReframeSkill } from '../scripts/check-reframe-skills.mjs';
import { APP_LEXICON, APP_SKILL, appAnchor, isAppFile } from './hooks/lib/app-reframe.mjs';
import { REFRAME_SKILL } from './hooks/lib/game-reframe.mjs';
import {
  assertIdempotentInstall, block, blocks as blocksFor, detects, HUB, installed, npm, passes, put, removeTemps, session,
} from './hooks/lib/test-fixtures-reframe.mjs';

const blocks = (res, ...patterns) => blocksFor('reframe-app', res, ...patterns);
let zero; // installed, no manifest yet
let saas;
let game; // web game with a React interface

before(() => {
  [zero, saas, game] = [installed(), installed(), installed()];
  put(saas, 'package.json', npm('next', 'react'));
  put(game, 'package.json', npm('three', 'react'));
});
after(removeTemps);

test('1. Skill and lexicon: frontmatter, budget, anchors and presets are clean, and the audit detects each defect', () => {
  const [skill, lexicon] = readReframeSkill('reframe-app');
  assert.match(skill.replace(/\r\n/g, '\n'), /^---\nname: reframe-app\ndescription: .{40,}\n---\n/);
  const { problems, techniques } = checkReframeSkill('reframe-app', skill, lexicon);
  assert.deepEqual(problems, []);
  assert.equal(techniques.length, 10 + 10 + 10 + 9 + 8 + 7);

  const finds = (s, l, pattern) => assert.match(checkReframeSkill('reframe-app', s, l).problems.join('\n'), pattern);
  finds(skill + 'x'.repeat(3200), lexicon, /limit: 3200/);
  finds(`${skill}\n\`#movement\``, lexicon, /cites #movement/);
  finds(skill, lexicon.replace('{#data-api}', ''), /missing the anchor \{#data-api\}/);
  finds(skill, lexicon.replace('`Landing Pages Comerciales', '`Landing'), /missing preset: Landing Pages/);
  finds(skill, lexicon.replace('- **Idempotency Keys**', '- **Magic Keys**'), /not in the catalog: Magic Keys/);
});

test('2. Bootstrap: two installs give the same skill, reference, hooks, command and lock hashes', () => {
  assertIdempotentInstall(zero, APP_SKILL, APP_LEXICON);
});

test('3. New product file blocks with #presets and the module section, also in a project from zero', () => {
  for (const dir of [zero, saas]) {
    const s = session(dir);
    const page = { file_path: path.join(dir, 'src/app/dashboard/page.tsx'), content: 'export default 1;\n' };
    blocks(s.pre('Write', page), /new file/, /#presets \+ #perceived-speed/);
    blocks(s.pre('Write', { file_path: 'app/api/orders.py', content: '' }), /#presets \+ #resilience/);
    s.read(APP_LEXICON);
    passes(s.pre('Write', page));
  }
});

test('4. Existing file: a large edit blocks until the skill is read, a small edit always passes', () => {
  put(saas, 'src/services/billing.ts', 'const rate = 1;\n');
  put(saas, 'src/components/Button.tsx', 'const label = 1;\n');
  const s = session(saas);
  const edit = (n, rel = 'src/services/billing.ts', old = 'const rate = 1;') => ({ file_path: rel, old_string: old, new_string: block(n) });
  passes(s.pre('Edit', edit(4, 'src/components/Button.tsx', 'const label = 1;')));
  passes(s.pre('Edit', edit(24)));
  blocks(s.pre('Edit', edit(25)), /#distributed-correctness/, /25 lines/);
  blocks(s.pre('MultiEdit', { file_path: 'src/services/billing.ts', edits: [edit(13), edit(13)] }), /26 lines/);
  blocks(s.pre('Edit', edit(10), { PINGELO_APP_REFRAME_MIN_LINES: '10' }));
  passes(s.pre('Edit', edit(30), { PINGELO_GAME_REFRAME_MIN_LINES: '10', PINGELO_APP_REFRAME_MIN_LINES: '31' }));

  s.read(REFRAME_SKILL);
  blocks(s.pre('Edit', edit(25))); // reading the game skill does not unlock this one
  s.read(APP_SKILL);
  passes(s.pre('Edit', edit(60)));
});

test('5. No collision: a gameplay file goes to reframe-game only, whatever the state of that step', () => {
  const s = session(game);
  const combat = (env) => s.pre('Write', { file_path: 'src/game/combat.ts', content: block(40) }, env);
  blocksFor('reframe-game', combat(), /#combat-juice/);
  passes(combat({ PINGELO_GAME_REFRAME_MODE: 'off' }));
  passes(combat({ PINGELO_SKIP_REFRAME_GAME: '1' }));
  blocks(s.pre('Write', { file_path: 'src/components/Menu.tsx', content: '' }), /#ux-clarity/);
  s.read(REFRAME_SKILL);
  passes(combat());

  const dir = path.join(game, path.dirname(REFRAME_SKILL));
  fs.renameSync(dir, `${dir}.off`);
  try {
    passes(session(game).pre('Write', { file_path: 'src/game/combat.ts', content: block(40) }));
  } finally {
    fs.renameSync(`${dir}.off`, dir);
  }
});

test('6. Tests, docs, configuration and styles never fire, nor does a project without the skill', () => {
  const s = session(saas);
  const files = ['tests/orders.test.ts', 'src/api/orders.spec.ts', 'app/api/test_orders.py', 'README.md', 'app/guide.md',
    'next.config.ts', 'app/globals.css', 'app/manifest.json', 'src/services/types.d.ts', 'src/utils/format.ts'];
  for (const rel of files) passes(s.pre('Write', { file_path: rel, content: block(60) }));

  const dir = path.join(saas, path.dirname(APP_SKILL));
  fs.renameSync(dir, `${dir}.off`);
  try {
    passes(session(saas).pre('Write', { file_path: 'app/page.tsx', content: '' }));
  } finally {
    fs.renameSync(`${dir}.off`, dir);
  }
  blocks(session(saas).pre('Write', { file_path: 'app/page.tsx', content: '' }));
  assert.ok(fs.existsSync(path.join(HUB, APP_SKILL)));
});

test('7. Modes: warn informs without blocking, off and the bypass are silent', () => {
  const s = session(saas);
  const write = (env) => s.pre('Write', { file_path: 'src/middleware/auth.ts', content: '' }, env);
  const warned = write({ PINGELO_APP_REFRAME_MODE: 'warn' });
  assert.equal(warned.status, 0);
  assert.match(JSON.parse(warned.stdout).hookSpecificOutput.additionalContext, /^WARNING \[reframe-app.*#observability-security/);
  passes(write({ PINGELO_APP_REFRAME_MODE: 'off' }));
  passes(write({ PINGELO_SKIP_REFRAME_APP: '1' }));
  blocks(write({ PINGELO_APP_REFRAME_MODE: 'typo' }));
});

test('8. Domain detection: stacks, monorepos, and projects that are not apps', () => {
  const is = (files, rel) => detects(isAppFile, files, rel);
  for (const dep of ['next', 'react', 'vue', 'svelte', 'astro', 'express', 'fastify', 'hono']) {
    assert.equal(is({ 'package.json': npm(dep) }, 'src/services/orders.ts'), true, dep);
  }
  assert.equal(is({ 'package.json': npm('commander') }, 'src/services/orders.ts'), false, 'CLI');
  assert.equal(is({ 'package.json': npm('commander') }, 'src/api/client.ts'), false, 'a manifest without app signals');
  for (const text of ['fastapi==0.120\n', 'Django>=5\n', 'uvicorn\ncelery[redis]\n']) assert.equal(is({ 'requirements.txt': text }, 'services/a.py'), true, text);
  assert.equal(is({ 'pyproject.toml': '[project]\ndependencies = ["httpx", "fastapi>=0.1"]\n' }, 'routers/a.py'), true);
  assert.equal(is({ 'requirements.txt': 'numpy\nflask-like-tool\n' }, 'services/a.py'), false);
  for (const dep of ['axum = "0.8"', 'actix-web = "4"', 'tonic.workspace = true']) {
    assert.equal(is({ 'Cargo.toml': `[dependencies]\n${dep}\n` }, 'src/routes/a.rs'), true, dep);
  }
  assert.equal(is({ 'Cargo.toml': '[dependencies]\nclap = "4"\n' }, 'src/services/a.rs'), false);
  for (const file of ['Dockerfile', 'prisma/schema.prisma', 'supabase/config.toml']) {
    assert.equal(is({ [file]: '', 'go.mod': 'module x' }, 'services/orders.go'), true, file);
  }
  assert.equal(is({}, 'services/tool.py'), false, 'no manifest and an ambiguous path');

  const bevy = { 'Cargo.toml': '[dependencies]\nbevy = "0.18"\n', Dockerfile: '' };
  assert.equal(is(bevy, 'src/components/health.rs'), false, 'ECS component of a game with a Dockerfile');
  const mono = { 'apps/web/package.json': npm('next'), 'packages/cli/package.json': npm('commander'), 'package.json': npm('turbo') };
  assert.equal(is(mono, 'apps/web/src/hooks/useOrders.ts'), true);
  assert.equal(is(mono, 'packages/cli/src/services/run.ts'), false);
});

test('9. Section hints by route', () => {
  const expected = {
    'src/components/Table.tsx': '#ux-clarity', 'src/components/auth/Login.tsx': '#ux-clarity', 'app/page.tsx': '#perceived-speed',
    'src/stores/cart.ts': '#perceived-speed', 'app/api/orders/route.ts': '#resilience', 'src/routes/orders.ts': '#resilience',
    'workers/sync.py': '#distributed-correctness', 'src/jobs/mail.ts': '#distributed-correctness', 'src/queueRunner.ts': '#distributed-correctness',
    'db/client.ts': '#data-api', 'prisma/migrations/1/migration.sql': '#data-api', 'src/repositories/orders.ts': '#data-api',
    'middleware.ts': '#observability-security', 'src/auth/session.ts': '#observability-security', 'src/security/csp.ts': '#observability-security',
    'src/author.ts': null, 'src/main.ts': null, 'app/styles.css': null,
  };
  for (const [rel, anchor] of Object.entries(expected)) assert.equal(appAnchor(rel), anchor, rel);
});
