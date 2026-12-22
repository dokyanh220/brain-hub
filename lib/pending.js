import fs from 'node:fs';
import path from 'node:path';
import { ensureDir } from './fsutil.js';

export const PENDING_SPECS = [
  { file: 'lessons.jsonl', type: 'lesson' },
  { file: 'decisions.jsonl', type: 'decision' },
  { file: 'patterns.jsonl', type: 'pattern' },
  { file: 'bugs.jsonl', type: 'bug' },
  { file: 'loops.jsonl', type: 'loop' },
  { file: 'self-corrections.jsonl', type: 'self-correction' },
  { file: 'conflicts.jsonl', type: 'conflict' },
];

export function parsePendingDir(vaultPath) {
  const pendingDir = path.join(vaultPath, '.agent', 'pending');
  const byId = new Map();
  const errors = [];
  const immutabilityViolations = [];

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
      } catch (err) {
        errors.push({ file: spec.file, line: i + 1, message: err.message });
        continue;
      }

      if (!obj || typeof obj.id !== 'string' || !obj.status) {
        errors.push({ file: spec.file, line: i + 1, message: 'Thiếu trường bắt buộc id hoặc status' });
        continue;
      }

      const existing = byId.get(obj.id);
      if (existing && (existing.status === 'approved' || existing.status === 'rejected')) {
        immutabilityViolations.push({
          file: spec.file,
          line: i + 1,
          id: obj.id,
          lockedStatus: existing.status,
          attemptedStatus: obj.status,
        });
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
  const pendingItems = all
    .filter((x) => x.status !== 'approved' && x.status !== 'rejected')
    .sort((a, b) => (a.ts < b.ts ? 1 : a.ts > b.ts ? -1 : 0));
  const approvedCount = all.filter((x) => x.status === 'approved').length;
  const rejectedCount = all.filter((x) => x.status === 'rejected').length;

  return {
    pendingItems,
    pendingCount: pendingItems.length,
    approvedCount,
    rejectedCount,
    errors,
    immutabilityViolations,
  };
}

export function renderPendingIndex(parsed) {
  const lines = [
    '# Pending Queue Index',
    '',
    `> Sinh tự động bởi hook/CLI (append-only, 7 file). Tổng: ${parsed.pendingCount} pending | ${parsed.approvedCount} approved | ${parsed.rejectedCount} rejected`,
  ];

  if (parsed.pendingCount > 50) {
    lines.push('> ⚠️ Cảnh báo: pending > 50 mục — hãy duyệt bớt để tránh ứ đọng!');
  }
  lines.push('');

  if (parsed.pendingCount === 0) {
    lines.push('- Không có mục nào đang chờ duyệt.');
  } else {
    const shown = parsed.pendingItems.slice(0, 12);
    for (const item of shown) {
      const proj = item.project ? ` — \`${item.project}\`` : '';
      const st = item.status !== 'pending' ? ` [${item.status}]` : '';
      lines.push(`- [${item.id}] (${item.type}${st}) ${item.title}${proj}`);
    }
    if (parsed.pendingCount > shown.length) {
      lines.push(`- ... và ${parsed.pendingCount - shown.length} mục khác (xem các file .jsonl).`);
    }
  }

  if (parsed.errors.length > 0) {
    lines.push(`> ⚠️ Có ${parsed.errors.length} dòng JSON lỗi đã bỏ qua (xem .agent/hook-log.md).`);
  }

  return lines.slice(0, 20).join('\n') + '\n';
}

export function reindexPending(vaultPath) {
  const pendingDir = path.join(vaultPath, '.agent', 'pending');
  ensureDir(pendingDir);
  const parsed = parsePendingDir(vaultPath);
  const content = renderPendingIndex(parsed);
  const indexPath = path.join(pendingDir, '_index.md');
  fs.writeFileSync(indexPath, content, 'utf8');
  return { indexPath, ...parsed };
}
