'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const PENDING_FILES = [
  'lessons.jsonl',
  'decisions.jsonl',
  'patterns.jsonl',
  'bugs.jsonl',
  'loops.jsonl',
  'self-corrections.jsonl',
  'conflicts.jsonl',
];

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

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function parsePendingCounts(pendingDir) {
  let pending = 0;
  let approved = 0;
  let rejected = 0;

  for (const name of PENDING_FILES) {
    const filePath = path.join(pendingDir, name);
    if (!fs.existsSync(filePath)) continue;
    const states = new Map();
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const obj = JSON.parse(trimmed);
        if (!obj || typeof obj.id !== 'string' || !obj.status) continue;
        const prev = states.get(obj.id);
        if (prev === 'approved' || prev === 'rejected') continue;
        states.set(obj.id, obj.status);
      } catch {
        // skip invalid line
      }
    }
    for (const status of states.values()) {
      if (status === 'approved') approved += 1;
      else if (status === 'rejected') rejected += 1;
      else pending += 1; // pending | investigating | resolved (chờ user duyệt)
    }
  }

  return { pending, approved, rejected };
}

const RECOVERABLE_STATUSES = new Set(['investigating', 'loop-detected', 'paused']);

function parseFrontmatterList(text, field) {
  const regex = new RegExp(`^-\\s*\\*\\*${field}:\\*\\*\\s*(.*)$`, 'm');
  const m = text.match(regex);
  if (m) {
    const val = m[1].trim();
    if (!val || val === 'none' || val === 'null' || val === '(không có)') return [];
    return val.split(/\s*;\s*|\s*,\s*/).filter(Boolean);
  }
  return [];
}

function recoverBugFromLatestSession(vaultPath, state) {
  // 1. Kiểm tra trực tiếp từ state.current_bug
  if (state && state.current_bug && RECOVERABLE_STATUSES.has(state.current_bug.status)) {
    const cb = state.current_bug;
    const total = Number(cb.attempts_total ?? cb.attempts ?? 0);
    const thisPhase = Number(cb.attempts_this_phase ?? cb.attempts ?? total);
    return {
      ...cb,
      phase: Number(cb.phase || 1),
      phase_started_by: cb.phase_started_by || 'initial investigation',
      attempts_total: total,
      attempts_this_phase: thisPhase,
      sessions_spanned: Number(cb.sessions_spanned || 1) + 1,
      recovered_from: 'state.json',
    };
  }

  // 2. Kiểm tra file session mới nhất trong .agent/sessions/
  const sessionsDir = path.join(vaultPath, '.agent', 'sessions');
  if (!fs.existsSync(sessionsDir)) return null;
  const files = fs
    .readdirSync(sessionsDir)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .reverse();
  if (files.length === 0) return null;

  const latestName = files[0];
  const text = fs.readFileSync(path.join(sessionsDir, latestName), 'utf8');
  const statusMatch = text.match(/^status:\s*"?([a-zA-Z0-9_-]+)"?\s*$/m);
  const status = statusMatch ? statusMatch[1] : 'idle';
  if (!RECOVERABLE_STATUSES.has(status)) return null;

  const bugMatch = text.match(/^bug_id:\s*"?([^"\r\n]+)"?\s*$/m);
  const bugId = bugMatch ? bugMatch[1].trim() : null;
  if (!bugId || bugId === 'null' || bugId === 'none') return null;

  const phaseMatch = text.match(/^phase:\s*(\d+)\s*$/m);
  const phaseByMatch = text.match(/^phase_started_by:\s*"?([^"\r\n]+)"?\s*$/m);
  const totalMatch = text.match(/^attempts_total:\s*(\d+)\s*$/m);
  const thisPhaseMatch = text.match(/^attempts_this_phase:\s*(\d+)\s*$/m);
  const legacyAttemptsMatch = text.match(/^attempts:\s*(\d+)\s*$/m);
  const spannedMatch = text.match(/^sessions_spanned:\s*(\d+)\s*$/m);

  const legacy = legacyAttemptsMatch ? Number(legacyAttemptsMatch[1]) : 0;
  const attemptsTotal = totalMatch ? Number(totalMatch[1]) : legacy;
  const attemptsThisPhase = thisPhaseMatch ? Number(thisPhaseMatch[1]) : attemptsTotal;

  return {
    bug_id: bugId,
    status,
    phase: phaseMatch ? Number(phaseMatch[1]) : 1,
    phase_started_by: phaseByMatch ? phaseByMatch[1].trim() : 'initial investigation',
    attempts_total: attemptsTotal,
    attempts_this_phase: attemptsThisPhase,
    sessions_spanned: (spannedMatch ? Number(spannedMatch[1]) : 1) + 1,
    hypotheses_tried: parseFrontmatterList(text, 'hypotheses_tried'),
    eliminated: parseFrontmatterList(text, 'eliminated'),
    recovered_from: `.agent/sessions/${latestName}`,
  };
}

function formatOutput(input, message) {
  const isClaude =
    typeof input.session_id === 'string' || typeof input.hook_event_name === 'string';

  if (isClaude) {
    return {
      hookSpecificOutput: {
        hookEventName: 'SessionStart',
        additionalContext: message,
      },
    };
  }

  return {
    injectSteps: [
      {
        systemMessage: {
          systemMessage: message,
        },
      },
    ],
  };
}

