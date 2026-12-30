import fs from 'node:fs';
import path from 'node:path';
import { parsePendingDir } from './pending.js';

const REQUIRED_DIRS = [
  'raw/ideas',
  'raw/web',
  'raw/inbox',
  'wiki/patterns',
  'wiki/decisions',
  'wiki/lessons',
  'wiki/bugs',
  'wiki/playbooks',
  'wiki/tech',
  'projects',
  'canvases',
  '.agent/sessions',
  '.agent/pending',
  '.agent/hooks',
  '.agents',
];

const REQUIRED_FILES = [
  'INDEX.md',
  'MAP.md',
  'raw/_manifest.md',
  'wiki/_conflicts.md',
  'wiki/_bug-index.md',
  'wiki/_bug-context-map.md',
  '.agent/state.json',
  '.agent/rules.md',
  '.agent/log.md',
  '.agent/pending/_index.md',
  '.agent/pending/lessons.jsonl',
  '.agent/pending/decisions.jsonl',
  '.agent/pending/patterns.jsonl',
  '.agent/pending/bugs.jsonl',
  '.agent/pending/loops.jsonl',
  '.agent/pending/self-corrections.jsonl',
  '.agent/pending/conflicts.jsonl',
  '.agent/hooks/on_session_start.js',
  '.agent/hooks/on_edit.js',
  '.agent/hooks/on_stop.js',
  '.agents/hooks.json',
];

function walkFiles(dir, extFilter = null) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, extFilter));
    } else if (!extFilter || extFilter.includes(path.extname(entry.name))) {
      results.push(full);
    }
  }
  return results;
}

