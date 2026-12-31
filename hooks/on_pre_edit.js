'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

function readStdinJson() {
  try {
    if (process.stdin.isTTY) return {};
    const raw = fs.readFileSync(0, 'utf8').trim();
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function getArgValue(flag) {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 && idx + 1 < process.argv.length ? process.argv[idx + 1] : null;
}

function resolveVaultPath() {
  const fromArg = getArgValue('--vault');
  if (fromArg) return path.resolve(fromArg);
  if (process.env.VAULT_PATH) return path.resolve(process.env.VAULT_PATH);
  try {
    const cfgPath = path.join(os.homedir(), '.oeb', 'config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8').replace(/^\uFEFF/, ''));
      if (cfg && cfg.vaultPath) return path.resolve(cfg.vaultPath);
    }
  } catch {
    // ignore
  }
  return path.resolve(__dirname, '..', '..');
}

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return fallback;
  }
}

function hasOebMcpConfigured() {
  const mcpPath = path.join(os.homedir(), '.gemini', 'config', 'mcp_config.json');
  const mcp = readJsonSafe(mcpPath, null);
  return Boolean(mcp && mcp.mcpServers && mcp.mcpServers['oeb-mcp']);
}

function extractTargetPath(input) {
  const args = (input && input.toolCall && input.toolCall.args) || (input && input.tool_input) || {};
  for (const c of [args.Path, args.path, args.TargetFile, args.file_path, args.filePath]) {
    if (typeof c === 'string' && c.trim()) return c.trim();
  }
  return null;
}

function allow() {
  process.stdout.write(JSON.stringify({ decision: 'allow' }));
}

function main() {
  const input = readStdinJson();
  const convId = typeof input.conversationId === 'string' ? input.conversationId.trim() : '';
  const lastUser = typeof input.lastUserInput === 'string' ? input.lastUserInput : '';
  const vaultPath = resolveVaultPath();

  // Fail-open an toàn: thiếu metadata, user chủ động bypass, hoặc chưa cài oeb-mcp
  if (!convId || !fs.existsSync(path.join(vaultPath, '.agent'))) return allow();
  if (/\[no-oeb\]|bỏ qua oeb/i.test(lastUser)) return allow();
  if (!hasOebMcpConfigured()) return allow();

  // Không chặn khi đang chỉnh file bên trong chính vault
  const rawTarget = extractTargetPath(input);
  if (rawTarget) {
    const baseDir = typeof input.cwd === 'string' && input.cwd ? input.cwd : process.cwd();
    const absTarget = path.isAbsolute(rawTarget) ? path.resolve(rawTarget) : path.resolve(baseDir, rawTarget);
    const relToVault = path.relative(vaultPath, absTarget).replace(/\\/g, '/');
    if (relToVault && !relToVault.startsWith('..') && !path.isAbsolute(relToVault)) {
      return allow();
    }
  }

  const hookState = readJsonSafe(path.join(vaultPath, '.agent', 'hook-state.json'), {});
  const recalled = Array.isArray(hookState && hookState.recalled_conversations)
    ? hookState.recalled_conversations
    : [];

  if (recalled.includes(convId)) return allow();

  process.stdout.write(
    JSON.stringify({
      decision: 'deny',
      reason:
        '[OEB HARD GATE] Bạn CHƯA gọi oeb-mcp/recall trong phiên này. BẮT BUỘC gọi oeb-mcp tool recall(topic, error_signature, tags, context) trước khi ghi/sửa file code! (Gõ [no-oeb] để bỏ qua tạm thời.)',
    }),
  );
}

try {
  main();
} catch {
  try {
    allow();
  } catch {
    // never throw
  }
}
process.exit(0);
