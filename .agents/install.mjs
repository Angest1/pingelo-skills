#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildAgentBlock,
  configureClaude,
  configureCursor,
  configureGemini,
  configureGitPreCommit,
  removeDelimitedBlock,
  upsertDelimitedBlock,
} from './hooks/lib/installer-configs.mjs';
import { resolveRepoProfile } from './hooks/lib/detect-profile.mjs';
import { CLAUDE_COMMANDS, writeClaudeCommands } from './sync/claude-commands.mjs';
import { applyVisibility, describeVisibility, resolveVisibility, snapshotExisting } from './hooks/lib/git-visibility.mjs';
import { buildLockfile, listManagedFiles, MAPPED_FILES, writeLockfile } from './sync/lockfile.mjs';
import { registerProject } from './sync/registry.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HUB_ROOT = path.resolve(HERE, '..');

function parseArgs(argv) {
  const opts = {
    target: '',
    agents: ['claude', 'gemini', 'cursor', 'git'],
    packs: 'all',
    profile: 'auto',
    check: false,
    uninstall: false,
    bridgesOnly: false,
    visibility: '',
  };
  for (const arg of argv) {
    if (arg === '--check') opts.check = true;
    else if (arg === '--uninstall') opts.uninstall = true;
    else if (arg === '--bridges-only') opts.bridgesOnly = true;
    else if (arg === '--versioned') opts.visibility = 'versioned';
    else if (arg === '--local') opts.visibility = 'local';
    else if (arg.startsWith('--profile=')) {
      const p = arg.slice('--profile='.length).trim();
      if (['auto', 'lite', 'standard', 'factory'].includes(p)) opts.profile = p;
    } else if (arg.startsWith('--agents=')) {
      const raw = arg.slice('--agents='.length).trim();
      opts.agents = raw === 'all' ? ['claude', 'gemini', 'cursor', 'git'] : raw.split(',').map((s) => s.trim()).filter(Boolean);
    } else if (arg.startsWith('--packs=')) {
      opts.packs = arg.slice('--packs='.length).trim() || 'all';
    } else if (!arg.startsWith('-') && !opts.target) {
      opts.target = arg;
    }
  }
  return opts;
}

function copyDirReal(src, dest, skipNames = new Set(), skipPredicate = null) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (skipNames.has(entry.name)) continue;
    if (skipPredicate && skipPredicate(entry.name)) continue;
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDirReal(s, d, skipNames, skipPredicate);
    else if (entry.isFile()) fs.copyFileSync(s, d);
  }
}

function hashDirLf(dir) {
  const hash = crypto.createHash('sha256');
  function walk(cur) {
    for (const entry of fs.readdirSync(cur, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        hash.update(path.relative(dir, full).replace(/\\/g, '/'));
        hash.update(fs.readFileSync(full));
      }
    }
  }
  walk(dir);
  return hash.digest('hex');
}

function getSkillPack(skillName, thirdPartyLock) {
  if (thirdPartyLock[skillName]?.pack) return thirdPartyLock[skillName].pack;
  const f = path.join(HUB_ROOT, '.agents', 'skills', skillName, 'SKILL.md');
  if (!fs.existsSync(f)) return 'core';
  const m = fs.readFileSync(f, 'utf8').match(/^  pack:\s*(.+)$/m);
  return m ? m[1].trim() : 'core';
}

function ensureGitignoreEntries(targetDir, entries) {
  const giPath = path.join(targetDir, '.gitignore');
  const cur = fs.existsSync(giPath) ? fs.readFileSync(giPath, 'utf8').replace(/\r\n/g, '\n') : '';
  const lines = cur ? cur.split('\n') : [];
  let changed = false;
  for (const entry of entries) {
    if (!lines.some((l) => l.trim() === entry)) {
      lines.push(entry);
      changed = true;
    }
  }
  if (changed || !fs.existsSync(giPath)) {
    fs.writeFileSync(giPath, lines.filter((l, i, arr) => i < arr.length - 1 || l !== '').join('\n') + '\n', 'utf8');
  }
}