export function validateVault(vaultPath, { allowNoObsidian = false } = {}) {
  const absVault = path.resolve(vaultPath);
  const errors = [];
  const warnings = [];

  if (!fs.existsSync(absVault) || !fs.statSync(absVault).isDirectory()) {
    return {
      ok: false,
      vaultPath: absVault,
      errors: [`Thư mục vault không tồn tại: ${absVault}`],
      warnings,
      stats: {},
    };
  }

  // 1. Kiểm tra .obsidian/
  if (!allowNoObsidian && !fs.existsSync(path.join(absVault, '.obsidian'))) {
    errors.push('Thiếu thư mục .obsidian/ (vault chưa được khởi tạo bằng Obsidian).');
  }

  // 2. Kiểm tra thư mục và file bắt buộc
  for (const rel of REQUIRED_DIRS) {
    if (!fs.existsSync(path.join(absVault, rel))) {
      errors.push(`Thiếu thư mục bắt buộc: ${rel}`);
    }
  }
  for (const rel of REQUIRED_FILES) {
    if (!fs.existsSync(path.join(absVault, rel))) {
      errors.push(`Thiếu file bắt buộc: ${rel}`);
    }
  }

  // 3. Kiểm tra INDEX.md ≤ 300 dòng và độ phủ wiki/ + projects/
  const indexPath = path.join(absVault, 'INDEX.md');
  let indexLinesCount = 0;
  let missingIndex = 0;
  if (fs.existsSync(indexPath)) {
    const indexText = fs.readFileSync(indexPath, 'utf8');
    indexLinesCount = indexText.split(/\r?\n/).length;
    if (indexLinesCount > 300) {
      errors.push(`INDEX.md vượt quá 300 dòng (${indexLinesCount} dòng). Hãy đề xuất tách sub-index.`);
    }

    const trackedFiles = [
      ...walkFiles(path.join(absVault, 'wiki'), ['.md']),
      ...walkFiles(path.join(absVault, 'projects'), ['.md']),
    ];
    for (const full of trackedFiles) {
      const rel = path.relative(absVault, full).replace(/\\/g, '/');
      if (
        rel === 'projects/_template.md' ||
        rel === 'wiki/_index.md' ||
        rel === 'projects/_index.md' ||
        rel === 'wiki/_conflicts.md' ||
        rel === 'wiki/_bug-index.md' ||
        rel === 'wiki/_bug-context-map.md'
      ) {
        continue;
      }
      if (!indexText.includes(rel)) {
        missingIndex += 1;
        warnings.push(`File chưa có trong INDEX.md: ${rel}`);
      }
    }
  }

  // 4. Kiểm tra độ phủ raw/_manifest.md
  const manifestPath = path.join(absVault, 'raw', '_manifest.md');
  if (fs.existsSync(manifestPath)) {
    const manifestText = fs.readFileSync(manifestPath, 'utf8');
    for (const full of walkFiles(path.join(absVault, 'raw'), ['.md'])) {
      const rel = path.relative(absVault, full).replace(/\\/g, '/');
      if (rel === 'raw/_manifest.md') continue;
      if (!manifestText.includes(rel)) {
        warnings.push(`Raw note chưa có trong raw/_manifest.md: ${rel}`);
      }
    }
  }

  // 5. Kiểm tra pending/_index.md ≤ 20 dòng + JSONL hợp lệ
  const pendingIndexPath = path.join(absVault, '.agent', 'pending', '_index.md');
  if (fs.existsSync(pendingIndexPath)) {
    const pLines = fs.readFileSync(pendingIndexPath, 'utf8').trimEnd().split(/\r?\n/).length;
    if (pLines > 20) {
      errors.push(`.agent/pending/_index.md vượt quá 20 dòng (${pLines} dòng).`);
    }
  }

  const parsedPending = parsePendingDir(absVault);
  for (const e of parsedPending.errors) {
    errors.push(`JSONL lỗi tại .agent/pending/${e.file}:${e.line} — ${e.message}`);
  }
  for (const v of parsedPending.immutabilityViolations) {
    warnings.push(
      `Dòng bị bỏ qua do bất biến tại .agent/pending/${v.file}:${v.line} (id=${v.id}, đã ${v.lockedStatus}, thử đổi sang ${v.attemptedStatus})`,
    );
  }
  if (parsedPending.pendingCount > 50) {
    warnings.push(`Hàng đợi pending có ${parsedPending.pendingCount} mục (> 50) — nhắc user duyệt.`);
  }

  // 6. Kiểm tra tất cả file .json và .canvas
  const jsonFiles = [
    ...walkFiles(path.join(absVault, '.agent'), ['.json']),
    ...walkFiles(path.join(absVault, '.agents'), ['.json']),
    ...walkFiles(path.join(absVault, 'canvases'), ['.canvas']),
  ];
  for (const full of jsonFiles) {
    const rel = path.relative(absVault, full).replace(/\\/g, '/');
    try {
      const obj = JSON.parse(fs.readFileSync(full, 'utf8').replace(/^\uFEFF/, ''));
      if (rel.endsWith('.canvas') && Array.isArray(obj.nodes)) {
        for (const n of obj.nodes) {
          if (n.type === 'file' && n.file && !fs.existsSync(path.join(absVault, n.file))) {
            errors.push(`Canvas ${rel} trỏ tới file không tồn tại: ${n.file}`);
          }
        }
      }
    } catch (err) {
      errors.push(`JSON không hợp lệ tại ${rel}: ${err.message}`);
    }
  }

  // 6b. Kiểm tra current_project trong state.json có thư mục thật trong projects/ và không trùng slug
  const statePath = path.join(absVault, '.agent', 'state.json');
  if (fs.existsSync(statePath)) {
    try {
      const st = JSON.parse(fs.readFileSync(statePath, 'utf8').replace(/^\uFEFF/, ''));
      if (st && typeof st.current_project === 'string' && st.current_project.trim()) {
        const slug = st.current_project.trim().replace(/^projects\//, '').replace(/\/+$/, '');
        const pDir = path.join(absVault, 'projects', slug);
        if (!fs.existsSync(pDir) || !fs.statSync(pDir).isDirectory()) {
          errors.push(`state.json trỏ current_project=${slug} nhưng thư mục projects/${slug}/ không tồn tại.`);
        }
        const pRoot = path.join(absVault, 'projects');
        if (fs.existsSync(pRoot)) {
          const slugs = fs
            .readdirSync(pRoot, { withFileTypes: true })
            .filter((d) => d.isDirectory())
            .map((d) => d.name);
          const token = slug.split('-').pop();
          if (token && token.length >= 3) {
            const similar = slugs.filter((s) => s !== slug && s.toLowerCase().includes(token.toLowerCase()));
            if (similar.length > 0) {
              warnings.push(`Nghi trùng project: ${slug} vs [${similar.join(', ')}]`);
            }
          }
        }
      }
    } catch {
      // JSON lỗi đã được báo ở bước 6
    }
  }

  // 7. Kiểm tra link [[...]] chết trong toàn bộ file .md (trừ templates/ và .agent/references/)
  let deadLinks = 0;
  const mdAreas = ['wiki', 'projects', 'raw'];
  const rootMds = ['INDEX.md', 'MAP.md'].map((n) => path.join(absVault, n)).filter((p) => fs.existsSync(p));
  const mdFiles = [...rootMds, ...mdAreas.flatMap((d) => walkFiles(path.join(absVault, d), ['.md']))];

  for (const full of mdFiles) {
    const rel = path.relative(absVault, full).replace(/\\/g, '/');
    if (rel === 'projects/_template.md') continue;
    const content = fs.readFileSync(full, 'utf8');
    const regex = /\[\[([^\]|#]+)/g;
    let m;
    while ((m = regex.exec(content)) !== null) {
      const target = m[1].trim();
      if (!target || target.includes('...') || target.includes('{{')) continue;
      const pExact = path.join(absVault, target);
      const pMd = `${pExact}.md`;
      if (!fs.existsSync(pExact) && !fs.existsSync(pMd)) {
        deadLinks += 1;
        errors.push(`Link chết tại ${rel}: [[${target}]]`);
      }
    }
  }

  return {
    ok: errors.length === 0,
    vaultPath: absVault,
    errors,
    warnings,
    stats: {
      indexLines: indexLinesCount,
      missingIndex,
      deadLinks,
      pending: parsedPending.pendingCount,
      approved: parsedPending.approvedCount,
      rejected: parsedPending.rejectedCount,
    },
  };
}
