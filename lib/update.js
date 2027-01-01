import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import {
  PACKAGE_ROOT,
  copyDirOverwrite,
  readJsonSafe,
  readOebConfig,
  sha256File,
  toPosixPath,
  upsertGlobalOebRule,
  mergeAntigravityHooks,
  mergeClaudeHooks,
  configureOebMcp,
} from './fsutil.js';

export const REPO_SLUG = 'dokyanh220/brain-hub';
export const REPO_URL = `https://github.com/${REPO_SLUG}.git`;
const HOOK_FILES = ['on_session_start.js', 'on_prompt.js', 'on_pre_edit.js', 'on_edit.js', 'on_stop.js'];

export function parseSemverTag(tag) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(tag || '').trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

export function pickLatestSemverTag(tags) {
  let best = null;
  let bestVer = null;
  for (const tag of tags || []) {
    const v = parseSemverTag(tag);
    if (!v) continue;
    if (
      !bestVer ||
      v[0] > bestVer[0] ||
      (v[0] === bestVer[0] && (v[1] > bestVer[1] || (v[1] === bestVer[1] && v[2] > bestVer[2])))
    ) {
      best = String(tag).trim();
      bestVer = v;
    }
  }
  return best;
}

export function isGitRepo(rootDir) {
  return fs.existsSync(path.join(rootDir, '.git'));
}

export function resolveVaultOptional(explicitPath) {
  const candidate = explicitPath || process.env.VAULT_PATH || readOebConfig()?.vaultPath || '';
  if (!candidate) return null;
  const abs = path.resolve(candidate);
  return fs.existsSync(path.join(abs, '.obsidian')) ? abs : null;
}

export function detectSyncTargets({ homeDir = os.homedir(), vaultPath = null } = {}) {
  const readText = (p) => {
    try {
      return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
    } catch {
      return '';
    }
  };
  const hasVault = Boolean(vaultPath && fs.existsSync(path.join(vaultPath, '.obsidian')));
  const geminiMdPath = path.join(homeDir, '.gemini', 'config', 'GEMINI.md');
  const globalHooksPath = path.join(homeDir, '.gemini', 'config', 'hooks.json');
  const mcpConfigPath = path.join(homeDir, '.gemini', 'config', 'mcp_config.json');
  const claudeSettingsPath = hasVault ? path.join(vaultPath, '.claude', 'settings.json') : null;

  const mcpJson = readJsonSafe(mcpConfigPath, {});
  return {
    hasVault,
    claudeSettings: Boolean(
      claudeSettingsPath && /on_(session_start|edit|stop)\.js/.test(readText(claudeSettingsPath)),
    ),
    globalGeminiMd: readText(geminiMdPath).includes('<!-- OEB:BEGIN -->'),
    globalHooksJson: /on_(session_start|prompt|pre_edit|edit|stop)\.js/.test(readText(globalHooksPath)),
    globalMcpConfig: Boolean(mcpJson?.mcpServers?.['oeb-mcp']),
  };
}