function ensureLocalWorkspace(targetDir) {
  const candidatesDir = path.join(targetDir, '.agents', 'local', 'candidates');
  fs.mkdirSync(candidatesDir, { recursive: true });
  const readmePath = path.join(targetDir, '.agents', 'local', 'README.md');
  if (!fs.existsSync(readmePath)) {
    fs.writeFileSync(
      readmePath,
      [
        '# Project-Local Agent Rules (`.agents/local/`)',
        '',
        'This directory belongs exclusively to this repository and is **never overwritten** by `.agents/sync.mjs pull` or `.agents/install.mjs`.',
        '',
        '- Put project-specific notes, overrides, or private rules directly under `.agents/local/`.',
        '- Put agnostic draft skills or hooks you want to promote to the Hub under `.agents/local/candidates/skills/<name>/SKILL.md` or `.agents/local/candidates/hooks/...`, then run:',
        '  `node .agents/sync.mjs promote --include-local`',
        '',
      ].join('\n'),
      'utf8',
    );
  }
}

function ensureMemoryScaffold(targetDir) {
  const memoryDir = path.join(targetDir, '.agents', 'memory');
  const topicsDir = path.join(memoryDir, 'topics');
  const indexPath = path.join(memoryDir, 'MEMORY.md');
  fs.mkdirSync(topicsDir, { recursive: true });
  if (!fs.existsSync(indexPath)) {
    const templatePath = path.join(HUB_ROOT, '.agents', 'skills', 'memory-protocol', 'templates', 'MEMORY.md');
    if (fs.existsSync(templatePath)) {
      fs.copyFileSync(templatePath, indexPath);
    } else {
      fs.writeFileSync(indexPath, '# Project Memory Index\n', 'utf8');
    }
  }
}

export function configureAgentBridges(targetDir, manifest, agents = ['claude', 'gemini', 'cursor', 'git'], visibility = 'local') {
  // A local workflow leaves the project's public .gitignore alone.
  if (visibility === 'versioned') {
    ensureGitignoreEntries(targetDir, [
      '.agents/.state/',
      '.agents/remediation/',
      '.agents/remediation-reports/',
      '.agents/.backup-migrate-*/',
      '.agents/.backup-force-*/',
      '.agents/local/HANDOFF.md',
      '.agents/local/MEMORY.local.md',
      '.agents/local/created-paths.json',
      '.agents/local/handoff-respaldos/',
      '.agents/local/scripts/',
    ]);
  }
  upsertDelimitedBlock(path.join(targetDir, 'AGENTS.md'), buildAgentBlock(manifest));
  if (agents.includes('claude')) {
    configureClaude(targetDir, manifest, false);
    writeClaudeCommands(targetDir);
  }
  if (agents.includes('gemini')) configureGemini(targetDir, manifest, false);
  if (agents.includes('cursor')) configureCursor(targetDir, manifest, false);
  // Husky hooks are versioned: a local workflow must not ask teammates to run files they do not have.
  const sharedHook = fs.existsSync(path.join(targetDir, '.husky', 'pre-commit'));
  if (agents.includes('git') && !(visibility === 'local' && sharedHook)) configureGitPreCommit(targetDir, false);
}

function runCheck(targetDir, agents) {
  const errors = [];
  const mustExist = [
    '.agents/hooks/manifest.json',
    '.agents/hooks/rule-catalog.json',
    '.agents/hooks/session-start.mjs',
    '.agents/hooks/pre-compact.mjs',
    '.agents/hooks/track-reads.mjs',
    '.agents/hooks/gate-reads.mjs',
    '.agents/hooks/heavy-command-guard.mjs',
    '.agents/hooks/command-security-guard.mjs',
    '.agents/hooks/pingelo-mcp-guard.mjs',
    '.agents/hooks/pingelo-stop-guard.mjs',
    '.agents/hooks/audit-rules.mjs',
    '.agents/hooks/lib/detect-profile.mjs',
    '.agents/scripts/pingelo-exec.mjs',
    '.agents/scripts/pingelo-run.mjs',
  ];
  for (const rel of mustExist) {
    const full = path.join(targetDir, rel);
    if (!fs.existsSync(full)) errors.push(`Missing required file: ${rel}`);
  }
  const jsonChecks = ['.agents/hooks/manifest.json', '.agents/hooks/rule-catalog.json'];
  if (agents.includes('claude')) jsonChecks.push('.claude/settings.json');
  if (agents.includes('gemini')) jsonChecks.push('.gemini/settings.json');
  if (agents.includes('cursor')) jsonChecks.push('.cursor/hooks.json');
  for (const rel of jsonChecks) {
    const full = path.join(targetDir, rel);
    if (!fs.existsSync(full)) {
      errors.push(`Missing config JSON: ${rel}`);
      continue;
    }
    try {
      JSON.parse(fs.readFileSync(full, 'utf8'));
    } catch (err) {
      errors.push(`Invalid JSON in ${rel}: ${err.message}`);
    }
  }
  if (errors.length > 0) {
    process.stderr.write(`Install check FAILED (${errors.length} issues):\n- ${errors.join('\n- ')}\n`);
    process.exit(1);
  }
  process.stdout.write(`Install check PASSED for ${targetDir}\n`);
}

