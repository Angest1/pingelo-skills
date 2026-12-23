import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { checkReframeSkill, readReframeSkill } from '../scripts/check-reframe-skills.mjs';
import { gameTopic, isGameplayFile, REFRAME_LEXICON, REFRAME_SKILL } from './hooks/lib/game-reframe.mjs';
import { countModifiedLines } from './hooks/lib/reframe-core.mjs';
import {
  assertIdempotentInstall, block, blocks as blocksFor, detects, hook, HUB, installed, npm, passes, put, removeTemps, session,
} from './hooks/lib/test-fixtures-reframe.mjs';

const blocks = (res, ...patterns) => blocksFor('reframe-game', res, ...patterns);
let game; // project from zero: installed, no package.json
let saas;

before(() => {
  [game, saas] = [installed(), installed()];
  put(saas, 'package.json', npm('express'));
});
after(removeTemps);

test('1. Skill and lexicon: frontmatter, budget, anchors and presets are clean, and the audit detects each defect', () => {
  const [skill, lexicon] = readReframeSkill('reframe-game');
  assert.match(skill.replace(/\r\n/g, '\n'), /^---\nname: reframe-game\ndescription: .{40,}\nmetadata:\n  pack: games\n---\n/);
  const { problems, techniques } = checkReframeSkill('reframe-game', skill, lexicon);
  assert.deepEqual(problems, []);
  assert.equal(techniques.length, 11 + 13 + 8 + 6 + 5 + 11);

  const finds = (s, l, pattern) => assert.match(checkReframeSkill('reframe-game', s, l).problems.join('\n'), pattern);
  finds(skill + 'x'.repeat(3200), lexicon, /limit: 3200/);
  finds(`${skill}\n\`#netcode\``, lexicon, /cites #netcode/);
  finds(skill, lexicon.replace('{#audio}', ''), /missing the anchor \{#audio\}/);
  finds(skill, lexicon.replace('`Action RPG 3D`', '`RPG`'), /missing preset: Action RPG 3D/);
  finds(skill, lexicon.replace('- **Diegetic UI**', '- **Holographic UI**'), /not in the catalog: Holographic UI/);
});

test('2. Bootstrap: two installs give the same skill, reference, hooks, command and lock hashes', () => {
  assertIdempotentInstall(game, REFRAME_SKILL, REFRAME_LEXICON);
});

test('3. New gameplay file in a project from zero: blocks with #presets and the module section', () => {
  const s = session(game);
  blocks(s.pre('Write', { file_path: path.join(game, 'src/game/player.ts'), content: 'export {};\n' }), /#presets \+ #movement/, /new file/);
  blocks(s.pre('Write', { file_path: 'player.gd', content: 'extends Node\n' }), /#presets \+ #movement/);
  s.read(REFRAME_LEXICON);
  passes(s.pre('Write', { file_path: 'src/game/player.ts', content: 'export {};\n' }));

  // With nothing read yet, one message lists the base reads and reframe-game.
  const fresh = hook(game, 'PreToolUse', { session_id: 'fresh', tool_name: 'Write', tool_input: { file_path: 'src/game/player.ts', content: '' } });
  blocks(fresh, /adaptive-workflow/, /key-hygiene/);
});

test('4. Existing file: a large edit blocks until the skill is read, a small edit always passes', () => {
  put(game, 'src/game/combat.ts', `const hp = 1;\n${block(40, 'old')}\n`);
  const s = session(game);
  const edit = (n) => ({ file_path: 'src/game/combat.ts', old_string: 'const hp = 1;', new_string: block(n) });
  passes(s.pre('Edit', edit(3)));
  passes(s.pre('Edit', edit(24)));
  blocks(s.pre('Edit', edit(25)), /#combat-juice/, /25 lines/);
  blocks(s.pre('MultiEdit', { file_path: 'src/game/combat.ts', edits: [edit(13), edit(13)] }), /26 lines/);
  blocks(s.pre('Edit', edit(10), { PINGELO_GAME_REFRAME_MIN_LINES: '10' }));
  passes(s.pre('Edit', { file_path: 'src/game/combat.ts', old_string: block(40, 'old'), new_string: block(40, 'old').replace('old7', 'new7') }));

  s.read(REFRAME_SKILL);
  passes(s.pre('Edit', edit(60)));
  fs.appendFileSync(path.join(game, REFRAME_SKILL), '\n');
  passes(s.pre('Edit', edit(60)));
  fs.copyFileSync(path.join(HUB, REFRAME_SKILL), path.join(game, REFRAME_SKILL));
  blocks(session(game).pre('Edit', edit(60)));
});

test('5. Outside games, or without the skill, nothing changes', () => {
  const s = session(saas);
  for (const rel of ['src/api/billing.ts', 'src/entities/player.ts', 'src/systems/email.ts', 'src/api/game/route.ts', 'src/audio.ts']) {
    passes(s.pre('Write', { file_path: rel, content: block(60) }, { PINGELO_SKIP_REFRAME_APP: '1' }));
  }
  const dir = path.join(game, path.dirname(REFRAME_SKILL));
  fs.renameSync(dir, `${dir}.off`);
  try {
    passes(session(game).pre('Write', { file_path: 'src/game/boss.ts', content: '' }));
  } finally {
    fs.renameSync(`${dir}.off`, dir);
  }
});

test('6. Modes: warn informs without blocking, off and the bypass are silent', () => {
  const s = session(game);
  const write = (env) => s.pre('Write', { file_path: 'src/game/camera.ts', content: '' }, env);
  const warned = write({ PINGELO_GAME_REFRAME_MODE: 'warn' });
  assert.equal(warned.status, 0);
  assert.match(JSON.parse(warned.stdout).hookSpecificOutput.additionalContext, /^WARNING \[reframe-game.*#camera/);
  passes(write({ PINGELO_GAME_REFRAME_MODE: 'off' }));
  passes(write({ PINGELO_SKIP_REFRAME_GAME: '1' }));
  blocks(write({ PINGELO_GAME_REFRAME_MODE: 'typo' }));
});

test('7. Domain detection: engines, dependencies and monorepos', () => {
  const is = (files, rel) => detects(isGameplayFile, files, rel);
  for (const dep of ['three', 'phaser', 'pixi.js', '@babylonjs/core', '@dimforge/rapier3d-compat']) {
    assert.equal(is({ 'package.json': npm(dep) }, 'src/enemies.ts'), true, dep);
  }
  assert.equal(is({ 'package.json': npm('three') }, 'src/main.ts'), false, 'no gameplay word');
  assert.equal(is({ 'package.json': npm('three') }, 'src/enemy.test.ts'), false, 'test file');
  assert.equal(is({ 'package.json': npm('three') }, 'src/entities/data.json'), false, 'data file');
  for (const cargo of ['[dependencies]\nbevy = "0.18"\n', '[dependencies.bevy]\nversion = "0.18"\n', '[dependencies]\nbevy.workspace = true\n']) {
    assert.equal(is({ 'Cargo.toml': cargo }, 'src/systems/spawn.rs'), true, cargo);
  }
  assert.equal(is({ 'Cargo.toml': '[dependencies]\naxum = "0.8"\n' }, 'src/systems/spawn.rs'), false);
  assert.equal(is({ 'Assets/a': '', 'ProjectSettings/a': '' }, 'Assets/Scripts/Door.cs'), true, 'Unity');
  assert.equal(is({ 'Source/a': '', 'My.uproject': '' }, 'Source/My/My.Build.cs'), true, 'Unreal');
  assert.equal(is({ 'Source/a': '', 'Assets/a': '' }, 'Source/Api/PlayerController.cs'), false, 'plain .NET');
  const mono = { 'apps/web/package.json': npm('three'), 'apps/api/package.json': npm('express') };
  assert.equal(is(mono, 'apps/web/src/player.ts'), true);
  assert.equal(is(mono, 'apps/api/src/entities/player.ts'), false);
});

test('8. Section hints use whole words, and lines are counted for the payload of every client', () => {
  assert.deepEqual(
    ['PlayerHUD', 'enemy_ai', 'CameraRig', 'audioBus', 'projectiles', 'hud', 'main', 'email', 'detail'].map((n) => gameTopic(`src/${n}.ts`)),
    ['#movement', '#combat-juice', '#camera', '#audio', '#combat-juice', '#ui-ux-arch', null, null, null],
  );
  const count = (tool_input, text) => countModifiedLines({ tool_input }, text);
  assert.equal(count({ content: 'a\nB\nc\n' }, 'a\r\nb\r\nc\r\n'), 1, 'full rewrite of a CRLF file');
  assert.equal(count({ contents: 'x\ny' }, ''), 2, 'Cursor Write');
  assert.equal(count({ TargetContent: 'a', ReplacementContent: 'b\nc' }), 2, 'Antigravity');
  assert.equal(count({ ReplacementChunks: [{ TargetContent: 'a', ReplacementContent: 'b' }, { ReplacementContent: 'c' }] }), 2);
  assert.equal(count({ old_string: 'a', new_string: 'b', replace_all: true }, 'a a a'), 3);
  assert.equal(count({ old_string: block(50), new_string: '' }), 0, 'a deletion adds nothing');
});
