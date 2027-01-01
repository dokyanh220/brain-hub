'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const PENDING_SPECS = [
  { file: 'lessons.jsonl', type: 'lesson' },
  { file: 'decisions.jsonl', type: 'decision' },
  { file: 'patterns.jsonl', type: 'pattern' },
  { file: 'bugs.jsonl', type: 'bug' },
  { file: 'loops.jsonl', type: 'loop' },
  { file: 'self-corrections.jsonl', type: 'self-correction' },
  { file: 'conflicts.jsonl', type: 'conflict' },
];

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

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function appendHookLog(vaultPath, line) {
  try {
    const logPath = path.join(vaultPath, '.agent', 'hook-log.md');
    if (!fs.existsSync(path.dirname(logPath))) return;
    if (!fs.existsSync(logPath)) {
      fs.writeFileSync(
        logPath,
        '# Hook Log\n\n> Chỉ hook ghi file này (tách biệt với `.agent/log.md` của agent).\n\n',
        'utf8',
      );
    }
    fs.appendFileSync(logPath, `${line}\n`, 'utf8');
  } catch {
    // ignore
  }
}

function drainStdin() {
  try {
    if (!process.stdin.isTTY) {
      const raw = fs.readFileSync(0, 'utf8').trim();
      return raw ? JSON.parse(raw) : {};
    }
  } catch {
    // ignore
  }
  return {};
}

function rebuildPendingIndex(vaultPath) {
  const pendingDir = path.join(vaultPath, '.agent', 'pending');
  if (!fs.existsSync(pendingDir)) return;

  const byId = new Map();
  let parseErrors = 0;

  for (const spec of PENDING_SPECS) {
    const filePath = path.join(pendingDir, spec.file);
    if (!fs.existsSync(filePath)) continue;
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);

    for (let i = 0; i < lines.length; i += 1) {
      const trimmed = lines[i].trim();
      if (!trimmed) continue;
      let obj;
      try {
        obj = JSON.parse(trimmed);
      } catch {
        parseErrors += 1;
        appendHookLog(
          vaultPath,
          `- ${new Date().toISOString()} WARN invalid JSON at .agent/pending/${spec.file}:${i + 1}`,
        );
        continue;
      }
      if (!obj || typeof obj.id !== 'string' || !obj.status) continue;

      const existing = byId.get(obj.id);
      if (existing && (existing.status === 'approved' || existing.status === 'rejected')) {
        continue;
      }

      if (!existing) {
        byId.set(obj.id, {
          id: obj.id,
          type: spec.type,
          status: obj.status,
          title: obj.title || obj.symptom || '(không tiêu đề)',
          project: obj.project || '',
          ts: obj.ts || obj.date || '',
        });
      } else {
        byId.set(obj.id, {
          ...existing,
          status: obj.status,
          title: obj.title || obj.symptom || existing.title,
          ts: obj.ts || obj.date || existing.ts,
        });
      }
    }
  }

  const all = Array.from(byId.values());
  const openItems = all
    .filter((x) => x.status !== 'approved' && x.status !== 'rejected')
    .sort((a, b) => (a.ts < b.ts ? 1 : a.ts > b.ts ? -1 : 0));
  const approvedCount = all.filter((x) => x.status === 'approved').length;
  const rejectedCount = all.filter((x) => x.status === 'rejected').length;

  const lines = [
    '# Pending Queue Index',
    '',
    `> Sinh tự động bởi hook/CLI (append-only, 7 file). Tổng: ${openItems.length} pending | ${approvedCount} approved | ${rejectedCount} rejected`,
  ];

  if (openItems.length > 50) {
    lines.push('> ⚠️ Cảnh báo: pending > 50 mục — hãy duyệt bớt để tránh ứ đọng!');
  }
  lines.push('');

  if (openItems.length === 0) {
    lines.push('- Không có mục nào đang chờ duyệt.');
  } else {
    const shown = openItems.slice(0, 12);
    for (const item of shown) {
      const proj = item.project ? ` — \`${item.project}\`` : '';
      const st = item.status !== 'pending' ? ` [${item.status}]` : '';
      lines.push(`- [${item.id}] (${item.type}${st}) ${item.title}${proj}`);
    }
    if (openItems.length > shown.length) {
      lines.push(`- ... và ${openItems.length - shown.length} mục khác (xem các file .jsonl).`);
    }
  }

  if (parseErrors > 0) {
    lines.push(`> ⚠️ Có ${parseErrors} dòng JSON lỗi đã bỏ qua (xem .agent/hook-log.md).`);
  }

  const content = lines.slice(0, 20).join('\n') + '\n';
  fs.writeFileSync(path.join(pendingDir, '_index.md'), content, 'utf8');
}

