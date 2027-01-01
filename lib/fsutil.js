import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const PACKAGE_ROOT = path.resolve(__dirname, '..');

export function toPosixPath(p) {
  return path.resolve(p).replace(/\\/g, '/');
}

export function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

export function sha256File(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export function copyIfMissing(src, dest, transform) {
  if (fs.existsSync(dest)) return false;
  ensureDir(path.dirname(dest));
  if (transform) {
    const content = fs.readFileSync(src, 'utf8');
    fs.writeFileSync(dest, transform(content), 'utf8');
  } else {
    fs.copyFileSync(src, dest);
  }
  return true;
}

export function writeFileIfMissing(dest, content) {
  if (fs.existsSync(dest)) return false;
  ensureDir(path.dirname(dest));
  fs.writeFileSync(dest, content, 'utf8');
  return true;
}

export function copyDirOverwrite(srcDir, destDir, { exclude = [] } = {}) {
  ensureDir(destDir);
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    if (exclude.includes(entry.name)) continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirOverwrite(srcPath, destPath, { exclude });
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

export function readJsonSafe(filePath, fallback = null) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

export function writeJsonPretty(filePath, data) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

export function getOebConfigPath() {
  return path.join(os.homedir(), '.oeb', 'config.json');
}

export function readOebConfig() {
  return readJsonSafe(getOebConfigPath(), {});
}

export function writeOebConfig(vaultPath) {
  const cfgPath = getOebConfigPath();
  const current = readOebConfig() || {};
  writeJsonPretty(cfgPath, {
    ...current,
    vaultPath: toPosixPath(vaultPath),
    updatedAt: new Date().toISOString(),
  });
  return cfgPath;
}

export function buildAntigravityHookEntry(scriptPrefix, vaultPath) {
  const vaultArg = `--vault "${toPosixPath(vaultPath)}"`;
  const pkgArg = `--pkg "${toPosixPath(PACKAGE_ROOT)}"`;
  return {
    SessionStart: [
      {
        type: 'command',
        command: `node "${scriptPrefix}/on_session_start.js" ${vaultArg}`,
        timeout: 5,
      },
    ],
    PreInvocation: [
      {
        type: 'command',
        command: `node "${scriptPrefix}/on_prompt.js" ${vaultArg} ${pkgArg}`,
        timeout: 5,
      },
    ],
    PreToolUse: [
      {
        matcher: 'write_file|edit_file|Write|Edit',
        hooks: [
          {
            type: 'command',
            command: `node "${scriptPrefix}/on_pre_edit.js" ${vaultArg}`,
            timeout: 5,
          },
        ],
      },
    ],
    PostToolUse: [
      {
        matcher: 'write_file|edit_file|Write|Edit|call_mcp_tool',
        hooks: [
          {
            type: 'command',
            command: `node "${scriptPrefix}/on_edit.js" ${vaultArg}`,
            timeout: 5,
          },
        ],
      },
    ],
    Stop: [
      {
        type: 'command',
        command: `node "${scriptPrefix}/on_stop.js" ${vaultArg}`,
        timeout: 5,
      },
    ],
  };
}

export function writeVaultGitignore(vaultPath) {
  const giPath = path.join(vaultPath, '.gitignore');
  const block = [
    '# OEB-IGNORE:BEGIN (local runtime — không sync Git giữa 2 máy)',
    'INDEX.md',
    'ACTIVITY.md',
    '.agent/cache.sqlite',
    '.agent/state.json',
    '.agent/hook-state.json',
    '.agent/hook-log.md',
    '.agent/sessions/',
    '.agent/task-seen.json',
    '.agent/pending/_index.md',
    '.obsidian/workspace*.json',
    '.obsidian/cache',
    '# OEB-IGNORE:END',
  ].join('\n');

  let content = fs.existsSync(giPath) ? fs.readFileSync(giPath, 'utf8') : '';
  const re = /# OEB-IGNORE:BEGIN[\s\S]*?# OEB-IGNORE:END/;
  if (re.test(content)) content = content.replace(re, block);
  else content = content.trimEnd() ? `${content.trimEnd()}\n\n${block}\n` : `${block}\n`;
  fs.writeFileSync(giPath, content, 'utf8');
  return giPath;
}

export function configureOebMcp(mcpConfigPath, vaultPath) {
  const mcp = readJsonSafe(mcpConfigPath, { mcpServers: {} }) || { mcpServers: {} };
  mcp.mcpServers = mcp.mcpServers || {};
  // Thay thế MCP filesystem cũ (~14 tool) bằng oeb-mcp (5 tool)
  delete mcp.mcpServers['obsidian-vault'];
  delete mcp.mcpServers['obsidian-filesystem'];
  mcp.mcpServers['oeb-mcp'] = {
    command: 'node',
    args: [toPosixPath(path.join(PACKAGE_ROOT, 'bin', 'brain-hub.js')), 'mcp', '--vault', toPosixPath(vaultPath)],
  };
  writeJsonPretty(mcpConfigPath, mcp);
  return mcpConfigPath;
}

export function upsertGlobalOebRule(geminiMdPath, vaultPath) {
  const normalized = toPosixPath(vaultPath);
  const block = [
    '<!-- OEB:BEGIN -->',
    '## OEB — Obsidian Experience Brain (Always-On)',
    '',
    `- **VAULT_PATH:** \`${normalized}\``,
    '- **CƯỠNG CHẾ BẮT BUỘC (`[OEB HARD GATE]` — KHÔNG cần user gõ `/oeb`):** trước khi inspect workspace, lên phương án thiết kế, sửa bug hay viết/sửa bất kỳ file code nào cho task kỹ thuật → **GỌI NGAY `oeb-mcp` tool `recall`** (truyền `topic`, `error_signature`, `tags`, `context`, và `cwd` của repo hiện tại để tự phát hiện Project Brain `.brain/` theo thứ tự ưu tiên `project > team > global`). Hook `PreToolUse` sẽ **chặn `write_file`/`edit_file`** cho tới khi bạn gọi `oeb-mcp/recall` trong phiên hiện tại (user gõ `[no-oeb]` để bỏ qua tạm). Chỉ dùng `inspect_detail` khi cần đọc sâu; khi gọi `capture_draft` trong repo có `.brain/`, bắt buộc chọn rõ `target: "project" | "global"`.',
    '- **Tuân thủ Confidence Gate:** `HIGH` → áp dụng kèm `[[link]]`; `AMBIGUOUS` → kiểm tra Tầng 3 (`works_when`/`fails_when`) & hỏi user; `MISS` → nói rõ *"Không có trong vault"*, không suy diễn từ note không liên quan.',
    '- **Luôn hiển thị 1–2 dòng `[OEB]`:** đầu phiên báo kết quả `recall`; cuối phiên nếu có bài học/bug khó/playbook mới → đề xuất `capture_draft` (hoặc gọi `reinforce` sau khi áp dụng kinh nghiệm cũ) để user duyệt.',
    '- **Quy tắc chi tiết:** đọc `~/.gemini/config/skills/oeb/SKILL.md` khi gặp bug khó, loop hoặc tạo project mới.',
    '- *(Bỏ qua cho câu hỏi thuần kiến thức/dịch thuật không gắn dự án để tránh làm phiền.)*',
    '<!-- OEB:END -->',
  ].join('\n');

  let content = fs.existsSync(geminiMdPath) ? fs.readFileSync(geminiMdPath, 'utf8') : '';
  const regex = /<!-- OEB:BEGIN -->[\s\S]*?<!-- OEB:END -->/;
  if (regex.test(content)) {
    content = content.replace(regex, block);
  } else {
    content = content.trimEnd() ? `${content.trimEnd()}\n\n${block}\n` : `${block}\n`;
  }
  ensureDir(path.dirname(geminiMdPath));
  fs.writeFileSync(geminiMdPath, content, 'utf8');
  return geminiMdPath;
}

export function mergeAntigravityHooks(hooksJsonPath, scriptPrefix, vaultPath) {
  const existing = readJsonSafe(hooksJsonPath, {});
  const next = {
    ...(existing && typeof existing === 'object' && !Array.isArray(existing) ? existing : {}),
    oeb: buildAntigravityHookEntry(scriptPrefix, vaultPath),
  };
  writeJsonPretty(hooksJsonPath, next);
  return hooksJsonPath;
}

export function mergeClaudeHooks(settingsJsonPath, scriptPrefix, vaultPath) {
  const existing = readJsonSafe(settingsJsonPath, {});
  const base = existing && typeof existing === 'object' && !Array.isArray(existing) ? existing : {};
  const existingHooks =
    base.hooks && typeof base.hooks === 'object' && !Array.isArray(base.hooks) ? base.hooks : {};
  const vaultArg = `--vault "${toPosixPath(vaultPath)}"`;

  const isOebHook = (group) => {
    if (!group || !Array.isArray(group.hooks)) return false;
    return group.hooks.some(
      (h) => typeof h.command === 'string' && /on_(session_start|edit|stop)\.js/.test(h.command),
    );
  };

  const replaceOeb = (arr, nextGroup) => {
    const filtered = Array.isArray(arr) ? arr.filter((g) => !isOebHook(g)) : [];
    return [...filtered, nextGroup];
  };

  const nextHooks = {
    ...existingHooks,
    SessionStart: replaceOeb(existingHooks.SessionStart, {
      hooks: [
        {
          type: 'command',
          command: `node "${scriptPrefix}/on_session_start.js" ${vaultArg}`,
          timeout: 5,
        },
      ],
    }),
    PostToolUse: replaceOeb(existingHooks.PostToolUse, {
      matcher: 'Write|Edit|MultiEdit',
      hooks: [
        {
          type: 'command',
          command: `node "${scriptPrefix}/on_edit.js" ${vaultArg}`,
          timeout: 5,
        },
      ],
    }),
    Stop: replaceOeb(existingHooks.Stop, {
      hooks: [
        {
          type: 'command',
          command: `node "${scriptPrefix}/on_stop.js" ${vaultArg}`,
          timeout: 5,
        },
      ],
    }),
  };

  writeJsonPretty(settingsJsonPath, { ...base, hooks: nextHooks });
  return settingsJsonPath;
}
