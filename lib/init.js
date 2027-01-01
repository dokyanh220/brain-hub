import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import {
  PACKAGE_ROOT,
  ensureDir,
  copyIfMissing,
  writeFileIfMissing,
  copyDirOverwrite,
  writeJsonPretty,
  toPosixPath,
  writeOebConfig,
  writeVaultGitignore,
  configureOebMcp,
  upsertGlobalOebRule,
  mergeAntigravityHooks,
  mergeClaudeHooks,
} from './fsutil.js';
import { PENDING_SPECS, reindexPending } from './pending.js';

const VAULT_DIRS = [
  'raw/ideas',
  'raw/web',
  'raw/inbox',
  'raw/drafts',
  'raw/signals',
  'raw/_archived',
  'wiki/patterns',
  'wiki/decisions',
  'wiki/lessons',
  'wiki/bugs',
  'wiki/playbooks',
  'wiki/tech',
  'projects',
  'canvases',
  '.agent/references',
  '.agent/sessions',
  '.agent/pending',
  '.agent/hooks',
  '.agents',
  'templates',
];

async function promptVaultPath() {
  const rl = readline.createInterface({ input, output });
  try {
    const answer = await rl.question('Nhập đường dẫn tuyệt đối tới vault Obsidian đã tạo thủ công: ');
    return answer.trim().replace(/^["']|["']$/g, '');
  } finally {
    rl.close();
  }
}

export async function runInit(options = {}) {
  let vaultPath = options.vault ? options.vault.trim() : '';
  if (!vaultPath) {
    vaultPath = await promptVaultPath();
  }
  if (!vaultPath) {
    throw new Error('Chưa cung cấp đường dẫn vault.');
  }

  const absVault = path.resolve(vaultPath);
  if (!fs.existsSync(absVault) || !fs.statSync(absVault).isDirectory()) {
    throw new Error(
      `Thư mục vault không tồn tại: ${absVault}\n` +
        'Hãy mở Obsidian và TỰ TẠO vault thủ công trước (OEB không bao giờ tự tạo vault).',
    );
  }

  const obsidianDir = path.join(absVault, '.obsidian');
  if (!fs.existsSync(obsidianDir) || !fs.statSync(obsidianDir).isDirectory()) {
    throw new Error(
      `Không tìm thấy thư mục .obsidian/ bên trong: ${absVault}\n` +
        'Đây không phải là vault Obsidian hợp lệ. Hãy mở thư mục này bằng Obsidian (Create new vault) trước khi chạy brain-hub init.',
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const nowIso = new Date().toISOString();

  // 1. Tạo cây thư mục chuẩn
  for (const rel of VAULT_DIRS) {
    ensureDir(path.join(absVault, rel));
  }

  // 2. Copy skill → .agent/rules.md & .agent/references/
  fs.copyFileSync(
    path.join(PACKAGE_ROOT, 'skill', 'SKILL.md'),
    path.join(absVault, '.agent', 'rules.md'),
  );
  copyDirOverwrite(
    path.join(PACKAGE_ROOT, 'skill', 'references'),
    path.join(absVault, '.agent', 'references'),
  );

  // 3. Copy hook scripts (chỉ copy *.js, không copy package.json/json mẫu)
  const hooksSrc = path.join(PACKAGE_ROOT, 'hooks');
  for (const name of ['on_session_start.js', 'on_prompt.js', 'on_pre_edit.js', 'on_edit.js', 'on_stop.js']) {
    fs.copyFileSync(path.join(hooksSrc, name), path.join(absVault, '.agent', 'hooks', name));
  }

  // 4. Copy templates
  copyDirOverwrite(path.join(PACKAGE_ROOT, 'templates'), path.join(absVault, 'templates'));

  // 5. Tạo các file seed nếu chưa tồn tại (không ghi đè dữ liệu sẵn có của user)
  const replaceDate = (txt) => txt.replaceAll('{{YYYY-MM-DD}}', today);
  const tplDir = path.join(PACKAGE_ROOT, 'templates');
  const createdSeeds = [];

  const seeds = [
    ['INDEX.md', 'INDEX.md', replaceDate],
    ['MAP.md', 'MAP.md', replaceDate],
    ['manifest.md', 'raw/_manifest.md', (t) => t.replace(/^-\s+raw\/inbox\/.*$/m, '').trimEnd() + '\n'],
    ['conflicts.md', 'wiki/_conflicts.md', (t) => t.split('## C-{{001}}')[0].trimEnd() + '\n'],
    ['bug-index.md', 'wiki/_bug-index.md', null],
    ['bug-context-map.md', 'wiki/_bug-context-map.md', null],
    ['project.md', 'projects/_template.md', null],
    ['log.md', '.agent/log.md', replaceDate],
  ];

  for (const [srcName, destRel, transform] of seeds) {
    const didCreate = copyIfMissing(path.join(tplDir, srcName), path.join(absVault, destRel), transform);
    if (didCreate) createdSeeds.push(destRel);
  }

  // state.json
  const statePath = path.join(absVault, '.agent', 'state.json');
  if (!fs.existsSync(statePath)) {
    writeJsonPretty(statePath, {
      version: 1,
      vault_path: toPosixPath(absVault),
      current_project: null,
      current_bug: null,
      last_session: {
        date: today,
        task: 'khoi-tao-oeb',
        summary: 'Khởi tạo cấu trúc OEB v2 bằng brain-hub init.',
        next_steps: ['Thêm ghi chú vào raw/inbox/ hoặc tạo dự án đầu tiên trong projects/'],
      },
      sessions_count: 0,
      last_cleanup_session: 0,
      last_cleanup: null,
      maintenance_every: 5,
      read_set: [],
    });
    createdSeeds.push('.agent/state.json');
  }

  if (
    writeFileIfMissing(
      path.join(absVault, 'ACTIVITY.md'),
      '# OEB Activity Log\n\n> Tự động ghi bởi hook (chỉ đọc với agent). Theo dõi AI gọi OEB và thao tác ghi chú.\n',
    )
  ) {
    createdSeeds.push('ACTIVITY.md');
  }

  // File riêng của hook
  if (
    writeFileIfMissing(
      path.join(absVault, '.agent', 'hook-log.md'),
      '# Hook Log\n\n> Chỉ hook ghi file này (tách biệt với `.agent/log.md` của agent).\n\n',
    )
  ) {
    createdSeeds.push('.agent/hook-log.md');
  }

  const hookStatePath = path.join(absVault, '.agent', 'hook-state.json');
  if (!fs.existsSync(hookStatePath)) {
    writeJsonPretty(hookStatePath, {
      index_stale: false,
      stale_files: [],
      recent_edited_files: {},
      recovered_bug: null,
      project_warnings: [],
      recalled_conversations: [],
      injected_notes: {},
      last_event_ts: nowIso,
    });
    createdSeeds.push('.agent/hook-state.json');
  }

  const taskSeenPath = path.join(absVault, '.agent', 'task-seen.json');
  if (!fs.existsSync(taskSeenPath)) {
    writeJsonPretty(taskSeenPath, {});
    createdSeeds.push('.agent/task-seen.json');
  }

  // Hàng đợi pending/*.jsonl (rỗng nếu chưa có)
  for (const spec of PENDING_SPECS) {
    const pFile = path.join(absVault, '.agent', 'pending', spec.file);
    if (writeFileIfMissing(pFile, '')) {
      createdSeeds.push(`.agent/pending/${spec.file}`);
    }
  }
  reindexPending(absVault);

  // Canvas mẫu (chỉ khi chưa tồn tại)
  const sampleCanvas = path.join(
    PACKAGE_ROOT,
    'examples',
    'url-shortener',
    'canvases',
    'oeb-workflow.canvas',
  );
  if (fs.existsSync(sampleCanvas)) {
    copyIfMissing(sampleCanvas, path.join(absVault, 'canvases', 'oeb-workflow.canvas'));
  }

  // 6. Ghi hooks.json trong vault (.agents/hooks.json)
  const vaultHooksPath = mergeAntigravityHooks(
    path.join(absVault, '.agents', 'hooks.json'),
    '../.agent/hooks',
    absVault,
  );

  // 7. Ghi ~/.oeb/config.json
  const oebConfigPath = writeOebConfig(absVault);

  // 8. Tùy chọn --global: merge ~/.gemini/config/hooks.json + ghi rule always-on ~/.gemini/config/GEMINI.md
  let globalHooksPath = null;
  let globalRulePath = null;
  let mcpConfigPath = null;
  let vaultGitignorePath = null;
  if (options.multiMachine) {
    vaultGitignorePath = writeVaultGitignore(absVault);
  }
  if (options.global) {
    globalHooksPath = mergeAntigravityHooks(
      path.join(os.homedir(), '.gemini', 'config', 'hooks.json'),
      `${toPosixPath(absVault)}/.agent/hooks`,
      absVault,
    );
    globalRulePath = upsertGlobalOebRule(
      path.join(os.homedir(), '.gemini', 'config', 'GEMINI.md'),
      absVault,
    );
    if (options.multiMachine) {
      mcpConfigPath = configureOebMcp(
        path.join(os.homedir(), '.gemini', 'config', 'mcp_config.json'),
        absVault,
      );
    }
  }

  // 9. Tùy chọn --claude: merge vault/.claude/settings.json
  let claudeSettingsPath = null;
  if (options.claude) {
    claudeSettingsPath = mergeClaudeHooks(
      path.join(absVault, '.claude', 'settings.json'),
      '.agent/hooks',
      absVault,
    );
  }

  // 10. Tùy chọn --project-skill: cài skill cấp dự án (<repo>/.agents/skills/oeb)
  let projectSkillPath = null;
  if (options.projectSkill) {
    const repoAbs = path.resolve(options.projectSkill);
    projectSkillPath = path.join(repoAbs, '.agents', 'skills', 'oeb');
    copyDirOverwrite(path.join(PACKAGE_ROOT, 'skill'), projectSkillPath);
  }

  return {
    vaultPath: absVault,
    createdSeeds,
    vaultHooksPath,
    oebConfigPath,
    globalHooksPath,
    globalRulePath,
    mcpConfigPath,
    vaultGitignorePath,
    claudeSettingsPath,
    projectSkillPath,
  };
}
