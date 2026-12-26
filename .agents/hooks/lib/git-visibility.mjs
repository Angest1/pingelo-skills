// Decides whether the files the installer creates are versioned by the target repository.
// Default: they stay local, listed in `.git/info/exclude`, so publishing a project never publishes someone's workflow.
// Teams that want to share it opt in with `--versioned`.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const BEGIN = '# BEGIN AGENT-SKILLS';
const END = '# END AGENT-SKILLS';
const RECORD = '.agents/local/created-paths.json';

// Everything the installer (or the pingelo switch it runs) may create. A directory ends with `/`.
const CANDIDATES = [
  '.agents/',
  'AGENTS.md',
  'CLAUDE.md',
  '.claude/settings.json',
  '.gemini/GEMINI.md',
  '.gemini/settings.json',
  '.cursor/hooks.json',
  '.cursor/mcp.json',
  '.cursor/rules/00-agent-skills.mdc',
  '.codex/config.toml',
  '.mcp.json',
  '.pingelo-cache/',
  '.pingelo-docs/',
];
// Created while hooks or tools run, after the install: they are listed even though they do not exist yet.
const RUNTIME = ['.pingelo-cache/', '.pingelo-docs/'];

function git(dir, args) {
  const res = spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
  return res.status === 0 ? res.stdout.trim() : null;
}

function readRecord(targetDir) {
  try {
    const data = JSON.parse(fs.readFileSync(path.join(targetDir, RECORD), 'utf8'));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function candidatesFor(commands) {
  return [...CANDIDATES, ...commands.map((c) => `.claude/skills/${c}/`)];
}

/** Call before the installer writes anything: what already exists belongs to the project. */
export function snapshotExisting(targetDir, commands = []) {
  return new Set(candidatesFor(commands).filter((rel) => fs.existsSync(path.join(targetDir, rel))));
}

/** `versioned` when asked for now, asked for before, or the project already tracks `.agents/`. */
export function resolveVisibility(targetDir, flag = '') {
  const inRepo = git(targetDir, ['rev-parse', '--is-inside-work-tree']) === 'true';
  if (flag) {
    if (inRepo) git(targetDir, ['config', '--local', 'pingelo.versioned', String(flag === 'versioned')]);
    return flag;
  }
  if (!inRepo) return 'local';
  const saved = git(targetDir, ['config', '--local', '--get', 'pingelo.versioned']);
  if (saved) return saved === 'true' ? 'versioned' : 'local';
  return git(targetDir, ['ls-files', '--', '.agents']) ? 'versioned' : 'local';
}

function writeBlock(file, lines) {
  const cur = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : '';
  const rest = cur.replace(new RegExp(`${BEGIN}\\n[\\s\\S]*?${END}\\n?`), '').trimEnd();
  const block = lines.length ? `${BEGIN}\n${lines.join('\n')}\n${END}\n` : '';
  const next = [rest, block].filter(Boolean).join('\n');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, next.endsWith('\n') || !next ? next : `${next}\n`, 'utf8');
}

/**
 * Records what this install created and, in `local` mode, excludes it from git. Returns the paths the person has to
 * decide about: files that were already there, and files git already tracks. Nothing is ever untracked from here.
 */
export function applyVisibility(targetDir, { visibility, existing, commands = [] }) {
  const all = candidatesFor(commands);
  const recorded = new Set(readRecord(targetDir));
  const created = all.filter(
    (rel) => recorded.has(rel) || (!existing.has(rel) && (RUNTIME.includes(rel) || fs.existsSync(path.join(targetDir, rel)))),
  );
  fs.mkdirSync(path.join(targetDir, path.dirname(RECORD)), { recursive: true });
  fs.writeFileSync(path.join(targetDir, RECORD), `${JSON.stringify(created, null, 2)}\n`, 'utf8');

  const report = { inRepo: false, preexisting: [], tracked: [] };
  const excludePath = git(targetDir, ['rev-parse', '--git-path', 'info/exclude']);
  if (excludePath === null) return report;
  report.inRepo = true;
  const excludeFile = path.resolve(targetDir, excludePath);
  if (visibility === 'versioned') {
    if (fs.existsSync(excludeFile)) writeBlock(excludeFile, []);
    return report;
  }
  const prefix = git(targetDir, ['rev-parse', '--show-prefix']) || '';
  writeBlock(excludeFile, created.map((rel) => `/${prefix}${rel}`));
  report.tracked = all.filter((rel) => git(targetDir, ['ls-files', '--', rel]));
  report.preexisting = all.filter(
    (rel) => !created.includes(rel) && !report.tracked.includes(rel) && fs.existsSync(path.join(targetDir, rel)),
  );
  return report;
}

export function describeVisibility(visibility, report) {
  if (visibility === 'versioned') return 'Workflow files are versioned with the project (use --local to keep them out of git).\n';
  if (!report.inRepo) return 'Not a git repository: run the installer again after "git init" to keep the workflow files out of git.\n';
  const lines = ['Workflow files stay out of git (.git/info/exclude). Use --versioned to share them with a team.'];
  if (report.tracked.length) lines.push(`[WARN] Already tracked, so still versioned: ${report.tracked.join(', ')} (git rm -r --cached <path> to stop).`);
  if (report.preexisting.length) lines.push(`[WARN] Existed before the install, so not excluded: ${report.preexisting.join(', ')}`);
  return `${lines.join('\n')}\n`;
}
