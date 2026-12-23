import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { brokenJson, checkReframeSkill, readReframeSkill } from '../scripts/check-reframe-skills.mjs';
import { ownerOf } from './hooks/lib/craft-router.mjs';
import {
  assertIdempotentInstall, block, blocks as blocksFor, detects, HUB, installed, npm, passes, put, removeTemps, session,
} from './hooks/lib/test-fixtures-reframe.mjs';
import { VIDEO_DOMAIN, videoAnchor } from './hooks/lib/video-prod.mjs';

const { skill: SKILL, lexicon: LEXICON } = VIDEO_DOMAIN;
const DIR = path.posix.dirname(SKILL);
const SPEC = `${DIR}/templates/video.spec.example.json`;
const blocks = (res, ...patterns) => blocksFor('video-prod', res, ...patterns);
const file = (rel, content = '') => ({ file_path: rel, content });
let zero; // installed, no manifest yet
let studio; // Remotion next to a web app and a game folder

before(() => {
  [zero, studio] = [installed(), installed()];
  put(studio, 'package.json', npm('remotion', 'react', 'next', 'three'));
});
after(removeTemps);

test('1. Skill and lexicon: frontmatter, budget, anchors, presets and template are clean, and the audit detects defects', () => {
  const [skill, lexicon] = readReframeSkill('video-prod');
  assert.match(skill.replace(/\r\n/g, '\n'), /^---\nname: video-prod\ndescription: .{40,}\n---\n/);
  const { problems, techniques } = checkReframeSkill('video-prod', skill, lexicon);
  assert.deepEqual([...problems, ...brokenJson('video-prod')], []);
  assert.equal(techniques.length, 7 + 7 + 6 + 6 + 5 + 6);

  const finds = (s, l, pattern) => assert.match(checkReframeSkill('video-prod', s, l).problems.join('\n'), pattern);
  finds(skill + 'x'.repeat(3200), lexicon, /limit: 3200/);
  finds(`${skill}\n\`#camera\``, lexicon, /cites #camera/);
  finds(skill, lexicon.replace('{#audio-mastering}', ''), /missing the anchor \{#audio-mastering\}/);
  finds(skill, lexicon.replace('`Tráiler / Showcase', '`Trailer'), /missing preset: Tráiler/);
  finds(skill, lexicon.replace('- **Beat-Sync / Hit-Sync Editing**', '- **Beat Magic**'), /not in the catalog: Beat Magic/);
  finds(skill, lexicon.replace('#### QA Rules', '#### Notes'), /"QA Rules" is missing/);
});

test('2. Template: complete, with contiguous scenes, known backends and three hooks', () => {
  const spec = JSON.parse(fs.readFileSync(path.join(HUB, SPEC), 'utf8'));
  for (const key of ['project', 'preset', 'aspectRatios', 'fps', 'brandTokens', 'audioMaster', 'variants', 'scenes']) assert.ok(spec[key], key);
  for (const key of ['voice', 'transcriptPath', 'music', 'targetLufs']) assert.ok(spec.audioMaster[key], key);
  assert.ok(readReframeSkill('video-prod')[1].includes(`\`${spec.preset}\``), 'the preset exists in the lexicon');
  assert.equal(spec.variants.hooks.length, 3);
  assert.ok(spec.variants.ctas.length > 1);
  spec.scenes.forEach((scene, i) => {
    assert.equal(scene.startSec, i === 0 ? 0 : spec.scenes[i - 1].endSec, `${scene.id} starts where the previous one ends`);
    assert.ok(scene.endSec > scene.startSec);
    assert.ok(['remotion', 'playwright', 'ffmpeg', 'blender'].includes(scene.backend));
    assert.ok(typeof scene.caption === 'string' && Array.isArray(scene.assets));
  });
});

test('3. Bootstrap: two installs give the same skill, reference, template, script, hooks, command and lock hashes', () => {
  assertIdempotentInstall(zero, SKILL, LEXICON, SPEC, `${DIR}/scripts/video-qa.mjs`);
});

test('4. New video file blocks with #presets and the module section, also in a project from zero', () => {
  for (const dir of [zero, studio]) {
    const s = session(dir);
    blocks(s.pre('Write', file('video.spec.json', '{}')), /new file/, /#presets \+ #hooks-retention/);
    blocks(s.pre('Write', file(path.join(dir, 'src/video/scenes/HookScene.tsx'))), /#presets \+ #motion-typography \+ #safe-zones-formats/);
    s.read(LEXICON);
    passes(s.pre('Write', file('video.spec.json', '{}')));
  }
});

test('5. Existing file: a large edit blocks until the skill is read, a small edit always passes', () => {
  const [ad, hookScene] = ['src/video/compositions/MainAd.tsx', 'src/video/scenes/HookScene.tsx'];
  for (const rel of [ad, hookScene]) put(studio, rel, 'const a = 1;\n');
  const s = session(studio);
  const edit = (n, rel = ad) => ({ file_path: rel, old_string: 'const a = 1;', new_string: block(n) });
  passes(s.pre('Edit', edit(4, hookScene)));
  passes(s.pre('Edit', edit(24)));
  blocks(s.pre('Edit', edit(25)), /large change, 25 lines/, /#motion-typography/);
  blocks(s.pre('Edit', edit(10), { PINGELO_VIDEO_PROD_MIN_LINES: '10' }));
  s.read('.agents/skills/reframe-app/SKILL.md');
  blocks(s.pre('Edit', edit(25))); // another skill does not unlock this one
  s.read(SKILL);
  passes(s.pre('Edit', edit(60)));
});

test('6. No collision: video, app and game files of one repository go to one skill each', () => {
  const s = session(studio);
  const write = (rel, env) => s.pre('Write', file(rel, block(40)), env);
  blocks(write('src/video/Root.tsx'));
  blocksFor('reframe-app', write('src/app/dashboard/page.tsx'));
  blocksFor('reframe-game', write('src/game/combat.ts'));
  // With its step off, a video file does not fall through to the other two.
  passes(write('src/video/Root.tsx', { PINGELO_VIDEO_PROD_MODE: 'off' }));
  passes(write('src/video/Root.tsx', { PINGELO_SKIP_VIDEO_PROD: '1' }));
  blocksFor('reframe-game', write('src/game/combat.ts', { PINGELO_VIDEO_PROD_MODE: 'off' }));
  const warned = write('src/video/Root.tsx', { PINGELO_VIDEO_PROD_MODE: 'warn' });
  assert.equal(warned.status, 0);
  assert.match(JSON.parse(warned.stdout).hookSpecificOutput.additionalContext, /^WARNING \[video-prod/);
});

test('7. Without the skill installed, video files pass and never ask for another skill', () => {
  const dir = path.join(studio, DIR);
  fs.renameSync(dir, `${dir}.off`);
  try {
    const s = session(studio);
    for (const rel of ['video.spec.json', 'src/video/Root.tsx', 'src/video/scenes/Intro.tsx']) passes(s.pre('Write', file(rel, block(40))));
  } finally {
    fs.renameSync(`${dir}.off`, dir);
  }
});

test('8. Owner of each path, by project', () => {
  const owner = (files, rel) => detects((root, r) => ownerOf(root, r)?.name ?? null, files, rel);
  const [video, game, app] = ['video-prod', 'reframe-game', 'reframe-app'];
  const remotion = { 'package.json': npm('remotion', 'react') };
  const web = { 'package.json': npm('next', 'react') };
  const web3d = { 'package.json': npm('three') };
  const cases = [
    [{}, 'video.spec.json', video], [{}, 'remotion.config.ts', video], [{}, 'compositions/Ad.tsx', video], [{}, 'video/captions.srt', video],
    [{}, 'scripts/render-all.mjs', video], [{}, 'timeline.json', video], [{}, 'renders/batch.py', video],
    [remotion, 'src/Root.tsx', video], [remotion, 'src/scenes/Intro.tsx', video], [remotion, 'src/components/Button.tsx', app],
    [{ 'package.json': npm('remotion', '@remotion/three', 'three') }, 'src/scenes/Camera.tsx', video],
    [{ 'package.json': npm('three'), 'video.spec.json': '{}' }, 'src/scenes/level.ts', game],
    [{ 'package.json': npm('phaser', 'remotion') }, 'src/scenes/Level.ts', game],
    [{ 'package.json': npm('phaser', 'remotion') }, 'video/scenes/Title.tsx', video],
    [{ 'package.json': npm('three', 'remotion') }, 'src/game/Root.tsx', game],
    [{ 'project.godot': '', 'video.spec.json': '{}' }, 'scenes/main.tscn', game],
    [web3d, 'src/scenes/level.ts', game], [web3d, 'scripts/render-sprites.py', null], [web, 'scripts/render-emails.ts', null],
    [web, 'src/data/timeline.json', null], [web, 'src/components/Video.tsx', app], [web, 'src/app/page.tsx', app],
    [{ 'apps/ads/package.json': npm('remotion'), 'package.json': npm('turbo') }, 'apps/ads/src/video/Ad.tsx', video],
    [{ 'apps/ads/package.json': npm('remotion'), 'apps/web/package.json': npm('next') }, 'apps/web/src/components/Video.tsx', app],
    [remotion, 'src/video/Ad.test.tsx', null], [remotion, 'src/video/notes.md', null], [{}, 'video/package.json', null], [{}, 'src/main.ts', null],
  ];
  for (const [files, rel, expected] of cases) assert.equal(owner(files, rel), expected, `${JSON.stringify(files)} ${rel}`);
});

test('9. Section hints by file', () => {
  const [motion, audio] = ['#motion-typography + #safe-zones-formats', '#audio-mastering + #pacing-editing'];
  const expected = {
    'video.spec.json': '#hooks-retention', 'src/video/audioMix.ts': audio, 'video/voiceover.py': audio, 'video/transcript.json': audio,
    'src/video/captions.ts': motion, 'video/subtitles.srt': motion, 'src/scenes/Intro.tsx': motion, 'compositions/Ad.tsx': motion,
    'video/capture-ui.mjs': '#backends-pipeline', 'video/blender_logo.py': '#backends-pipeline', 'scripts/render-all.mjs': '#backends-pipeline',
    'remotion.config.ts': '#backends-pipeline', 'timeline.json': '#pacing-editing', 'src/video/Root.tsx': '#hooks-retention',
  };
  for (const [rel, anchor] of Object.entries(expected)) assert.equal(videoAnchor(rel), anchor, rel);
});