function formatSessionStamp(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`;
}

function writeSessionSummary(vaultPath, input = {}) {
  const agentDir = path.join(vaultPath, '.agent');
  if (!fs.existsSync(agentDir)) return;

  const sessionsDir = path.join(agentDir, 'sessions');
  fs.mkdirSync(sessionsDir, { recursive: true });

  const state = readJsonSafe(path.join(agentDir, 'state.json'), {});
  const hookState = readJsonSafe(path.join(agentDir, 'hook-state.json'), {});
  const now = new Date();
  const stamp = formatSessionStamp(now);
  const dateStr = now.toISOString().slice(0, 10);

  const formatEntryList = (arr) => {
    if (!Array.isArray(arr) || arr.length === 0) return 'none';
    return arr
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object' && item.h) {
          return item.phase_eliminated ? `${item.h} (phase ${item.phase_eliminated})` : item.h;
        }
        return '';
      })
      .filter(Boolean)
      .join('; ');
  };

  const bug = state && state.current_bug ? state.current_bug : null;
  const bugId = bug && bug.bug_id ? bug.bug_id : 'none';
  const bugStatus = bug && bug.status ? bug.status : 'idle';
  const phase = bug ? Number(bug.phase || 1) : 1;
  const phaseStartedBy = bug && bug.phase_started_by ? bug.phase_started_by : 'initial investigation';
  const attemptsTotal = bug ? Number(bug.attempts_total ?? bug.attempts ?? 0) : 0;
  const attemptsThisPhase = bug ? Number(bug.attempts_this_phase ?? bug.attempts ?? attemptsTotal) : 0;
  const spanned = bug ? Number(bug.sessions_spanned || 1) : 1;
  const tried = bug ? formatEntryList(bug.hypotheses_tried) : 'none';
  const eliminated = bug ? formatEntryList(bug.eliminated) : 'none';

  const lastSession = state && state.last_session ? state.last_session : {};
  const recentFilesObj =
    hookState && hookState.recent_edited_files && typeof hookState.recent_edited_files === 'object'
      ? hookState.recent_edited_files
      : {};
  const recentFiles = Object.keys(recentFilesObj);

  // ponytail: Antigravity Stop fires every turn — only persist session file when a bug is open,
  // and overwrite 1 file per conversationId instead of spamming YYYYMMDD-HHMM.md every minute.
  const hasOpenBug = Boolean(bug && (bugStatus === 'investigating' || bugStatus === 'loop-detected' || bugStatus === 'paused'));
  if (hasOpenBug) {
    const convRaw = input && typeof input.conversationId === 'string' ? input.conversationId.trim() : '';
    const sessionFile = convRaw
      ? `session-${convRaw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24)}.md`
      : `${stamp}.md`;
    const md = [
      '---',
      `session: "${stamp}"`,
      `date: "${dateStr}"`,
      `bug_id: "${bugId}"`,
      `status: "${bugStatus}"`,
      `phase: ${phase}`,
      `phase_started_by: "${phaseStartedBy}"`,
      `attempts_total: ${attemptsTotal}`,
      `attempts_this_phase: ${attemptsThisPhase}`,
      `sessions_spanned: ${spanned}`,
      '---',
      '',
      `# Session Summary — ${stamp}`,
      '',
      '## Trạng thái bug đang xử lý',
      '',
      `- **bug_id:** ${bugId}`,
      `- **status:** ${bugStatus}`,
      `- **phase:** ${phase} (${phaseStartedBy})`,
      `- **attempts_total:** ${attemptsTotal}`,
      `- **attempts_this_phase:** ${attemptsThisPhase}`,
      `- **sessions_spanned:** ${spanned}`,
      `- **hypotheses_tried:** ${tried}`,
      `- **eliminated:** ${eliminated}`,
      '',
      '## Tóm tắt phiên',
      '',
      `- **sessions_count:** ${Number(state.sessions_count || 0)}`,
      `- **Task:** ${lastSession.task || '(chưa ghi)'}`,
      `- **Kết quả:** ${lastSession.summary || '(chưa ghi)'}`,
      `- **File đã sửa (hook ghi nhận):** ${recentFiles.length ? recentFiles.join(', ') : '(không có)'}`,
      '',
    ].join('\n');

    fs.writeFileSync(path.join(sessionsDir, sessionFile), md, 'utf8');
  }

  // Kiểm tra current_project tồn tại & nguy cơ trùng lặp slug
  const projectWarnings = [];
  const rawProject = state && typeof state.current_project === 'string' ? state.current_project.trim() : '';
  if (rawProject) {
    const slug = rawProject.replace(/^projects\//, '').replace(/\/+$/, '');
    const projectDir = path.join(vaultPath, 'projects', slug);
    if (!fs.existsSync(projectDir) || !fs.statSync(projectDir).isDirectory()) {
      const msg = `current_project=${slug} nhưng projects/${slug}/ KHÔNG tồn tại — cần tạo trước khi code`;
      projectWarnings.push(msg);
      appendHookLog(vaultPath, `- ${now.toISOString()} [WARN] ${msg}`);
    }

    const projectsRoot = path.join(vaultPath, 'projects');
    if (fs.existsSync(projectsRoot)) {
      const slugs = fs
        .readdirSync(projectsRoot, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name);
      const token = slug.split('-').pop();
      if (token && token.length >= 3) {
        const similar = slugs.filter((s) => s !== slug && s.toLowerCase().includes(token.toLowerCase()));
        if (similar.length > 0) {
          const msg = `Có thể trùng project: ${slug} vs [${similar.join(', ')}]`;
          projectWarnings.push(msg);
          appendHookLog(vaultPath, `- ${now.toISOString()} [WARN] ${msg}`);
        }
      }
    }
  }

  const convRaw = input && typeof input.conversationId === 'string' ? input.conversationId.trim() : '';
  const sessionEditedAll =
    hookState && hookState.session_edited_files && typeof hookState.session_edited_files === 'object'
      ? hookState.session_edited_files
      : {};
  const sessionFilesObj =
    convRaw && sessionEditedAll[convRaw] && typeof sessionEditedAll[convRaw] === 'object'
      ? sessionEditedAll[convRaw]
      : {};
  const sessionFiles = Object.keys(sessionFilesObj);

  const wsRaw =
    (input && typeof input.cwd === 'string' && input.cwd.trim()) ||
    (input && Array.isArray(input.workspacePaths) && typeof input.workspacePaths[0] === 'string'
      ? input.workspacePaths[0].trim()
      : '');
  const vaultBase = path.basename(path.resolve(vaultPath));
  const wsName = wsRaw ? path.basename(path.resolve(wsRaw)) : '';
  const inDifferentWorkspace = Boolean(wsName && wsName.toLowerCase() !== vaultBase.toLowerCase());

  const touchedSig = JSON.stringify({
    sessionFilesObj,
    recentCount: inDifferentWorkspace ? sessionFiles.length : recentFiles.length,
    bugId,
    bugStatus,
    attemptsTotal,
    projectWarnings: inDifferentWorkspace ? [] : projectWarnings,
  });
  const prevSig = hookState && hookState.last_stop_sig ? hookState.last_stop_sig : '';
  const relevantTouchedCount = convRaw ? sessionFiles.length : inDifferentWorkspace ? 0 : recentFiles.length;
  const hasMeaningfulChange =
    touchedSig !== prevSig &&
    (relevantTouchedCount > 0 || hasOpenBug || (!inDifferentWorkspace && projectWarnings.length > 0));

  try {
    const hookStatePath = path.join(agentDir, 'hook-state.json');
    const nextHookState = {
      ...(hookState && typeof hookState === 'object' ? hookState : {}),
      index_stale: Boolean(hookState && hookState.index_stale),
      stale_files: Array.isArray(hookState && hookState.stale_files) ? hookState.stale_files : [],
      recent_edited_files: recentFilesObj,
      recovered_bug: (hookState && hookState.recovered_bug) || null,
      project_warnings: projectWarnings,
      recalled_conversations: Array.isArray(hookState && hookState.recalled_conversations)
        ? hookState.recalled_conversations
        : [],
      injected_notes:
        hookState && hookState.injected_notes && typeof hookState.injected_notes === 'object'
          ? hookState.injected_notes
          : {},
      last_stop_sig: hasMeaningfulChange ? touchedSig : prevSig,
      last_event_ts: now.toISOString(),
    };
    fs.writeFileSync(hookStatePath, JSON.stringify(nextHookState, null, 2) + '\n', 'utf8');
  } catch {
    // ignore
  }

  if (hasMeaningfulChange) {
    try {
      const actPath = path.join(vaultPath, 'ACTIVITY.md');
      const dateHdr = `## ${now.toISOString().slice(0, 10)}`;
      const timeStr = now.toTimeString().slice(0, 8);
      let text = fs.existsSync(actPath)
        ? fs.readFileSync(actPath, 'utf8')
        : '# OEB Activity Log\n\n> Tự động ghi bởi hook (chỉ đọc với agent). Theo dõi AI gọi OEB và thao tác ghi chú.\n';
      if (!text.includes(dateHdr)) text = `${text.trimEnd()}\n\n${dateHdr}\n`;
      const warnNote = !inDifferentWorkspace && projectWarnings.length ? ` · warn=${projectWarnings.length}` : '';
      // ponytail: count files from hook-state only (no git subprocess) to keep Stop < 60ms; add git diff if line counts matter.
      const scopeWarn = relevantTouchedCount > 5 ? ` · SCOPE_WARN(files=${relevantTouchedCount}>5)` : '';
      if (scopeWarn) {
        appendHookLog(vaultPath, `- ${now.toISOString()} [SCOPE_WARN] files=${relevantTouchedCount}>5`);
      }
      const label = inDifferentWorkspace
        ? `ws=\`${wsName}\``
        : `project=\`${rawProject || 'none'}\``;
      fs.writeFileSync(
        actPath,
        `${text.trimEnd()}\n- \`${timeStr}\` **SESSION_STOP** · ${label} · touched=${relevantTouchedCount}${warnNote}${scopeWarn}\n`,
        'utf8',
      );
    } catch {
      // ignore
    }
  }

  // Nhắc bảo trì nếu tới chu kỳ
  const sessions = Number(state.sessions_count || 0);
  const lastCleanup = Number(state.last_cleanup_session || 0);
  const every = Number(state.maintenance_every || 5);
  if (sessions - lastCleanup >= every && sessions > 0) {
    appendHookLog(
      vaultPath,
      `- ${now.toISOString()} MAINTENANCE_DUE sessions=${sessions} last_cleanup=${lastCleanup} every=${every}`,
    );
  }
}

function main() {
  const input = drainStdin();
  const vaultPath = resolveVaultPath();
  if (!fs.existsSync(path.join(vaultPath, '.agent'))) {
    process.stdout.write(JSON.stringify({}));
    return;
  }
  rebuildPendingIndex(vaultPath);
  writeSessionSummary(vaultPath, input);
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