export function syncInstalledTargets({
  pkgRoot = PACKAGE_ROOT,
  homeDir = os.homedir(),
  vaultPath = resolveVaultOptional(),
} = {}) {
  const synced = [];
  const skipped = [];
  let reloadHint = false;

  // 1. Global skill (always sync)
  const skillsRoot = path.join(homeDir, '.gemini', 'config', 'skills');
  const skillDest = path.join(skillsRoot, 'oeb');
  copyDirOverwrite(path.join(pkgRoot, 'skill'), skillDest);
  synced.push(`Global skill: ${skillDest}`);

  const legacySkill = path.join(skillsRoot, 'obsidian-second-brain');
  if (fs.existsSync(legacySkill)) {
    fs.rmSync(legacySkill, { recursive: true, force: true });
    synced.push(`Đã gỡ skill cũ: ${legacySkill}`);
  }

  const targets = detectSyncTargets({ homeDir, vaultPath });
  if (!targets.hasVault) {
    skipped.push('Vault chưa cấu hình (hoặc thiếu .obsidian/) — bỏ qua sync vault & global config phụ thuộc vault.');
    return { synced, skipped, reloadHint };
  }

  // 2. Vault skill, hooks, templates & .agents/hooks.json
  fs.copyFileSync(path.join(pkgRoot, 'skill', 'SKILL.md'), path.join(vaultPath, '.agent', 'rules.md'));
  copyDirOverwrite(path.join(pkgRoot, 'skill', 'references'), path.join(vaultPath, '.agent', 'references'));
  for (const name of HOOK_FILES) {
    fs.copyFileSync(path.join(pkgRoot, 'hooks', name), path.join(vaultPath, '.agent', 'hooks', name));
  }
  copyDirOverwrite(path.join(pkgRoot, 'templates'), path.join(vaultPath, 'templates'));
  const vaultHooksPath = mergeAntigravityHooks(
    path.join(vaultPath, '.agents', 'hooks.json'),
    '../.agent/hooks',
    vaultPath,
  );
  synced.push(`Vault rules/references/hooks/templates: ${vaultPath}`);
  synced.push(`Vault hooks config: ${vaultHooksPath}`);
  reloadHint = true;

  if (targets.claudeSettings) {
    const claudePath = mergeClaudeHooks(
      path.join(vaultPath, '.claude', 'settings.json'),
      '.agent/hooks',
      vaultPath,
    );
    synced.push(`Claude hooks: ${claudePath}`);
  }

  // 3. Global Antigravity configs (only if already enabled)
  if (targets.globalGeminiMd) {
    synced.push(
      `Global rule: ${upsertGlobalOebRule(path.join(homeDir, '.gemini', 'config', 'GEMINI.md'), vaultPath)}`,
    );
  }
  if (targets.globalHooksJson) {
    synced.push(
      `Global hooks: ${mergeAntigravityHooks(
        path.join(homeDir, '.gemini', 'config', 'hooks.json'),
        `${toPosixPath(vaultPath)}/.agent/hooks`,
        vaultPath,
      )}`,
    );
    reloadHint = true;
  }
  if (targets.globalMcpConfig) {
    synced.push(
      `MCP oeb-mcp: ${configureOebMcp(path.join(homeDir, '.gemini', 'config', 'mcp_config.json'), vaultPath)}`,
    );
    reloadHint = true;
  }

  return { synced, skipped, reloadHint };
}

function hashIfExists(p) {
  return fs.existsSync(p) ? sha256File(p) : null;
}

function defaultRun(cmd, args, opts = {}) {
  const needsShell = process.platform === 'win32' && (cmd === 'npm' || cmd === 'brain-hub');
  return execFileSync(cmd, args, {
    encoding: 'utf8',
    stdio: opts.stdio || 'pipe',
    cwd: opts.cwd,
    env: opts.env || process.env,
    shell: needsShell,
  });
}

async function resolveRemoteRefNpm({ latest, tag, fetchFn }) {
  if (tag) return { targetRef: tag, label: tag };
  const headers = { 'User-Agent': 'brain-hub-cli', Accept: 'application/vnd.github+json' };
  if (latest) {
    const res = await fetchFn(`https://api.github.com/repos/${REPO_SLUG}/commits/main`, { headers });
    if (!res.ok) throw new Error(`Không gọi được GitHub API (HTTP ${res.status}).`);
    const data = await res.json();
    const shortSha = String(data.sha || '').slice(0, 7);
    return { targetRef: 'main', label: shortSha ? `main (${shortSha})` : 'main' };
  }
  const res = await fetchFn(`https://api.github.com/repos/${REPO_SLUG}/tags?per_page=100`, { headers });
  if (!res.ok) throw new Error(`Không lấy được danh sách tag từ GitHub API (HTTP ${res.status}).`);
  const tags = (await res.json()).map((t) => t.name);
  const picked = pickLatestSemverTag(tags);
  if (!picked) throw new Error('Không tìm thấy release tag semver (vX.Y.Z) trên GitHub.');
  return { targetRef: picked, label: picked };
}