/** Turns the pingelo MCP server on or off with its own command, when this machine has it. Never fails the install. */
function switchPingelo(targetDir, action) {
  const script = path.join(process.env.PINGELO_MCP_HOME || '', 'scripts', 'pingelo.mjs');
  if (!process.env.PINGELO_MCP_HOME || !fs.existsSync(script)) return;
  const res = spawnSync(process.execPath, [script, action, targetDir, '--config-only'], { encoding: 'utf8' });
  if (res.status !== 0) process.stderr.write(`[WARN] pingelo ${action}: ${res.stdout || ''}${res.stderr || ''}`);
}

export function runInstall(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv);
  if (!opts.target) {
    process.stderr.write(
      'Usage: node .agents/install.mjs <target-project-dir> [--agents=all|claude,gemini,cursor,git] [--packs=all|...] [--versioned|--local] [--check] [--uninstall]\n',
    );
    process.exit(2);
  }
  const targetDir = path.resolve(opts.target);
  if (!fs.existsSync(targetDir) || !fs.statSync(targetDir).isDirectory()) {
    process.stderr.write(`Target directory does not exist: ${targetDir}\n`);
    process.exit(2);
  }

  if (opts.check) {
    runCheck(targetDir, opts.agents);
    return;
  }

  const manifest = JSON.parse(fs.readFileSync(path.join(HUB_ROOT, '.agents', 'hooks', 'manifest.json'), 'utf8'));

  if (opts.uninstall) {
    removeDelimitedBlock(path.join(targetDir, 'AGENTS.md'));
    if (opts.agents.includes('claude')) {
      configureClaude(targetDir, manifest, true);
      writeClaudeCommands(targetDir, []);
    }
    if (opts.agents.includes('gemini')) configureGemini(targetDir, manifest, true);
    if (opts.agents.includes('cursor')) configureCursor(targetDir, manifest, true);
    if (opts.agents.includes('git')) configureGitPreCommit(targetDir, true);
    switchPingelo(targetDir, 'off');
    process.stdout.write(`Uninstalled .agents/hooks/ integrations from ${targetDir}\n`);
    return;
  }

  const commands = CLAUDE_COMMANDS.map((c) => c.command);
  const existing = snapshotExisting(targetDir, commands);
  const visibility = resolveVisibility(targetDir, opts.visibility);

  if (opts.bridgesOnly) {
    configureAgentBridges(targetDir, manifest, opts.agents, visibility);
    applyVisibility(targetDir, { visibility, existing, commands });
    return;
  }

  const selectedPacks =
    opts.packs === 'all'
      ? null
      : new Set(opts.packs.split(',').map((p) => p.trim()).filter(Boolean));
  const thirdPartyLock = fs.existsSync(path.join(HUB_ROOT, 'skills-lock.json'))
    ? JSON.parse(fs.readFileSync(path.join(HUB_ROOT, 'skills-lock.json'), 'utf8')).skills || {}
    : {};

  // 1. Copy .agents/skills/ (real files, no symlinks)
  const srcSkillsDir = path.join(HUB_ROOT, '.agents', 'skills');
  const destSkillsDir = path.join(targetDir, '.agents', 'skills');
  fs.mkdirSync(destSkillsDir, { recursive: true });
  const installedSkills = [];
  for (const skillName of fs.readdirSync(srcSkillsDir).sort()) {
    const srcSkill = path.join(srcSkillsDir, skillName);
    if (!fs.statSync(srcSkill).isDirectory()) continue;
    const pack = getSkillPack(skillName, thirdPartyLock);
    if (selectedPacks && !selectedPacks.has(pack)) continue;
    copyDirReal(srcSkill, path.join(destSkillsDir, skillName));
    installedSkills.push(skillName);
  }

  // 2. Copy .agents/hooks/ (excluding transient .state and Hub-only test fixtures)
  copyDirReal(
    path.join(HUB_ROOT, '.agents', 'hooks'),
    path.join(targetDir, '.agents', 'hooks'),
    new Set(['.state']),
    (name) => /^test-fixtures-[^/]+\.mjs$/.test(name),
  );

  // 3. Preserve optional sync.mjs / sync/ if present in hub
  for (const extra of ['sync.mjs', 'sync']) {
    const srcExtra = path.join(HUB_ROOT, '.agents', extra);
    const destExtra = path.join(targetDir, '.agents', extra);
    if (fs.existsSync(srcExtra)) {
      if (fs.statSync(srcExtra).isDirectory()) copyDirReal(srcExtra, destExtra);
      else fs.copyFileSync(srcExtra, destExtra);
    }
  }

  // 4. Copy prompts/remediation/ -> .agents/remediation/ and scripts/audit/ -> .agents/audit/
  const srcRem = path.join(HUB_ROOT, 'prompts', 'remediation');
  if (fs.existsSync(srcRem)) {
    copyDirReal(srcRem, path.join(targetDir, '.agents', 'remediation'));
  }
  const srcAudit = path.join(HUB_ROOT, 'scripts', 'audit');
  if (fs.existsSync(srcAudit)) {
    copyDirReal(srcAudit, path.join(targetDir, '.agents', 'audit'));
  }
  for (const mapped of MAPPED_FILES) {
    const srcFile = path.join(HUB_ROOT, mapped.hub);
    const destFile = path.join(targetDir, mapped.project);
    if (fs.existsSync(srcFile)) {
      fs.mkdirSync(path.dirname(destFile), { recursive: true });
      fs.copyFileSync(srcFile, destFile);
    }
  }

  // 5. Write .agents/pingelo.lock compatible with scripts/install.sh
  const version = fs.existsSync(path.join(HUB_ROOT, 'VERSION'))
    ? fs.readFileSync(path.join(HUB_ROOT, 'VERSION'), 'utf8').trim()
    : '1.0.0';
  const lockLines = [
    `version=${version}`,
    `packs=${opts.packs}`,
    `skills=`,
    `exclude=`,
    `installed=${new Date().toISOString()}`,
    ...installedSkills.map((s) => `skill:${s}=${hashDirLf(path.join(destSkillsDir, s))}`),
  ];
  fs.writeFileSync(path.join(targetDir, '.agents', 'pingelo.lock'), lockLines.join('\n') + '\n', 'utf8');

  // 6. Create .agents/local/candidates/ and .agents/memory/ scaffold (never overwritten), generate skills-lock.json, and register project
  // Only the first install turns pingelo on: a later one must respect a project where the user turned it off.
  const firstInstall = !fs.existsSync(path.join(targetDir, '.agents', 'skills-lock.json'));
  ensureLocalWorkspace(targetDir);
  ensureMemoryScaffold(targetDir);
  const detected = resolveRepoProfile(targetDir, { writeCache: false });
  const managedHashes = listManagedFiles(HUB_ROOT, { packs: opts.packs, packLookupRoot: HUB_ROOT });
  const skillsLock = buildLockfile({ hubDir: HUB_ROOT, packs: opts.packs, profile: opts.profile, detected, fileHashes: managedHashes });
  writeLockfile(targetDir, skillsLock);
  registerProject({
    hubPath: HUB_ROOT,
    projectPath: targetDir,
    name: path.basename(targetDir),
    lastSyncedCommit: skillsLock.syncedCommit,
  });

  // 7. Agent configurations, then whether git sees any of it
  configureAgentBridges(targetDir, manifest, opts.agents, visibility);
  if (firstInstall) switchPingelo(targetDir, 'on');
  const report = applyVisibility(targetDir, { visibility, existing, commands });
  process.stdout.write(describeVisibility(visibility, report));

  process.stdout.write(
    `Installed pingelo-skills v${version} (${installedSkills.length} skills + .agents/hooks/) into ${targetDir} [agents: ${opts.agents.join(',')}]\n`,
  );
}

if (process.argv[1]?.endsWith('install.mjs')) {
  runInstall();
}