function main() {
  const input = readStdinJson();
  const vaultPath = resolveVaultPath();
  const normalizedVault = vaultPath.replace(/\\/g, '/');

  if (!fs.existsSync(path.join(vaultPath, 'INDEX.md'))) {
    process.stdout.write(JSON.stringify({}));
    return;
  }

  const state = readJsonSafe(path.join(vaultPath, '.agent', 'state.json'), {});
  const hookStatePath = path.join(vaultPath, '.agent', 'hook-state.json');
  const hookState = readJsonSafe(hookStatePath, {});
  const pendingCounts = parsePendingCounts(path.join(vaultPath, '.agent', 'pending'));
  const recoveredBug = recoverBugFromLatestSession(vaultPath, state);

  // Kiểm tra cảnh báo current_project thiếu thư mục hoặc trùng lặp
  const projectWarnings = [];
  const rawProject = state && typeof state.current_project === 'string' ? state.current_project.trim() : '';
  if (rawProject) {
    const slug = rawProject.replace(/^projects\//, '').replace(/\/+$/, '');
    const projectDir = path.join(vaultPath, 'projects', slug);
    if (!fs.existsSync(projectDir) || !fs.statSync(projectDir).isDirectory()) {
      projectWarnings.push(`current_project=${slug} thiếu thư mục projects/${slug}/`);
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
          projectWarnings.push(`nghi trùng project ${slug} vs [${similar.join(', ')}]`);
        }
      }
    }
  }

  // Ghi recovered_bug & project_warnings vào hook-state.json (không đụng state.json của agent)
  const nextHookState = {
    index_stale: Boolean(hookState && hookState.index_stale),
    stale_files: Array.isArray(hookState && hookState.stale_files) ? hookState.stale_files : [],
    recent_edited_files:
      hookState && hookState.recent_edited_files && typeof hookState.recent_edited_files === 'object'
        ? hookState.recent_edited_files
        : {},
    recovered_bug: recoveredBug,
    project_warnings: projectWarnings,
    recalled_conversations: Array.isArray(hookState && hookState.recalled_conversations)
      ? hookState.recalled_conversations
      : [],
    injected_notes:
      hookState && hookState.injected_notes && typeof hookState.injected_notes === 'object'
        ? hookState.injected_notes
        : {},
    last_event_ts: new Date().toISOString(),
  };
  try {
    fs.mkdirSync(path.dirname(hookStatePath), { recursive: true });
    fs.writeFileSync(hookStatePath, JSON.stringify(nextHookState, null, 2) + '\n', 'utf8');
  } catch {
    // ignore
  }

  const sessions = Number(state.sessions_count || 0);
  const lastCleanup = Number(state.last_cleanup_session || 0);
  const every = Number(state.maintenance_every || 5);
  const maintenanceDue = sessions - lastCleanup >= every;

  const parts = [
    `[OEB v2.1] VAULT_PATH=${normalizedVault}`,
    `pending=${pendingCounts.pending} chưa chốt`,
  ];
  if (recoveredBug) {
    parts.push(
      `⚠️ RECOVERED_BUG=${recoveredBug.bug_id} (status=${recoveredBug.status}, phase=${recoveredBug.phase}, attempts_total=${recoveredBug.attempts_total}, attempts_this_phase=${recoveredBug.attempts_this_phase}, sessions_spanned=${recoveredBug.sessions_spanned}) — KHÔNG reset attempts_total/eliminated`,
    );
  }
  if (projectWarnings.length > 0) {
    parts.push(`⚠️ PROJECT_WARN: ${projectWarnings.join('; ')}`);
  }
  if (pendingCounts.pending > 50) {
    parts.push('CẢNH BÁO pending > 50');
  }
  if (maintenanceDue) {
    parts.push(`đến hạn bảo trì (phiên ${sessions}, lần trước ${lastCleanup})`);
  }
  if (nextHookState.index_stale) {
    parts.push(`index_stale=true (${nextHookState.stale_files.length} file thiếu trong INDEX.md)`);
  }
  parts.push(
    'Đọc INDEX.md, .agent/state.json, .agent/pending/_index.md, session mới nhất và .agent/rules.md đầu phiên.',
  );

  try {
    const actPath = path.join(vaultPath, 'ACTIVITY.md');
    const now = new Date();
    const dateHdr = `## ${now.toISOString().slice(0, 10)}`;
    const timeStr = now.toTimeString().slice(0, 8);
    const ws = Array.isArray(input.workspacePaths) && input.workspacePaths[0]
      ? path.basename(input.workspacePaths[0])
      : path.basename(input.cwd || process.cwd());
    let text = fs.existsSync(actPath)
      ? fs.readFileSync(actPath, 'utf8')
      : '# OEB Activity Log\n\n> Tự động ghi bởi hook (chỉ đọc với agent). Theo dõi AI gọi OEB và thao tác ghi chú.\n';
    if (!text.includes(dateHdr)) text = `${text.trimEnd()}\n\n${dateHdr}\n`;
    fs.writeFileSync(
      actPath,
      `${text.trimEnd()}\n- \`${timeStr}\` **SESSION_START** · ws=\`${ws}\` · pending=${pendingCounts.pending}\n`,
      'utf8',
    );
  } catch {
    // ignore
  }

  process.stdout.write(JSON.stringify(formatOutput(input, parts.join(' | '))));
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