// ponytail: git/npm modes reuse execFileSync + Node fetch directly (no updater lib or auto-stash)
export async function runUpdate(opts = {}, deps = {}) {
  const pkgRoot = deps.pkgRoot || PACKAGE_ROOT;
  const homeDir = deps.homeDir || os.homedir();
  const run = deps.run || defaultRun;
  const fetchFn = deps.fetchFn || fetch;
  const currentVersion = readJsonSafe(path.join(pkgRoot, 'package.json'), { version: 'unknown' }).version;

  if (opts.syncOnly) {
    const sync = syncInstalledTargets({ pkgRoot, homeDir, vaultPath: resolveVaultOptional(opts.vaultPath) });
    return { mode: 'sync-only', currentVersion, ...sync };
  }

  if (opts.latest && opts.tag) {
    throw new Error('Không dùng đồng thời --latest và --tag.');
  }

  if (isGitRepo(pkgRoot)) {
    const git = (args) => String(run('git', args, { cwd: pkgRoot }) || '').trim();
    const dirty = git(['status', '--porcelain']);
    if (dirty) {
      throw new Error(
        `Repo ${pkgRoot} đang có thay đổi local chưa commit. Hãy commit hoặc stash thủ công trước khi chạy update.`,
      );
    }
    const branch = git(['symbolic-ref', '--short', '-q', 'HEAD']);
    if (branch && branch !== 'main') {
      throw new Error(
        `Repo đang ở nhánh custom '${branch}' (chỉ cho phép 'main' hoặc detached tag). Hãy chuyển về 'main' trước.`,
      );
    }

    git(['fetch', '--tags', 'origin']);
    if (opts.latest) git(['fetch', 'origin', 'main']);

    let targetRef;
    let label;
    if (opts.tag) {
      git(['rev-parse', '--verify', `refs/tags/${opts.tag}`]);
      targetRef = opts.tag;
      label = opts.tag;
    } else if (opts.latest) {
      targetRef = 'origin/main';
      label = `main (${git(['rev-parse', '--short', 'origin/main'])})`;
    } else {
      const tags = git(['tag', '-l']).split(/\r?\n/).filter(Boolean);
      const picked = pickLatestSemverTag(tags);
      if (!picked) throw new Error('Không tìm thấy release tag semver (vX.Y.Z) trong repo.');
      targetRef = picked;
      label = picked;
    }

    const headSha = git(['rev-parse', 'HEAD']);
    const targetSha = git(['rev-parse', `${targetRef}^{commit}`]);
    const upToDate = headSha === targetSha;

    if (opts.check) {
      return { mode: 'git', check: true, currentVersion, targetRef: label, upToDate };
    }

    const prePkgHash = hashIfExists(path.join(pkgRoot, 'package.json'));
    const preLockHash = hashIfExists(path.join(pkgRoot, 'package-lock.json'));

    if (!upToDate) {
      if (opts.latest) {
        if (!branch) git(['checkout', 'main']);
        git(['pull', '--ff-only', 'origin', 'main']);
      } else {
        git(['checkout', '--detach', targetRef]);
      }
    }

    const depsChanged =
      prePkgHash !== hashIfExists(path.join(pkgRoot, 'package.json')) ||
      preLockHash !== hashIfExists(path.join(pkgRoot, 'package-lock.json'));
    if (depsChanged) {
      run('npm', ['install'], { cwd: pkgRoot, stdio: 'inherit' });
    }

    // Re-spawn updated CLI so sync runs new modules instead of cached ones in RAM
    const newVersion = readJsonSafe(path.join(pkgRoot, 'package.json'), { version: currentVersion }).version;
    run(process.execPath, [path.join(pkgRoot, 'bin', 'brain-hub.js'), 'update', '--sync-only'], {
      cwd: pkgRoot,
      stdio: 'inherit',
    });

    return {
      mode: 'git',
      check: false,
      currentVersion,
      newVersion,
      targetRef: label,
      upToDate,
      depsChanged,
      syncedViaRespawn: true,
    };
  }

  // Non-git global npm mode
  const { targetRef, label } = await resolveRemoteRefNpm({ latest: opts.latest, tag: opts.tag, fetchFn });
  const upToDate = !opts.latest && targetRef.replace(/^v/, '') === String(currentVersion).replace(/^v/, '');
  if (opts.check) {
    return { mode: 'npm', check: true, currentVersion, targetRef: label, upToDate };
  }

  run('npm', ['install', '-g', `git+${REPO_URL}#${targetRef}`], { stdio: 'inherit' });
  run('brain-hub', ['update', '--sync-only'], { stdio: 'inherit' });

  return {
    mode: 'npm',
    check: false,
    currentVersion,
    targetRef: label,
    upToDate,
    syncedViaRespawn: true,
  };
}
