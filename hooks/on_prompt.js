'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { pathToFileURL } = require('node:url');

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

function resolveMcpModule() {
  const fromPkg = getArgValue('--pkg');
  const candidates = [
    fromPkg ? path.join(fromPkg, 'mcp', 'oeb-mcp.js') : null,
    path.resolve(__dirname, '..', 'mcp', 'oeb-mcp.js'),
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return fallback;
  }
}

function appendActivity(vaultPath, line) {
  try {
    const actPath = path.join(vaultPath, 'ACTIVITY.md');
    const now = new Date();
    const dateHdr = `## ${now.toISOString().slice(0, 10)}`;
    const timeStr = now.toTimeString().slice(0, 8);
    let text = fs.existsSync(actPath)
      ? fs.readFileSync(actPath, 'utf8')
      : '# OEB Activity Log\n\n> Tự động ghi bởi hook (chỉ đọc với agent). Theo dõi AI gọi OEB và thao tác ghi chú.\n';
    if (!text.includes(dateHdr)) text = `${text.trimEnd()}\n\n${dateHdr}\n`;
    fs.writeFileSync(actPath, `${text.trimEnd()}\n- \`${timeStr}\` ${line}\n`, 'utf8');
  } catch {
    // ignore
  }
}

function compactItem(r) {
  const s = r.summary || {};
  const bits = [];
  if (s.root_cause) bits.push(`RC: ${s.root_cause.slice(0, 120)}`);
  if (s.fix) bits.push(`Fix: ${s.fix.slice(0, 120)}`);
  if (s.works_when) bits.push(`Works: ${s.works_when.slice(0, 90)}`);
  if (bits.length === 0 && s.excerpt) bits.push(s.excerpt.slice(0, 160));
  const flag = r.loop_prone ? ' [loop-prone]' : r.status !== 'verified' ? ` [${r.status}]` : '';
  return `- \`${r.note_id}\`${flag} — **${r.title}**${bits.length ? `: ${bits.join(' | ')}` : ''}`;
}

async function main() {
  const input = readStdinJson();
  // Antigravity fires PreInvocation before every model call in a turn; only run on turn start (0)
  if (typeof input.invocationNum === 'number' && input.invocationNum !== 0) {
    process.stdout.write(JSON.stringify({}));
    return;
  }

  const prompt = typeof input.lastUserInput === 'string' ? input.lastUserInput.trim() : '';
  if (prompt.length < 8 || /\[no-oeb\]|bỏ qua oeb/i.test(prompt)) {
    process.stdout.write(JSON.stringify({}));
    return;
  }

  const vaultPath = resolveVaultPath();
  const mcpFile = resolveMcpModule();
  if (!mcpFile || !fs.existsSync(path.join(vaultPath, '.agent'))) {
    process.stdout.write(JSON.stringify({}));
    return;
  }

  const convId = typeof input.conversationId === 'string' ? input.conversationId.trim() : 'default';
  const { createOebHandlers } = await import(pathToFileURL(mcpFile).href);
  const handlers = createOebHandlers(vaultPath);
  let res;
  try {
    res = handlers.handleTool('recall', {
      topic: prompt,
      cwd: typeof input.cwd === 'string' ? input.cwd : undefined,
      hops: 1,
    });
  } finally {
    handlers.closeAll();
  }

  if (!res || res.confidence === 'MISS' || !Array.isArray(res.results) || res.results.length === 0) {
    process.stdout.write(JSON.stringify({}));
    return;
  }

  const hookStatePath = path.join(vaultPath, '.agent', 'hook-state.json');
  const hs = readJsonSafe(hookStatePath, {
    index_stale: false,
    stale_files: [],
    recent_edited_files: {},
    recovered_bug: null,
    project_warnings: [],
    recalled_conversations: [],
    injected_notes: {},
  });

  const injectedMap = hs.injected_notes && typeof hs.injected_notes === 'object' ? { ...hs.injected_notes } : {};
  const already = new Set(Array.isArray(injectedMap[convId]) ? injectedMap[convId] : []);
  // v2.6 strict auto-recall gate: only inject HIGH confidence or strong match_score >= 5.0, max top-2
  const eligible = res.results.filter(
    (r) => res.confidence === 'HIGH' || Number(r.match_score ?? r.raw_score ?? 0) >= 5.0,
  );
  const fresh = eligible.filter((r) => !already.has(r.note_id)).slice(0, 2);

  if (fresh.length === 0) {
    process.stdout.write(JSON.stringify({}));
    return;
  }

  for (const r of fresh) already.add(r.note_id);
  injectedMap[convId] = Array.from(already).slice(-30);
  // Giữ tối đa 30 conversation gần nhất
  const keys = Object.keys(injectedMap);
  if (keys.length > 30) {
    for (const k of keys.slice(0, keys.length - 30)) delete injectedMap[k];
  }

  const recalledList = Array.isArray(hs.recalled_conversations)
    ? hs.recalled_conversations.filter((c) => c !== convId)
    : [];
  recalledList.push(convId);

  hs.injected_notes = injectedMap;
  hs.recalled_conversations = recalledList.slice(-50);
  hs.last_event_ts = new Date().toISOString();
  try {
    fs.writeFileSync(hookStatePath, JSON.stringify(hs, null, 2) + '\n', 'utf8');
  } catch {
    // ignore
  }

  const lines = [
    `[OEB AUTO-RECALL | ${res.confidence}] Tự động phát hiện ${fresh.length} ghi chú liên quan tới câu hỏi hiện tại:`,
    ...fresh.map(compactItem),
  ];
  if (res.override_warning) lines.push(`⚠️ ${res.override_warning}`);
  lines.push('Dùng `oeb-mcp/inspect_detail` nếu cần đọc sâu trước khi kết luận; dùng `reinforce` sau khi kiểm chứng.');

  appendActivity(
    vaultPath,
    `**AUTO_RECALL** (${res.confidence}) +${fresh.length} note: ${fresh.map((r) => `\`${r.note_id}\``).join(', ')}`,
  );

  process.stdout.write(
    JSON.stringify({
      injectSteps: [{ systemMessage: { systemMessage: lines.join('\n') } }],
    }),
  );
}

main()
  .catch(() => {
    try {
      process.stdout.write(JSON.stringify({}));
    } catch {
      // never throw
    }
  })
  .finally(() => process.exit(0));
