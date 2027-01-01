'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

function readStdinJson() {
  try {
    if (process.stdin.isTTY) return {};
    const raw = fs.readFileSync(0, 'utf8').trim();
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function getArgValue(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  return null;
}

function resolveVaultPath() {
  const fromArg = getArgValue('--vault');
  if (fromArg) return path.resolve(fromArg);
  if (process.env.VAULT_PATH) return path.resolve(process.env.VAULT_PATH);
  try {
    const cfgPath = path.join(os.homedir(), '.oeb', 'config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (cfg && cfg.vaultPath) return path.resolve(cfg.vaultPath);
    }
  } catch {
    // ignore
  }
  return path.resolve(__dirname, '..', '..');
}

function appendActivity(vaultPath, line) {
  // ponytail: append-only at vault root so Obsidian displays it (hidden .agent/ is invisible in sidebar)
  const actPath = path.join(vaultPath, 'ACTIVITY.md');
  const now = new Date();
  const dateHdr = `## ${now.toISOString().slice(0, 10)}`;
  const timeStr = now.toTimeString().slice(0, 8);
  let text = fs.existsSync(actPath)
    ? fs.readFileSync(actPath, 'utf8')
    : '# OEB Activity Log\n\n> Tự động ghi bởi hook (chỉ đọc với agent). Theo dõi AI gọi OEB và thao tác ghi chú.\n';
  if (!text.includes(dateHdr)) {
    text = `${text.trimEnd()}\n\n${dateHdr}\n`;
  }
  fs.writeFileSync(actPath, `${text.trimEnd()}\n- \`${timeStr}\` ${line}\n`, 'utf8');
}

function extractEvent(input) {
  const toolName = (input && input.toolCall && input.toolCall.name) || (input && input.tool_name) || 'edit';
  const rawArgs = (input && input.toolCall && input.toolCall.args) || (input && input.tool_input) || {};

  // MCP oeb-mcp (v2.3) & obsidian-vault (v2.2) tool calls
  if (toolName === 'call_mcp_tool') {
    if (rawArgs.ServerName === 'oeb-mcp') {
      const mcpTool = String(rawArgs.ToolName || '');
      const mArgs = rawArgs.Arguments || {};
      return {
        isOebMcp: true,
        mcpTool,
        label: mArgs.topic || mArgs.note_id || mArgs.title || mArgs.error_signature || '',
      };
    }
    if (rawArgs.ServerName && rawArgs.ServerName !== 'obsidian-vault') return null;
    const mcpTool = String(rawArgs.ToolName || '');
    const mArgs = rawArgs.Arguments || {};
    const p = mArgs.path || mArgs.source || mArgs.destination || (Array.isArray(mArgs.paths) ? mArgs.paths[0] : null);
    if (!p || typeof p !== 'string') return null;
    let action = 'EDIT';
    if (/^read_/i.test(mcpTool)) action = 'READ';
    else if (/^(write_|append_|create_)/i.test(mcpTool)) action = 'WRITE';
    else if (/^(move_|copy_)/i.test(mcpTool)) action = 'MOVE';
    else if (/^delete_/i.test(mcpTool)) action = 'DELETE';
    const extra = mArgs.destination && mArgs.source ? ` → \`${mArgs.destination}\`` : '';
    return { targetPath: p.trim(), action, toolLabel: `mcp:${mcpTool}`, isWrite: action !== 'READ', extra };
  }

  const candidates = [rawArgs.Path, rawArgs.path, rawArgs.TargetFile, rawArgs.file_path, rawArgs.filePath];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) {
      const action = /write/i.test(toolName) ? 'WRITE' : 'EDIT';
      return { targetPath: c.trim(), action, toolLabel: toolName, isWrite: true, extra: '' };
    }
  }
  return null;
}

