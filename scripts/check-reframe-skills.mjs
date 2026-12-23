#!/usr/bin/env node
// Audit of the `reframe-game`, `reframe-app` and `video-prod` skills: size budget, anchors, genre presets, and that presets only cite catalogued techniques.
// Usage: node scripts/check-reframe-skills.mjs   -> exit 0 when clean, 1 with one line per problem.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MAX_SKILL_CHARS = 3200;
// `core`: the preset part that holds 5 to 7 entries. `value`: what the starting column must contain.
export const SPECS = {
  'reframe-game': {
    lexicon: 'game-craft-lexicon.md',
    categories: ['movement', 'combat-juice', 'camera', 'fair-cheating', 'audio', 'ui-ux-arch'],
    presets: ['Horde / Roguelite 3D', 'Action RPG 3D', 'Simulación / Gestión / Estrategia'],
    core: 'Core Feel',
    support: ['Architecture and Performance Guardrails'],
    value: { pattern: /\d/, name: 'number' },
  },
  'reframe-app': {
    lexicon: 'app-craft-lexicon.md',
    categories: ['perceived-speed', 'ux-clarity', 'resilience', 'distributed-correctness', 'data-api', 'observability-security'],
    presets: [
      'SaaS B2B / Multi-Tenant ERP & Dashboards',
      'Landing Pages Comerciales & Conversión',
      'Plataformas Real-Time, Scanners, Telemetría & APIs Resilientes',
    ],
    core: 'Core Craft',
    support: ['Architecture and Data Guardrails'],
    value: { pattern: /[\d`]/, name: 'number or contract' },
  },
  'video-prod': {
    lexicon: 'video-craft-lexicon.md',
    categories: ['hooks-retention', 'pacing-editing', 'motion-typography', 'audio-mastering', 'safe-zones-formats', 'backends-pipeline'],
    presets: ['SaaS / Producto B2B', 'Ad / Reel / Short de Marketing', 'Explainer Técnico / Educativo', 'Tráiler / Showcase de Videojuego'],
    core: 'Core Craft',
    support: ['Backend Stack', 'QA Rules'],
    value: { pattern: /[\d`]/, name: 'number or contract' },
    json: ['templates/video.spec.example.json'],
  },
};

const lf = (text) => text.replace(/\r\n/g, '\n');

/** Body of each `## Title {#anchor}` section. */
function splitSections(lexicon) {
  const sections = new Map();
  for (const block of lexicon.split(/^(?=## )/m)) {
    const anchor = block.match(/^## .*\{#([\w-]+)\}/)?.[1];
    if (anchor) sections.set(anchor, block);
  }
  return sections;
}

export function checkReframeSkill(name, skillText, lexiconText) {
  const spec = SPECS[name];
  const requiredAnchors = [...spec.categories, 'presets'];
  const problems = [];
  const skill = lf(skillText);
  const sections = splitSections(lf(lexiconText));

  const size = [...skill].length;
  if (size > MAX_SKILL_CHARS) problems.push(`SKILL.md has ${size} characters (limit: ${MAX_SKILL_CHARS})`);

  for (const anchor of requiredAnchors) if (!sections.has(anchor)) problems.push(`lexicon is missing the anchor {#${anchor}}`);
  const cited = new Set([...skill.matchAll(/`#([a-z][\w-]*)`/g)].map((m) => m[1]));
  for (const anchor of cited) if (!sections.has(anchor)) problems.push(`SKILL.md cites #${anchor}, which the lexicon does not define`);
  for (const anchor of requiredAnchors) if (!cited.has(anchor)) problems.push(`SKILL.md does not route to #${anchor}`);

  const techniques = new Set();
  for (const anchor of spec.categories) {
    const rows = [...(sections.get(anchor) || '').matchAll(/^\| \*\*(.+?)\*\* \|(.*)\|$/gm)];
    if (rows.length === 0) problems.push(`#${anchor} has no techniques`);
    for (const [, technique, rest] of rows) {
      if (techniques.has(technique)) problems.push(`technique defined twice: ${technique}`);
      techniques.add(technique);
      const cells = rest.split('|').map((c) => c.trim());
      if (cells.length !== 3 || cells.some((c) => !c)) problems.push(`${technique}: needs purpose, starting values and implementation note`);
      else if (!spec.value.pattern.test(cells[1])) problems.push(`${technique}: starting values have no ${spec.value.name}`);
    }
  }

  const presetBlocks = (sections.get('presets') || '').split(/^(?=### )/m).slice(1);
  for (const preset of spec.presets) {
    const block = presetBlocks.find((b) => b.split('\n', 1)[0].includes(`\`${preset}`));
    if (!block) {
      problems.push(`missing preset: ${preset}`);
      continue;
    }
    for (const part of [spec.core, ...spec.support, 'Anti-Patterns']) {
      const body = block.split(/^(?=#### )/m).find((b) => b.startsWith(`#### ${part}\n`)) || '';
      const bullets = body.split('\n').filter((l) => l.startsWith('- '));
      if (bullets.length === 0) problems.push(`${preset}: "${part}" is missing or empty`);
      if (part === spec.core && bullets.length && (bullets.length < 5 || bullets.length > 7)) {
        problems.push(`${preset}: ${spec.core} needs 5 to 7 entries (found ${bullets.length})`);
      }
      if (part === 'Anti-Patterns') continue;
      for (const bullet of bullets) if (!bullet.includes('**')) problems.push(`${preset}: entry without a technique: ${bullet}`);
    }
    for (const [, technique] of block.matchAll(/\*\*(.+?)\*\*/g)) {
      if (!techniques.has(technique)) problems.push(`${preset}: technique not in the catalog: ${technique}`);
    }
  }
  return { problems, techniques: [...techniques], size };
}

export function readReframeSkill(name) {
  const dir = path.join(ROOT, '.agents', 'skills', name);
  return [
    fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8'),
    fs.readFileSync(path.join(dir, 'references', SPECS[name].lexicon), 'utf8'),
  ];
}

/** JSON files of the skill that do not parse. */
export function brokenJson(name) {
  return (SPECS[name].json || []).flatMap((rel) => {
    try {
      JSON.parse(fs.readFileSync(path.join(ROOT, '.agents', 'skills', name, rel), 'utf8'));
      return [];
    } catch (err) {
      return [`${rel}: ${err.message}`];
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const [name, spec] of Object.entries(SPECS)) {
    const { problems, techniques, size } = checkReframeSkill(name, ...readReframeSkill(name));
    problems.push(...brokenJson(name));
    for (const problem of problems) console.log(`${name}: ${problem}`);
    if (problems.length > 0) process.exitCode = 1;
    else console.log(`${name}: OK (${size} characters, ${spec.categories.length + 1} anchors, ${techniques.length} techniques, ${spec.presets.length} presets)`);
  }
}
