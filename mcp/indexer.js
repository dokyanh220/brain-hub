import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';

let DatabaseSync = null;
try {
  // ponytail: Node >= 22.5 built-in SQLite + FTS5; falls back to in-memory JS scan on Node 18-21
  ({ DatabaseSync } = await import('node:sqlite'));
} catch {
  DatabaseSync = null;
}

const TRACKED_DIRS = ['wiki', 'projects'];
const SKIP_FILES = new Set([
  'wiki/_conflicts.md',
  'wiki/_bug-index.md',
  'wiki/_bug-context-map.md',
  'wiki/_index.md',
  'projects/_template.md',
  'projects/_index.md',
]);

// ponytail: lightweight stopword filter to avoid single generic words triggering false-positive recalls
const COMMON_STOPWORDS = new Set([
  'windows', 'linux', 'macos', 'node', 'nodejs', 'server', 'client', 'test', 'tests', 'testing',
  'config', 'memory', 'cpu', 'port', 'file', 'files', 'data', 'code', 'error', 'errors',
  'bug', 'bugs', 'log', 'logs', 'api', 'json', 'http', 'sql', 'demo', 'project',
  'system', 'monitor', 'version', 'update', 'fix', 'add', 'check', 'build', 'run',
  'bài', 'lỗi', 'kiểm', 'tra', 'thiết', 'kế', 'báo', 'cáo', 'mới', 'hiện', 'tại',
]);

const SECRET_PATTERNS = [
  { name: 'GitHub Token', re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{20,}\b/ },
  { name: 'OpenAI/Anthropic Key', re: /\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}\b/ },
  { name: 'AWS Access Key', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'Private Key Block', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'Bearer Token', re: /\bBearer\s+[A-Za-z0-9._-]{20,}\b/i },
  { name: 'Private IPv4', re: /\b(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3})\b/ },
  { name: 'Hardcoded Password', re: /\b(?:password|passwd|secret|api_key)\s*[:=]\s*["'][^"']{6,}["']/i },
];

export function checkSecrets(text) {
  const hits = [];
  for (const p of SECRET_PATTERNS) {
    if (p.re.test(text)) hits.push(p.name);
  }
  return hits;
}

export function sanitizeSlug(str) {
  return String(str || 'untitled')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'untitled';
}

