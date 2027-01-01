import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {
  pickLatestSemverTag,
  detectSyncTargets,
  syncInstalledTargets,
  runUpdate,
} from '../lib/update.js';

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('pickLatestSemverTag sorts numerically and skips non-release tags', () => {
  const tags = ['v2.3.0', 'v2.10.0', 'v2.9.5', 'v3.0.0-beta.1', 'nightly', 'v2.5.0'];
  assert.equal(pickLatestSemverTag(tags), 'v2.10.0');
  assert.equal(pickLatestSemverTag(['draft', 'v1.0.0-rc.1']), null);
});

test('detectSyncTargets detects enabled global and vault configs', () => {
  const home = makeTempDir('oeb-upd-home-');
  const vault = makeTempDir('oeb-upd-vault-');
  try {
    fs.mkdirSync(path.join(home, '.gemini', 'config'), { recursive: true });
    fs.writeFileSync(path.join(home, '.gemini', 'config', 'GEMINI.md'), '<!-- OEB:BEGIN -->\nrule\n<!-- OEB:END -->');
    fs.writeFileSync(path.join(home, '.gemini', 'config', 'hooks.json'), '{"oeb":{"cmd":"on_pre_edit.js"}}');
    fs.writeFileSync(
      path.join(home, '.gemini', 'config', 'mcp_config.json'),
      JSON.stringify({ mcpServers: { 'oeb-mcp': { command: 'node', args: [] } } }),
    );
    fs.mkdirSync(path.join(vault, '.obsidian'), { recursive: true });
    fs.mkdirSync(path.join(vault, '.claude'), { recursive: true });
    fs.writeFileSync(path.join(vault, '.claude', 'settings.json'), '{"hooks":{"Stop":[{"command":"on_stop.js"}]}}');

    const res = detectSyncTargets({ homeDir: home, vaultPath: vault });
    assert.deepEqual(res, {
      hasVault: true,
      claudeSettings: true,
      globalGeminiMd: true,
      globalHooksJson: true,
      globalMcpConfig: true,
    });
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
    fs.rmSync(vault, { recursive: true, force: true });
  }
});

test('syncInstalledTargets syncs global skill, removes legacy skill, and skips missing vault', () => {
  const home = makeTempDir('oeb-upd-sync-');
  try {
    const legacy = path.join(home, '.gemini', 'config', 'skills', 'obsidian-second-brain');
    fs.mkdirSync(legacy, { recursive: true });
    fs.writeFileSync(path.join(legacy, 'old.txt'), 'old');

    const res = syncInstalledTargets({ homeDir: home, vaultPath: null });
    assert.ok(fs.existsSync(path.join(home, '.gemini', 'config', 'skills', 'oeb', 'SKILL.md')));
    assert.equal(fs.existsSync(legacy), false);
    assert.equal(res.skipped.length, 1);
    assert.equal(res.reloadHint, false);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('runUpdate guards dirty tree, custom branch, and supports --check', async () => {
  const pkgRoot = makeTempDir('oeb-upd-git-');
  try {
    fs.mkdirSync(path.join(pkgRoot, '.git'));
    fs.writeFileSync(path.join(pkgRoot, 'package.json'), JSON.stringify({ version: '2.5.0' }));

    await assert.rejects(
      runUpdate({ latest: true, tag: 'v2.5.0' }, { pkgRoot, run: () => '' }),
      /Không dùng đồng thời/,
    );

    await assert.rejects(
      runUpdate({}, { pkgRoot, run: (_c, args) => (args[0] === 'status' ? ' M bin/brain-hub.js' : '') }),
      /chưa commit/,
    );

    await assert.rejects(
      runUpdate({}, {
        pkgRoot,
        run: (_c, args) => (args[0] === 'symbolic-ref' ? 'feat/foo' : ''),
      }),
      /nhánh custom 'feat\/foo'/,
    );

    const checkRes = await runUpdate(
      { check: true },
      {
        pkgRoot,
        run: (_c, args) => {
          if (args[0] === 'status') return '';
          if (args[0] === 'symbolic-ref') return 'main';
          if (args[0] === 'tag') return 'v2.4.0\nv2.6.0\n';
          if (args[0] === 'rev-parse' && args[1] === 'HEAD') return 'aaa';
          if (args[0] === 'rev-parse') return 'bbb';
          return '';
        },
      },
    );
    assert.equal(checkRes.mode, 'git');
    assert.equal(checkRes.check, true);
    assert.equal(checkRes.targetRef, 'v2.6.0');
    assert.equal(checkRes.upToDate, false);
  } finally {
    fs.rmSync(pkgRoot, { recursive: true, force: true });
  }
});

test('runUpdate npm mode --check resolves latest tag from GitHub API', async () => {
  const pkgRoot = makeTempDir('oeb-upd-npm-');
  try {
    fs.writeFileSync(path.join(pkgRoot, 'package.json'), JSON.stringify({ version: '2.5.0' }));
    const fetchFn = async () => ({
      ok: true,
      json: async () => [{ name: 'v2.5.0' }, { name: 'v2.6.0' }],
    });
    const res = await runUpdate({ check: true }, { pkgRoot, fetchFn });
    assert.equal(res.mode, 'npm');
    assert.equal(res.targetRef, 'v2.6.0');
    assert.equal(res.upToDate, false);
  } finally {
    fs.rmSync(pkgRoot, { recursive: true, force: true });
  }
});
