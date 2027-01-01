#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { Command } from 'commander';
import { PACKAGE_ROOT, copyDirOverwrite, readJsonSafe, readOebConfig } from '../lib/fsutil.js';
import { runInit } from '../lib/init.js';
import { validateVault } from '../lib/validate.js';
import { reindexPending } from '../lib/pending.js';
import { runUpdate } from '../lib/update.js';
import { startMcpStdioServer } from '../mcp/oeb-mcp.js';

const pkg = readJsonSafe(path.join(PACKAGE_ROOT, 'package.json'), { version: '1.0.0' });

function resolveVaultOrFail(explicitPath) {
  if (explicitPath) return path.resolve(explicitPath);
  if (process.env.VAULT_PATH) return path.resolve(process.env.VAULT_PATH);
  const cfg = readOebConfig();
  if (cfg && cfg.vaultPath) return path.resolve(cfg.vaultPath);
  throw new Error('Không xác định được đường dẫn vault. Hãy truyền tham số [vaultPath], đặt VAULT_PATH, hoặc chạy brain-hub init.');
}

const program = new Command();
program
  .name('brain-hub')
  .description('OEB (Obsidian Experience Brain) — CLI khởi tạo, kiểm tra và quản lý Second Brain trên Obsidian')
  .version(pkg.version);

program
  .command('init')
  .description('Khởi tạo cấu trúc OEB trong một vault Obsidian ĐÃ TẠO THỦ CÔNG')
  .option('-v, --vault <path>', 'Đường dẫn tới vault Obsidian đã có thư mục .obsidian/')
  .option('-g, --global', 'Merge hook OEB vào ~/.gemini/config/hooks.json (dùng chung mọi repo Antigravity)')
  .option('-m, --multi-machine', 'Bật chế độ 2 máy (ghi vault .gitignore Sync vs Local + thay MCP bằng oeb-mcp 5 tool khi đi cùng --global)')
  .option('-c, --claude', 'Merge hook OEB vào <vault>/.claude/settings.json cho Claude Code')
  .option('--project-skill <repoPath>', 'Cài thêm skill OEB cấp dự án vào <repoPath>/.agents/skills/oeb/')
  .action(async (opts) => {
    try {
      const res = await runInit(opts);
      console.log(`✅ Đã khởi tạo OEB thành công tại: ${res.vaultPath}`);
      console.log(`   - File seed mới tạo: ${res.createdSeeds.length}`);
      console.log(`   - Hook Antigravity (vault): ${res.vaultHooksPath}`);
      console.log(`   - Cấu hình mặc định OEB: ${res.oebConfigPath}`);
      if (res.vaultGitignorePath) console.log(`   - Vault .gitignore (2 máy): ${res.vaultGitignorePath}`);
      if (res.globalHooksPath) console.log(`   - Hook Antigravity (global): ${res.globalHooksPath}`);
      if (res.globalRulePath) console.log(`   - Rule always-on (global): ${res.globalRulePath}`);
      if (res.mcpConfigPath) console.log(`   - MCP oeb-mcp (5 tool): ${res.mcpConfigPath}`);
      if (res.claudeSettingsPath) console.log(`   - Hook Claude Code: ${res.claudeSettingsPath}`);
      if (res.projectSkillPath) console.log(`   - Skill cấp dự án: ${res.projectSkillPath}`);
      console.log('   Bước tiếp theo: cấu hình MCP filesystem trỏ vào vault và chạy `brain-hub validate`.');
    } catch (err) {
      console.error(`❌ Lỗi: ${err.message}`);
      process.exit(1);
    }
  });

program
  .command('validate [vaultPath]')
  .description('Kiểm tra cấu trúc vault, INDEX.md, pending/, hooks.json, canvas và link [[...]]')
  .option('--allow-no-obsidian', 'Cho phép thiếu .obsidian/ (dùng khi kiểm tra examples/)')
  .action((vaultPath, opts) => {
    try {
      const target = resolveVaultOrFail(vaultPath);
      const res = validateVault(target, opts);
      console.log(`🔍 Kiểm tra vault: ${res.vaultPath}`);
      console.log(
        `   INDEX: ${res.stats.indexLines ?? 0}/300 dòng | pending: ${res.stats.pending ?? 0} | approved: ${res.stats.approved ?? 0} | rejected: ${res.stats.rejected ?? 0} | link chết: ${res.stats.deadLinks ?? 0}`,
      );
      if (res.warnings.length > 0) {
        console.log(`\n⚠️  Cảnh báo (${res.warnings.length}):`);
        for (const w of res.warnings) console.log(`   - ${w}`);
      }
      if (res.errors.length > 0) {
        console.error(`\n❌ Lỗi (${res.errors.length}):`);
        for (const e of res.errors) console.error(`   - ${e}`);
        process.exit(1);
      }
      console.log('\n✅ Vault hợp lệ, không phát hiện lỗi.');
    } catch (err) {
      console.error(`❌ Lỗi: ${err.message}`);
      process.exit(1);
    }
  });

const pendingCmd = program.command('pending').description('Quản lý hàng đợi đề xuất .agent/pending/');
pendingCmd
  .command('reindex [vaultPath]')
  .description('Tái tạo tất định .agent/pending/_index.md từ các file *.jsonl')
  .action((vaultPath) => {
    try {
      const target = resolveVaultOrFail(vaultPath);
      const res = reindexPending(target);
      console.log(`✅ Đã tái tạo: ${res.indexPath}`);
      console.log(`   Tổng: ${res.pendingCount} pending | ${res.approvedCount} approved | ${res.rejectedCount} rejected`);
      if (res.errors.length > 0) {
        console.warn(`⚠️  Có ${res.errors.length} dòng JSON lỗi đã bỏ qua.`);
      }
    } catch (err) {
      console.error(`❌ Lỗi: ${err.message}`);
      process.exit(1);
    }
  });