export function parseFrontmatter(content) {
  const clean = content.replace(/^\uFEFF/, '');
  const m = clean.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: clean };

  const meta = {};
  const lines = m[1].split(/\r?\n/);
  let currentKey = null;

  for (const line of lines) {
    if (/^\s*-\s+/.test(line) && currentKey) {
      if (!Array.isArray(meta[currentKey])) meta[currentKey] = [];
      meta[currentKey].push(line.replace(/^\s*-\s+/, '').trim().replace(/^["']|["']$/g, ''));
      continue;
    }
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1];
    const raw = kv[2].trim();
    currentKey = key;

    if (raw === '') {
      meta[key] = [];
    } else if (raw.startsWith('[') && raw.endsWith(']')) {
      meta[key] = raw
        .slice(1, -1)
        .split(',')
        .map((s) => s.trim().replace(/^["']|["']$/g, ''))
        .filter(Boolean);
    } else if (raw === 'true') {
      meta[key] = true;
    } else if (raw === 'false') {
      meta[key] = false;
    } else if (raw === 'null') {
      meta[key] = null;
    } else if (/^-?\d+$/.test(raw)) {
      meta[key] = Number(raw);
    } else {
      meta[key] = raw.replace(/^["']|["']$/g, '');
    }
  }
  return { meta, body: m[2] };
}

export function extractWikilinks(text) {
  const links = new Set();
  const re = /\[\[([^\]|#]+)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const target = m[1].trim();
    if (!target || target.includes('...') || target.includes('{{')) continue;
    links.add(target.endsWith('.md') ? target : `${target}.md`);
  }
  return Array.from(links);
}

export function extractSection(body, headingQuery) {
  if (!headingQuery) return body;
  const lines = body.split(/\r?\n/);
  const needle = headingQuery.toLowerCase();
  let start = -1;
  let startLevel = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const hm = lines[i].match(/^(#{1,6})\s+(.+)$/);
    if (!hm) continue;
    if (start === -1) {
      if (hm[2].toLowerCase().includes(needle)) {
        start = i;
        startLevel = hm[1].length;
      }
    } else if (hm[1].length <= startLevel) {
      return lines.slice(start, i).join('\n').trim();
    }
  }
  return start !== -1 ? lines.slice(start).join('\n').trim() : '';
}

function extractTitle(body, relPath) {
  const m = body.match(/^#\s+(.+)$/m);
  return m ? m[1].trim() : path.basename(relPath, '.md');
}

function extractSummary(body) {
  const rootCause = extractSection(body, 'Root cause');
  const fix = extractSection(body, 'Fix');
  const worksWhen = extractSection(body, 'Fix đúng khi') || extractSection(body, 'works_when');
  const failsWhen = extractSection(body, 'Fix SAI khi') || extractSection(body, 'fails_when');
  const similar = extractSection(body, 'Bug trông giống');

  const compact = (s, max = 220) =>
    s
      .replace(/^#{1,6}\s+.*$/gm, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, max);

  const summary = {};
  if (rootCause) summary.root_cause = compact(rootCause);
  if (fix) summary.fix = compact(fix);
  if (worksWhen) summary.works_when = compact(worksWhen);
  if (failsWhen) summary.fails_when = compact(failsWhen);
  if (similar) summary.similar_but_different = compact(similar, 280);
  if (Object.keys(summary).length === 0) {
    summary.excerpt = compact(body, 260);
  }
  return summary;
}

function walkMarkdown(vaultPath) {
  const out = [];
  for (const dirName of TRACKED_DIRS) {
    const root = path.join(vaultPath, dirName);
    if (!fs.existsSync(root)) continue;
    const stack = [root];
    while (stack.length) {
      const cur = stack.pop();
      for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
        const full = path.join(cur, entry.name);
        if (entry.isDirectory()) stack.push(full);
        else if (entry.name.endsWith('.md')) {
          const rel = path.relative(vaultPath, full).replace(/\\/g, '/');
          if (!SKIP_FILES.has(rel)) out.push({ full, rel });
        }
      }
    }
  }
  return out;
}

export function loadSignals(vaultPath) {
  const sigDir = path.join(vaultPath, 'raw', 'signals');
  const byNote = new Map();
  if (!fs.existsSync(sigDir)) return byNote;

  const files = fs.readdirSync(sigDir).filter((f) => f.endsWith('.json')).sort();
  for (const f of files) {
    try {
      const obj = JSON.parse(fs.readFileSync(path.join(sigDir, f), 'utf8').replace(/^\uFEFF/, ''));
      if (!obj || !obj.note_id) continue;
      const key = obj.note_id.endsWith('.md') ? obj.note_id : `${obj.note_id}.md`;
      const cur = byNote.get(key) || { success: 0, fail: 0, new_cues: [], last_ts: null };
      if (obj.outcome === 'worked') cur.success += 1;
      else if (obj.outcome === 'failed') cur.fail += 1;
      if (obj.new_cue && !cur.new_cues.includes(obj.new_cue)) cur.new_cues.push(obj.new_cue);
      if (obj.ts) cur.last_ts = obj.ts;
      byNote.set(key, cur);
    } catch {
      // skip malformed signal
    }
  }
  return byNote;
}

export class OebIndex {
  constructor(vaultPath) {
    this.vaultPath = path.resolve(vaultPath);
    this.cachePath = path.join(this.vaultPath, '.agent', 'cache.sqlite');
    this.db = null;
    this.memNotes = new Map();
    this.memEdges = [];
    this.lastPullMs = 0;

    if (DatabaseSync) {
      fs.mkdirSync(path.dirname(this.cachePath), { recursive: true });
      this.db = new DatabaseSync(this.cachePath);
      this.db.exec(`
        CREATE TABLE IF NOT EXISTS files (
          path TEXT PRIMARY KEY,
          mtime REAL,
          size INTEGER,
          sha256 TEXT,
          title TEXT,
          meta_json TEXT,
          summary_json TEXT
        );
        CREATE VIRTUAL TABLE IF NOT EXISTS fts_notes USING fts5(
          path UNINDEXED, title, cues, tags, body
        );
        CREATE TABLE IF NOT EXISTS edges (
          src TEXT,
          dst TEXT
        );
      `);
    }
  }

  close() {
    if (this.db) {
      try {
        this.db.close();
      } catch {
        // ignore
      }
      this.db = null;
    }
  }

  maybeGitPull(minIntervalMs = 5 * 60 * 1000, { blocking = false } = {}) {
    if (!fs.existsSync(path.join(this.vaultPath, '.git'))) return { skipped: true, reason: 'not-git' };
    const now = Date.now();
    const hsPath = path.join(this.vaultPath, '.agent', 'hook-state.json');
    let hs = {};
    try {
      if (fs.existsSync(hsPath)) hs = JSON.parse(fs.readFileSync(hsPath, 'utf8').replace(/^\uFEFF/, ''));
    } catch {
      hs = {};
    }
    const lastTs = Math.max(this.lastPullMs, Number(hs.last_git_pull_ts || 0));
    if (now - lastTs < minIntervalMs) return { skipped: true, reason: 'recent' };
    this.lastPullMs = now;
    try {
      fs.mkdirSync(path.dirname(hsPath), { recursive: true });
      fs.writeFileSync(hsPath, JSON.stringify({ ...hs, last_git_pull_ts: now }, null, 2) + '\n', 'utf8');
    } catch {
      // ignore cache write failure
    }
    if (!blocking) {
      try {
        const child = spawn('git', ['-C', this.vaultPath, 'pull', '--rebase', '--autostash'], {
          detached: true,
          stdio: 'ignore',
        });
        child.unref();
        return { ok: true, background: true };
      } catch (err) {
        return { ok: false, error: err.message };
      }
    }
    try {
      execFileSync('git', ['-C', this.vaultPath, 'pull', '--rebase', '--autostash'], {
        stdio: 'pipe',
        timeout: 8000,
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  syncIndex({ skipAutoIndex = false } = {}) {
    const found = walkMarkdown(this.vaultPath);
    const seenPaths = new Set(found.map((f) => f.rel));
    let indexed = 0;
    let skipped = 0;

    if (this.db) {
      const getFile = this.db.prepare('SELECT mtime, size FROM files WHERE path = ?');
      const delFile = this.db.prepare('DELETE FROM files WHERE path = ?');
      const delFts = this.db.prepare('DELETE FROM fts_notes WHERE path = ?');
      const delEdges = this.db.prepare('DELETE FROM edges WHERE src = ?');
      const insFile = this.db.prepare(
        'INSERT OR REPLACE INTO files(path, mtime, size, sha256, title, meta_json, summary_json) VALUES (?, ?, ?, ?, ?, ?, ?)',
      );
      const insFts = this.db.prepare(
        'INSERT INTO fts_notes(path, title, cues, tags, body) VALUES (?, ?, ?, ?, ?)',
      );
      const insEdge = this.db.prepare('INSERT INTO edges(src, dst) VALUES (?, ?)');

      for (const row of this.db.prepare('SELECT path FROM files').all()) {
        if (!seenPaths.has(row.path)) {
          delFile.run(row.path);
          delFts.run(row.path);
          delEdges.run(row.path);
        }
      }

      for (const { full, rel } of found) {
        const stat = fs.statSync(full);
        const existing = getFile.get(rel);
        if (existing && existing.mtime === stat.mtimeMs && existing.size === stat.size) {
          skipped += 1;
          continue;
        }
        const raw = fs.readFileSync(full, 'utf8');
        const sha = crypto.createHash('sha256').update(raw).digest('hex');
        const { meta, body } = parseFrontmatter(raw);
        const title = extractTitle(body, rel);
        const summary = extractSummary(body);
        const cuesStr = Array.isArray(meta.cues) ? meta.cues.join(' ') : String(meta.cues || '');
        const tagsStr = Array.isArray(meta.tags) ? meta.tags.join(' ') : '';
        const links = extractWikilinks(raw);

        delFts.run(rel);
        delEdges.run(rel);
        insFile.run(rel, stat.mtimeMs, stat.size, sha, title, JSON.stringify(meta), JSON.stringify(summary));
        insFts.run(rel, title, cuesStr, tagsStr, body);
        for (const dst of links) insEdge.run(rel, dst);
        indexed += 1;
      }
    } else {
      // Fallback in-memory scan when Node < 22.5
      this.memNotes.clear();
      this.memEdges = [];
      for (const { full, rel } of found) {
        const raw = fs.readFileSync(full, 'utf8');
        const { meta, body } = parseFrontmatter(raw);
        const title = extractTitle(body, rel);
        this.memNotes.set(rel, { path: rel, title, meta, summary: extractSummary(body), body });
        for (const dst of extractWikilinks(raw)) this.memEdges.push({ src: rel, dst });
        indexed += 1;
      }
    }

    if (!skipAutoIndex && !fs.existsSync(path.join(this.vaultPath, 'INDEX.md'))) {
      this.regenerateIndex();
    }

    return { total: found.length, indexed, skipped, engine: this.db ? 'node:sqlite-fts5' : 'memory' };
  }

  getAllNotes() {
    if (this.db) {
      return this.db
        .prepare('SELECT path, title, meta_json, summary_json FROM files')
        .all()
        .map((r) => ({
          path: r.path,
          title: r.title,
          meta: JSON.parse(r.meta_json || '{}'),
          summary: JSON.parse(r.summary_json || '{}'),
        }));
    }
    return Array.from(this.memNotes.values());
  }

  getNeighbors(startPaths, hops = 1) {
    const visited = new Set(startPaths);
    let frontier = new Set(startPaths);
    const neighbors = new Set();

    const getAdj = (p) => {
      if (this.db) {
        const out = this.db.prepare('SELECT dst AS n FROM edges WHERE src = ?').all(p).map((r) => r.n);
        const inc = this.db.prepare('SELECT src AS n FROM edges WHERE dst = ?').all(p).map((r) => r.n);
        return [...out, ...inc];
      }
      return this.memEdges.filter((e) => e.src === p || e.dst === p).map((e) => (e.src === p ? e.dst : e.src));
    };

    for (let h = 0; h < Math.min(2, Math.max(1, hops)); h += 1) {
      const next = new Set();
      for (const node of frontier) {
        for (const adj of getAdj(node)) {
          if (!visited.has(adj)) {
            visited.add(adj);
            neighbors.add(adj);
            next.add(adj);
          }
        }
      }
      frontier = next;
    }
    return Array.from(neighbors);
  }

  recall({ topic = '', tags = [], error_signature = '', context = '', hops = 1 } = {}) {
    this.syncIndex();
    const signals = loadSignals(this.vaultPath);
    const notes = this.getAllNotes();
    const queryLower = `${topic} ${error_signature} ${context}`.toLowerCase().trim();
    const queryTokens = queryLower
      .split(/[\s,.;:()[\]{}"'`/\\|-]+/)
      .filter((t) => t.length >= 2);
    const tagSet = new Set((Array.isArray(tags) ? tags : []).map((t) => String(t).toLowerCase()));

    // FTS5 candidate boost — exclude stopwords & 2-char syllables; cap at 2.5 so body noise alone cannot bypass the Confidence Gate
    const ftsScores = new Map();
    const ftsTokens = queryTokens.filter((t) => t.length >= 3 && !COMMON_STOPWORDS.has(t)).slice(0, 8);
    if (this.db && ftsTokens.length > 0) {
      const ftsQuery = ftsTokens
        .map((t) => `"${t.replace(/"/g, '')}"`)
        .join(' OR ');
      try {
        const rows = this.db
          .prepare('SELECT path, bm25(fts_notes) AS rank FROM fts_notes WHERE fts_notes MATCH ? LIMIT 15')
          .all(ftsQuery);
        for (const r of rows) {
          // bm25 is negative in SQLite (closer to -inf = better match)
          ftsScores.set(r.path, Math.min(2.5, Math.abs(Number(r.rank || 0)) * 0.4 + 0.5));
        }
      } catch {
        // ignore FTS syntax edge cases
      }
    }

    const scored = [];
    for (const n of notes) {
      const sig = signals.get(n.path) || { success: 0, fail: 0, new_cues: [], last_ts: null };
      const baseSuccess = Number(n.meta.success_count || 0) + sig.success;
      const baseFail = Number(n.meta.fail_count || 0) + sig.fail;
      const effStatus =
        baseFail >= 2 ? 'broken' : baseFail >= 1 ? 'needs-review' : String(n.meta.status || 'verified');

      const allCues = [
        ...(Array.isArray(n.meta.cues) ? n.meta.cues : []),
        ...sig.new_cues,
      ].map((c) => String(c).toLowerCase());
      const noteTags = (Array.isArray(n.meta.tags) ? n.meta.tags : []).map((t) => String(t).toLowerCase());
      const titleLower = n.title.toLowerCase();
      const summaryText = JSON.stringify(n.summary).toLowerCase();

      let matchScore = 0;

      // 1. Error signature exact/substring match (x4.0)
      if (error_signature) {
        const errLow = error_signature.toLowerCase();
        if (allCues.some((c) => errLow.includes(c) || c.includes(errLow)) || summaryText.includes(errLow) || titleLower.includes(errLow)) {
          matchScore += 4.5;
        }
      }

      // 2. Bilingual cues match (x3.0) — require >=2 token overlap OR a specific non-stopword single cue
      for (const cue of allCues) {
        if (cue && queryLower.includes(cue)) {
          matchScore += 3.5;
        } else {
          const cueWords = cue.split(/\s+/).filter((w) => w.length >= 2);
          const overlap = cueWords.filter((w) => queryTokens.includes(w)).length;
          const isSpecificSingle =
            cueWords.length === 1 &&
            overlap === 1 &&
            !COMMON_STOPWORDS.has(cueWords[0]) &&
            (cueWords[0].length >= 5 || /[-_.]/.test(cueWords[0]));
          if (overlap >= 2 || isSpecificSingle) {
            matchScore += 2.5;
          }
        }
      }

      // 3. Tag overlap (x2.0) — skip generic stopwords for loose token bonus
      for (const t of noteTags) {
        if (tagSet.has(t)) matchScore += 2.0;
        else if (!COMMON_STOPWORDS.has(t) && queryTokens.includes(t)) matchScore += 1.0;
      }

      // 4. Title & FTS5 score (x1.0)
      for (const tok of queryTokens) {
        if (!COMMON_STOPWORDS.has(tok) && titleLower.includes(tok)) matchScore += 0.8;
      }
      matchScore += ftsScores.get(n.path) || 0;

      if (matchScore < 1.5) continue;

      // 5. Experience weighting (Spreading Activation)
      let expWeight = 0;
      if (n.meta.loop_prone) expWeight += 2.5;
      if (n.meta.severity === 'high' || n.meta.severity === 'critical') expWeight += 1.5;
      if (baseSuccess > 0) expWeight += Math.min(2.5, Math.log2(1 + baseSuccess));
      if (effStatus === 'needs-review') expWeight -= 2.5;
      if (effStatus === 'broken') expWeight -= 5.0;

      scored.push({
        note_id: n.path,
        title: n.title,
        score: Number((matchScore + expWeight).toFixed(2)),
        match_score: Number(matchScore.toFixed(2)),
        status: effStatus,
        severity: n.meta.severity || null,
        loop_prone: Boolean(n.meta.loop_prone),
        success_count: baseSuccess,
        fail_count: baseFail,
        cues: allCues,
        tags: noteTags,
        summary: n.summary,
      });
    }

    scored.sort((a, b) => b.score - a.score);
    const top = scored.slice(0, 3);

    // Confidence Gate (tightened in v2.6 to eliminate loose AMBIGUOUS noise)
    if (top.length === 0 || top[0].match_score < 4.0) {
      return {
        confidence: 'MISS',
        message: 'Chưa có kinh nghiệm trong brain cho tình huống này. Không suy diễn từ note không liên quan.',
        results: [],
        associated: [],
      };
    }

    // Spreading Activation: up to 3 neighbors within 1-2 hops
    const topIds = top.map((r) => r.note_id);
    const neighborPaths = this.getNeighbors(topIds, hops)
      .filter((p) => !topIds.includes(p))
      .slice(0, 3);
    const noteMap = new Map(notes.map((n) => [n.path, n]));
    const associated = neighborPaths
      .map((p) => noteMap.get(p))
      .filter(Boolean)
      .map((n) => ({ note_id: n.path, title: n.title, tags: n.meta.tags || [] }));

    // Ambiguity check: >= 2 close matches OR top match is needs-review/broken OR bug has similar_but_different without context
    const closeSecond = top.length >= 2 && top[0].score - top[1].score <= top[0].score * 0.25;
    const topUnhealthy = top[0].status === 'needs-review' || top[0].status === 'broken';
    const needsContextCheck = Boolean(top[0].summary.similar_but_different) && !context;

    const confidence = closeSecond || topUnhealthy || needsContextCheck ? 'AMBIGUOUS' : 'HIGH';
    const response = {
      confidence,
      results: top,
      associated,
    };
    if (confidence === 'AMBIGUOUS') {
      response.action_required = topUnhealthy
        ? `Cảnh báo: ${top[0].note_id} đang ở trạng thái ${top[0].status} — CẤM áp dụng mù, hãy hỏi user.`
        : 'Có ≥ 2 ký ức gần nhau hoặc cần xác nhận Tầng 3 (Context) — kiểm tra works_when/fails_when và hỏi user trước khi áp dụng.';
    }
    return response;
  }

  regenerateIndex() {
    this.syncIndex({ skipAutoIndex: true });
    const notes = this.getAllNotes().sort((a, b) => a.path.localeCompare(b.path));
    const tagSet = new Set(['raw', 'playbook', 'bug', 'lesson', 'decision', 'pattern']);
    for (const n of notes) {
      if (Array.isArray(n.meta.tags)) {
        for (const t of n.meta.tags) tagSet.add(String(t));
      }
    }
    const today = new Date().toISOString().slice(0, 10);
    const wikiLines = [];
    const projLines = [];

    for (const n of notes) {
      const tags = Array.isArray(n.meta.tags) && n.meta.tags.length ? n.meta.tags.join(', ') : 'general';
      const updated = n.meta.updated || n.meta.last_verified || today;
      const line = `- [${tags}] ${n.path} — ${n.title} — updated: ${updated}`;
      if (n.path.startsWith('wiki/')) wikiLines.push(line);
      else if (n.path.startsWith('projects/')) projLines.push(line);
    }

    const lines = [
      '# INDEX',
      '',
      '> Tự sinh cục bộ bởi `oeb-mcp.js` từ YAML frontmatter (gitignored để 0% Git conflict). Tối đa 300 dòng.',
      '',
      '## Tags',
      Array.from(tagSet).sort().join(', '),
      '',
      '## Raw',
      `- [raw] raw/_manifest.md — Danh sách ghi chú thô — updated: ${today}`,
      '',
      '## Wiki',
      ...wikiLines,
      '',
      '## Projects',
      ...projLines,
    ];

    const content = lines.slice(0, 300).join('\n') + '\n';
    fs.writeFileSync(path.join(this.vaultPath, 'INDEX.md'), content, 'utf8');
    return { total: notes.length, lines: Math.min(lines.length, 300) };
  }
}

export function getHostTag() {
  return sanitizeSlug(os.hostname()).slice(0, 16) || 'host';
}
