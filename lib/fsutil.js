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
  return {
    SessionStart: [
      {
        type: 'command',
        command: `node "${scriptPrefix}/on_session_start.js" ${vaultArg}`,
        timeout: 5,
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

export function upsertGlobalOebRule(geminiMdPath, vaultPath) {
  const normalized = toPosixPath(vaultPath);
  const block = [
    '<!-- OEB:BEGIN -->',
    '## OEB — Obsidian Experience Brain (Always-On)',
    '',
    `- **VAULT_PATH:** \`${normalized}\``,
    '- **Luôn tự động kích hoạt skill `oeb`** (`~/.gemini/config/skills/oeb/SKILL.md` / `<VAULT_PATH>/.agent/rules.md`) ở mọi phiên làm việc kỹ thuật, thiết kế, debug, khởi tạo hoặc viết code dự án — **không cần user nhắc tên OEB**.',
    '- **Luôn đề cập ngắn gọn trạng thái `[OEB]`** trong lúc làm việc (1–2 dòng):',
    '  - Đầu phiên / trước khi code: đã tra `INDEX.md` & `wiki/_bug-index.md` thấy gì (hoặc `"Không có trong vault."`), có mục `pending/` chờ duyệt không, project hiện tại là gì.',
    '  - Trong lúc debug: báo rõ khi khớp Tầng 1–3 hoặc khi cập nhật `attempts_this_phase` / Phase Reset.',
    '  - Cuối phiên: nêu rõ các ứng viên mới theo format `📝 Phiên này có N đề xuất ghi vào brain:` để user duyệt.',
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