program
  .command('install-skill')
  .description('Cài đặt skill global `oeb` cho Antigravity (~/.gemini/config/skills/oeb/) và gỡ bản cũ nếu có')
  .option('--dir <path>', 'Thư mục skill đích tùy chỉnh')
  .action((opts) => {
    try {
      const skillsRoot = path.join(os.homedir(), '.gemini', 'config', 'skills');
      const destDir = opts.dir ? path.resolve(opts.dir) : path.join(skillsRoot, 'oeb');
      const oldDir = path.join(skillsRoot, 'obsidian-second-brain');

      copyDirOverwrite(path.join(PACKAGE_ROOT, 'skill'), destDir);
      console.log(`✅ Đã cài skill global OEB tại: ${destDir}`);

      if (!opts.dir && fs.existsSync(oldDir)) {
        fs.rmSync(oldDir, { recursive: true, force: true });
        console.log(`🗑️  Đã gỡ bản skill cũ: ${oldDir}`);
      }
    } catch (err) {
      console.error(`❌ Lỗi: ${err.message}`);
      process.exit(1);
    }
  });

program
  .command('mcp')
  .description('Khởi chạy Local Slim MCP Server (5 tool, stdio JSON-RPC 2.0) cho vault OEB')
  .option('-v, --vault <path>', 'Đường dẫn tới vault Obsidian')
  .action((opts) => {
    try {
      const target = resolveVaultOrFail(opts.vault);
      startMcpStdioServer(target);
    } catch (err) {
      console.error(`❌ Lỗi: ${err.message}`);
      process.exit(1);
    }
  });

program
  .command('drafts [vaultPath]')
  .description('Liệt kê các file draft đang chờ duyệt trong raw/drafts/')
  .action((vaultPath) => {
    try {
      const target = resolveVaultOrFail(vaultPath);
      const dir = path.join(target, 'raw', 'drafts');
      if (!fs.existsSync(dir)) {
        console.log('Không có thư mục raw/drafts/.');
        return;
      }
      const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort();
      if (files.length === 0) {
        console.log('✅ Không có draft nào đang chờ duyệt.');
        return;
      }
      console.log(`📝 Có ${files.length} draft trong raw/drafts/:`);
      for (const f of files) console.log(`   - raw/drafts/${f}`);
    } catch (err) {
      console.error(`❌ Lỗi: ${err.message}`);
      process.exit(1);
    }
  });

program
  .command('init-project [repoPath]')
  .description('Khởi tạo Project Brain siêu gọn (<repo>/.brain/) không cần .obsidian/')
  .action((repoPath) => {
    try {
      const targetRepo = path.resolve(repoPath || process.cwd());
      const brainDir = path.join(targetRepo, '.brain');
      const dirs = [
        'wiki/bugs',
        'wiki/decisions',
        'wiki/patterns',
        'raw/drafts',
        'raw/signals',
      ];
      for (const d of dirs) {
        fs.mkdirSync(path.join(brainDir, d), { recursive: true });
      }
      const giPath = path.join(brainDir, '.gitignore');
      if (!fs.existsSync(giPath)) {
        fs.writeFileSync(giPath, '.agent/cache.sqlite\nINDEX.md\n', 'utf8');
      }
      console.log(`✅ Đã khởi tạo Project Brain tại: ${brainDir}`);
      console.log('   oeb-mcp sẽ tự phát hiện khi agent truyền `cwd` thuộc repo này (ưu tiên project > global).');
    } catch (err) {
      console.error(`❌ Lỗi: ${err.message}`);
      process.exit(1);
    }
  });

program
  .command('update')
  .description('Cập nhật brain-hub từ GitHub và đồng bộ skill, rules, hooks, templates đã cài')
  .option('--latest', 'Kéo HEAD mới nhất của nhánh main (mặc định: release tag mới nhất)')
  .option('--tag <tag>', 'Cập nhật tới đúng release tag chỉ định (vd: v2.5.0)')
  .option('--check', 'Chỉ kiểm tra có bản mới hay không, không sửa file')
  .option('--sync-only', '(Nội bộ) Chỉ đồng bộ skill/rules/hooks/config từ bản hiện tại')
  .action(async (opts) => {
    try {
      const res = await runUpdate(opts);
      if (res.mode === 'sync-only') {
        for (const s of res.synced) console.log(`   ✅ ${s}`);
        for (const s of res.skipped) console.log(`   ⏭️  ${s}`);
        if (res.reloadHint) {
          console.log('   ℹ️  Hook hoặc MCP đã được đồng bộ — hãy reload Antigravity/IDE để áp dụng.');
        }
        return;
      }
      if (res.check) {
        const status = res.upToDate ? 'đang ở bản mới nhất' : 'có bản cập nhật mới';
        console.log(`🔍 [${res.mode}] Hiện tại: v${res.currentVersion} | Đích: ${res.targetRef} (${status})`);
        return;
      }
      const after = res.newVersion ? `v${res.newVersion}` : res.targetRef;
      const note = res.upToDate ? ' (đã ở bản mới nhất, đã sync lại)' : '';
      console.log(`✅ Đã cập nhật brain-hub [${res.mode}]: v${res.currentVersion} → ${after} [${res.targetRef}]${note}`);
      if (res.depsChanged) console.log('   📦 Đã chạy npm install do package.json/lockfile thay đổi.');
    } catch (err) {
      console.error(`❌ Lỗi: ${err.message}`);
      process.exit(1);
    }
  });

program.parse();