function appendHookLog(vaultPath, line) {
  const logPath = path.join(vaultPath, '.agent', 'hook-log.md');
  const dir = path.dirname(logPath);
  if (!fs.existsSync(dir)) return;
  if (!fs.existsSync(logPath)) {
    fs.writeFileSync(
      logPath,
      '# Hook Log\n\n> Chỉ hook ghi file này (tách biệt với `.agent/log.md` của agent).\n\n',
      'utf8',
    );
  }
  fs.appendFileSync(logPath, `${line}\n`, 'utf8');
}

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function main() {
  const input = readStdinJson();
  const vaultPath = resolveVaultPath();
  const ev = extractEvent(input);

  if (!ev || !fs.existsSync(path.join(vaultPath, '.agent'))) {
    process.stdout.write(JSON.stringify({}));
    return;
  }

  // Xử lý oeb-mcp: ghi ACTIVITY.md và mở khóa Hard Gate khi tool là `recall`
  if (ev.isOebMcp) {
    const actionMap = {
      recall: 'RECALL',
      inspect_detail: 'INSPECT',
      capture_draft: 'CAPTURE',
      reinforce: 'REINFORCE',
      sync_status: 'SYNC',
    };
    const act = actionMap[ev.mcpTool] || ev.mcpTool.toUpperCase();
    const detail = ev.label ? ` \`${String(ev.label).slice(0, 80)}\`` : '';
    appendActivity(vaultPath, `**${act}** (oeb-mcp:${ev.mcpTool})${detail}`);

    if (ev.mcpTool === 'recall' && typeof input.conversationId === 'string' && input.conversationId.trim()) {
      const convId = input.conversationId.trim();
      const hookStatePath = path.join(vaultPath, '.agent', 'hook-state.json');
      const hs = readJsonSafe(hookStatePath, {
        index_stale: false,
        stale_files: [],
        recent_edited_files: {},
        recovered_bug: null,
        project_warnings: [],
        recalled_conversations: [],
      });
      const list = Array.isArray(hs.recalled_conversations) ? hs.recalled_conversations.filter((c) => c !== convId) : [];
      list.push(convId);
      hs.recalled_conversations = list.slice(-50);
      hs.last_event_ts = new Date().toISOString();
      fs.writeFileSync(hookStatePath, JSON.stringify(hs, null, 2) + '\n', 'utf8');
    }
    process.stdout.write(JSON.stringify({}));
    return;
  }

  const baseDir = ev.toolLabel.startsWith('mcp:')
    ? vaultPath
    : typeof input.cwd === 'string' && input.cwd
      ? input.cwd
      : process.cwd();
  const absEdited = path.isAbsolute(ev.targetPath)
    ? path.resolve(ev.targetPath)
    : path.resolve(baseDir, ev.targetPath);

  const rel = path.relative(vaultPath, absEdited).replace(/\\/g, '/');
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    process.stdout.write(JSON.stringify({}));
    return;
  }

  // Bỏ qua file do chính hook sở hữu để tránh vòng lặp log
  if (
    rel === 'ACTIVITY.md' ||
    rel === '.agent/hook-log.md' ||
    rel === '.agent/hook-state.json' ||
    rel === '.agent/pending/_index.md' ||
    rel.startsWith('.agent/sessions/')
  ) {
    process.stdout.write(JSON.stringify({}));
    return;
  }

  const ts = new Date().toISOString();
  appendActivity(vaultPath, `**${ev.action}** (${ev.toolLabel}) \`${rel}\`${ev.extra}`);

  if (!ev.isWrite) {
    process.stdout.write(JSON.stringify({}));
    return;
  }

  appendHookLog(vaultPath, `- ${ts} ${ev.action} (${ev.toolLabel}) ${rel}`);

  const hookStatePath = path.join(vaultPath, '.agent', 'hook-state.json');
  const hookState = readJsonSafe(hookStatePath, {
    index_stale: false,
    stale_files: [],
    recent_edited_files: {},
    recovered_bug: null,
    last_event_ts: ts,
  });

  // Đếm số lần sửa mỗi file để hỗ trợ phát hiện Loop (ngưỡng cùng file >= 3 lần)
  const recent =
    hookState.recent_edited_files && typeof hookState.recent_edited_files === 'object'
      ? { ...hookState.recent_edited_files }
      : {};
  recent[rel] = Number(recent[rel] || 0) + 1;

  // Kiểm tra file .md trong wiki/ hoặc projects/ đã có trong INDEX.md chưa
  const staleSet = new Set(Array.isArray(hookState.stale_files) ? hookState.stale_files : []);
  const isTrackedArea =
    rel.endsWith('.md') &&
    (rel.startsWith('wiki/') || rel.startsWith('projects/')) &&
    rel !== 'wiki/_conflicts.md' &&
    rel !== 'wiki/_bug-index.md' &&
    rel !== 'wiki/_bug-context-map.md' &&
    rel !== 'wiki/_index.md' &&
    rel !== 'projects/_template.md' &&
    rel !== 'projects/_index.md';

  if (isTrackedArea) {
    const indexPath = path.join(vaultPath, 'INDEX.md');
    const indexText = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : '';
    if (!indexText.includes(rel)) {
      staleSet.add(rel);
    } else {
      staleSet.delete(rel);
    }
  }

  const convId = typeof input.conversationId === 'string' ? input.conversationId.trim() : '';
  const sessionEdited =
    hookState.session_edited_files && typeof hookState.session_edited_files === 'object'
      ? { ...hookState.session_edited_files }
      : {};
  if (convId) {
    const convMap =
      sessionEdited[convId] && typeof sessionEdited[convId] === 'object' ? { ...sessionEdited[convId] } : {};
    convMap[rel] = Number(convMap[rel] || 0) + 1;
    sessionEdited[convId] = convMap;
    const convKeys = Object.keys(sessionEdited);
    if (convKeys.length > 30) {
      for (const k of convKeys.slice(0, convKeys.length - 30)) delete sessionEdited[k];
    }
  }

  const updated = {
    ...hookState,
    index_stale: staleSet.size > 0,
    stale_files: Array.from(staleSet).sort(),
    recent_edited_files: recent,
    session_edited_files: sessionEdited,
    recovered_bug: hookState.recovered_bug || null,
    project_warnings: Array.isArray(hookState.project_warnings) ? hookState.project_warnings : [],
    recalled_conversations: Array.isArray(hookState.recalled_conversations) ? hookState.recalled_conversations : [],
    injected_notes:
      hookState.injected_notes && typeof hookState.injected_notes === 'object' ? hookState.injected_notes : {},
    last_event_ts: ts,
  };
  fs.writeFileSync(hookStatePath, JSON.stringify(updated, null, 2) + '\n', 'utf8');

  process.stdout.write(JSON.stringify({}));
}

try {
  main();
} catch {
  try {
    process.stdout.write(JSON.stringify({}));
  } catch {
    // never throw
  }
}
process.exit(0);
