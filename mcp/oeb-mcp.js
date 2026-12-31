import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import readline from 'node:readline';
import { execFileSync } from 'node:child_process';
import { OebIndex, checkSecrets, extractSection, getHostTag, sanitizeSlug } from './indexer.js';

const SERVER_INFO = { name: 'oeb-mcp', version: '2.4.0' };

const LAYER_BOOST = {
  project: 3.0,
  team: 1.5,
  global: 0.0,
};

const TOOLS = [
  {
    name: 'recall',
    description:
      'Gợi nhớ liên tưởng kiểu não người qua Layered Brain (project > team? > global): cues song ngữ Việt/Anh + SQLite FTS5 + 1-2 hop wikilink + trọng số kinh nghiệm + Confidence Gate HIGH/AMBIGUOUS/MISS. Truyền cwd khi ở trong repo để tự phát hiện <repo>/.brain/.',
    inputSchema: {
      type: 'object',
      properties: {
        topic: { type: 'string', description: 'Chủ đề, tình huống hoặc tên task' },
        tags: { type: 'array', items: { type: 'string' }, description: 'Tag lọc (vd: ["sqlite", "playbook"])' },
        error_signature: { type: 'string', description: 'Chuỗi lỗi đã chuẩn hóa (bỏ path/line/ID)' },
        context: { type: 'string', description: 'Ngữ cảnh hiện tại (stack, OS, đơn luồng/song song...)' },
        hops: { type: 'integer', description: 'Số hop wikilink (1 hoặc 2, mặc định 1)' },
        cwd: { type: 'string', description: 'Đường dẫn repo hiện tại để tự phát hiện Project Brain (.brain/)' },
        scope: { type: 'string', enum: ['all', 'project', 'team', 'global'], description: 'Phạm vi tầng cần tra (mặc định: all)' },
      },
    },
  },
  {
    name: 'inspect_detail',
    description: 'Đọc chi tiết nội dung hoặc một section cụ thể của note đã được recall trả về (hỗ trợ tiền tố project:/team:<name>:/global:).',
    inputSchema: {
      type: 'object',
      required: ['note_id'],
      properties: {
        note_id: { type: 'string', description: 'Đường dẫn note (có thể kèm tiền tố tầng: project:wiki/..., global:wiki/...)' },
        section: { type: 'string', description: 'Tên tiêu đề section cần trích (tùy chọn)' },
        cwd: { type: 'string', description: 'Đường dẫn repo hiện tại (cần khi note_id có tiền tố project:)' },
      },
    },
  },
  {
    name: 'capture_draft',
    description:
      'Ghi bài học/bug/decision/pattern/playbook mới thành 1 file riêng trong raw/drafts/ (status: draft, 0% Git conflict). Tự chặn secret/IP nội bộ. Khi có Project Brain (.brain/), BẮT BUỘC truyền target: "project" hoặc "global".',
    inputSchema: {
      type: 'object',
      required: ['kind', 'title', 'body'],
      properties: {
        kind: { type: 'string', enum: ['lesson', 'bug', 'decision', 'pattern', 'playbook', 'loop', 'sc'] },
        title: { type: 'string' },
        cues: { type: 'array', items: { type: 'string' }, description: '3-8 cụm tín hiệu gợi nhớ Việt + Anh' },
        body: { type: 'string', description: 'Nội dung Markdown' },
        tags: { type: 'array', items: { type: 'string' } },
        related_notes: { type: 'array', items: { type: 'string' } },
        cwd: { type: 'string', description: 'Đường dẫn repo hiện tại để tự phát hiện Project Brain (.brain/)' },
        target: { type: 'string', enum: ['project', 'global'], description: 'Đích ghi draft (bắt buộc khi phát hiện Project Brain)' },
        auto_push: { type: 'boolean', description: 'Tự git commit & push nếu vault là Git repo (mặc định false)' },
      },
    },
  },
  {
    name: 'reinforce',
    description:
      'Củng cố ký ức sau khi áp dụng note/playbook: worked → tăng success_count + học new_cue; failed → tăng fail_count + hạ needs-review/broken. Tự định tuyến theo tiền tố tầng của note_id.',
    inputSchema: {
      type: 'object',
      required: ['note_id', 'outcome'],
      properties: {
        note_id: { type: 'string', description: 'Đường dẫn note (hỗ trợ tiền tố project:/team:<name>:/global:)' },
        outcome: { type: 'string', enum: ['worked', 'failed'] },
        new_cue: { type: 'string', description: 'Cách diễn đạt/tín hiệu mới cần bổ sung (tùy chọn)' },
        reason: { type: 'string', description: 'Lý do ngắn gọn (tùy chọn)' },
        cwd: { type: 'string', description: 'Đường dẫn repo hiện tại (cần khi note_id có tiền tố project:)' },
        auto_push: { type: 'boolean' },
      },
    },
  },
  {
    name: 'sync_status',
    description: 'Kiểm tra trạng thái đồng bộ Git, số draft chờ duyệt trong raw/drafts/ và tình trạng chỉ mục FTS5 của các tầng đang bật.',
    inputSchema: {
      type: 'object',
      properties: {
        cwd: { type: 'string', description: 'Đường dẫn repo hiện tại để phát hiện Project Brain (.brain/)' },
      },
    },
  },
];

function stampFile() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function tryGitCommitPush(vaultPath, message) {
  if (!fs.existsSync(path.join(vaultPath, '.git'))) return { pushed: false, reason: 'not-git' };
  try {
    const dirs = ['raw/drafts', 'raw/signals'].filter((d) => fs.existsSync(path.join(vaultPath, d)));
    if (dirs.length === 0) return { pushed: false, reason: 'nothing-to-add' };
    execFileSync('git', ['-C', vaultPath, 'add', ...dirs], { stdio: 'pipe', timeout: 5000 });
    execFileSync('git', ['-C', vaultPath, 'commit', '-m', message], { stdio: 'pipe', timeout: 5000 });
    execFileSync('git', ['-C', vaultPath, 'push'], { stdio: 'pipe', timeout: 10000 });
    return { pushed: true };
  } catch (err) {
    return { pushed: false, error: err.message };
  }
}

export function findProjectBrain(cwd) {
  if (!cwd || typeof cwd !== 'string') return null;
  let dir = path.resolve(cwd);
  if (!fs.existsSync(dir)) return null;
  if (!fs.statSync(dir).isDirectory()) dir = path.dirname(dir);

  while (true) {
    for (const marker of ['.brain', '.oeb-project']) {
      const candidate = path.join(dir, marker);
      if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
        return candidate;
      }
    }
    // Dừng tại ranh giới repo (.git) hoặc thư mục gốc ổ đĩa
    if (fs.existsSync(path.join(dir, '.git'))) return null;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function loadTeamBrains() {
  try {
    const cfgPath = path.join(os.homedir(), '.oeb', 'config.json');
    if (!fs.existsSync(cfgPath)) return [];
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8').replace(/^\uFEFF/, ''));
    if (!cfg || !Array.isArray(cfg.teamVaults)) return [];
    return cfg.teamVaults
      .filter((t) => t && typeof t.name === 'string' && t.name.trim() && typeof t.path === 'string' && fs.existsSync(t.path))
      .map((t) => ({ name: sanitizeSlug(t.name), path: path.resolve(t.path) }));
  } catch {
    return [];
  }
}

function parseLayerPrefix(rawNoteId) {
  const s = String(rawNoteId || '').replace(/\\/g, '/').trim();
  if (s.startsWith('project:')) return { kind: 'project', teamName: null, rel: s.slice('project:'.length).replace(/^\/+/, '') };
  if (s.startsWith('global:')) return { kind: 'global', teamName: null, rel: s.slice('global:'.length).replace(/^\/+/, '') };
  const tm = s.match(/^team:([^:]+):(.+)$/);
  if (tm) return { kind: 'team', teamName: tm[1], rel: tm[2].replace(/^\/+/, '') };
  return { kind: 'global', teamName: null, rel: s.replace(/^\/+/, '') };
}

function formatPrefixedId(layerKind, teamName, relPath, multiLayer) {
  if (!multiLayer) return relPath;
  if (layerKind === 'project') return `project:${relPath}`;
  if (layerKind === 'team') return `team:${teamName}:${relPath}`;
  return `global:${relPath}`;
}

export function createOebHandlers(vaultPath) {
  const absGlobal = path.resolve(vaultPath);
  const indexCache = new Map();

  const getIndex = (dir) => {
    const resolved = path.resolve(dir);
    let idx = indexCache.get(resolved);
    if (!idx) {
      idx = new OebIndex(resolved);
      indexCache.set(resolved, idx);
    }
    return idx;
  };

  const closeAll = () => {
    for (const idx of indexCache.values()) {
      try {
        idx.close();
      } catch {
        // ignore
      }
    }
    indexCache.clear();
  };

  const getActiveLayers = (cwd) => {
    const layers = [];
    const projPath = findProjectBrain(cwd);
    if (projPath) layers.push({ kind: 'project', label: 'project', teamName: null, path: projPath, boost: LAYER_BOOST.project });
    for (const tb of loadTeamBrains()) {
      if (path.resolve(tb.path) !== absGlobal && path.resolve(tb.path) !== projPath) {
        layers.push({ kind: 'team', label: `team:${tb.name}`, teamName: tb.name, path: tb.path, boost: LAYER_BOOST.team });
      }
    }
    layers.push({ kind: 'global', label: 'global', teamName: null, path: absGlobal, boost: LAYER_BOOST.global });
    return layers;
  };

  const resolveLayerDir = (parsed, cwd) => {
    if (parsed.kind === 'project') {
      const projPath = findProjectBrain(cwd);
      if (!projPath) return { error: 'Không tìm thấy Project Brain (.brain/) từ cwd đã cung cấp.' };
      return { dir: projPath, label: 'project' };
    }
    if (parsed.kind === 'team') {
      const team = loadTeamBrains().find((t) => t.name === parsed.teamName);
      if (!team) return { error: `Không tìm thấy Team Brain: ${parsed.teamName}` };
      return { dir: team.path, label: `team:${team.name}` };
    }
    return { dir: absGlobal, label: 'global' };
  };

  // Khởi tạo sẵn global index để tương thích ngược với caller cũ (vd: h.index.close())
  const globalIndex = getIndex(absGlobal);

  return {
    index: globalIndex,
    closeAll,
    handleTool(name, args = {}) {
      if (name === 'recall') {
        const layers = getActiveLayers(args.cwd);
        const scope = args.scope || 'all';
        const filtered = scope === 'all' ? layers : layers.filter((l) => l.kind === scope);
        const multiLayer = layers.length > 1;

        if (!multiLayer) {
          globalIndex.maybeGitPull();
          return globalIndex.recall(args);
        }

        const combinedResults = [];
        const combinedAssociated = [];
        let globalHasHighOrLoop = false;
        let projectMatched = false;
        let anyNeedsReview = false;
        let anyContextCheck = false;

        for (const layer of filtered) {
          const idx = getIndex(layer.path);
          if (layer.kind === 'global') idx.maybeGitPull();
          const res = idx.recall(args);
          if (res.confidence === 'MISS') continue;

          if (layer.kind === 'project' && res.results.length > 0) projectMatched = true;
          if (res.confidence === 'AMBIGUOUS') anyContextCheck = true;

          for (const r of res.results) {
            if (layer.kind === 'global' && (r.loop_prone || r.severity === 'high' || r.severity === 'critical')) {
              globalHasHighOrLoop = true;
            }
            if (r.status === 'needs-review' || r.status === 'broken') anyNeedsReview = true;
            combinedResults.push({
              ...r,
              layer: layer.label,
              raw_score: r.score,
              score: Number((r.score + layer.boost).toFixed(2)),
              note_id: formatPrefixedId(layer.kind, layer.teamName, r.note_id, multiLayer),
            });
          }

          for (const a of res.associated || []) {
            combinedAssociated.push({
              ...a,
              layer: layer.label,
              note_id: formatPrefixedId(layer.kind, layer.teamName, a.note_id, multiLayer),
            });
          }
        }

        if (combinedResults.length === 0) {
          return {
            confidence: 'MISS',
            layers_checked: filtered.map((l) => l.label),
            message: 'Chưa có kinh nghiệm trong brain cho tình huống này. Không suy diễn từ note không liên quan.',
            results: [],
            associated: [],
          };
        }

        combinedResults.sort((a, b) => b.score - a.score);
        const top = combinedResults.slice(0, 3);
        const associated = combinedAssociated.slice(0, 3);

        const overrideWarning =
          projectMatched && globalHasHighOrLoop
            ? 'Project Brain đang ưu tiên ghi đè lên một rule/bug severity:high hoặc loop_prone từ Global Brain — hãy giải thích ngắn gọn lý do ghi đè với user.'
            : null;

        const closeSecond = top.length >= 2 && top[0].score - top[1].score <= top[0].score * 0.25;
        const confidence = overrideWarning || anyNeedsReview || anyContextCheck || closeSecond ? 'AMBIGUOUS' : 'HIGH';

        const response = {
          confidence,
          layers_checked: filtered.map((l) => l.label),
          results: top,
          associated,
        };
        if (overrideWarning) response.override_warning = overrideWarning;
        if (confidence === 'AMBIGUOUS') {
          response.action_required =
            overrideWarning ||
            'Có ≥ 2 ký ức gần nhau hoặc cần xác nhận Tầng 3 (Context) — kiểm tra works_when/fails_when và hỏi user trước khi áp dụng.';
        }
        return response;
      }

      if (name === 'inspect_detail') {
        const parsed = parseLayerPrefix(args.note_id);
        const resolved = resolveLayerDir(parsed, args.cwd);
        if (resolved.error) return { error: resolved.error };
        const target = path.resolve(resolved.dir, parsed.rel);
        if (!target.startsWith(path.resolve(resolved.dir)) || !fs.existsSync(target) || !fs.statSync(target).isFile()) {
          return { error: `Không có trong vault (${resolved.label}): ${parsed.rel}` };
        }
        const raw = fs.readFileSync(target, 'utf8');
        const content = args.section ? extractSection(raw, args.section) : raw;
        return { note_id: args.note_id, layer: resolved.label, content: content || '(Không tìm thấy section yêu cầu)' };
      }

      if (name === 'capture_draft') {
        const projPath = findProjectBrain(args.cwd);
        let chosenTarget = args.target;
        if (projPath && !chosenTarget) {
          return {
            blocked: true,
            error: `Phát hiện Project Brain (${projPath.replace(/\\/g, '/')}). Hãy chỉ định rõ target: "project" hoặc "global" trong capture_draft để tránh nhiễm chéo tri thức.`,
          };
        }
        if (!chosenTarget) chosenTarget = 'global';
        if (chosenTarget === 'project' && !projPath) {
          return {
            blocked: true,
            error: 'target="project" nhưng không tìm thấy thư mục .brain/ từ cwd. Chạy `brain-hub init-project` trước hoặc dùng target="global".',
          };
        }
        const destVault = chosenTarget === 'project' ? projPath : absGlobal;

        const combined = `${args.title || ''}\n${args.body || ''}\n${(args.cues || []).join(' ')}`;
        const secrets = checkSecrets(combined);
        if (secrets.length > 0) {
          return {
            blocked: true,
            error: `Từ chối ghi draft vì phát hiện dữ liệu nhạy cảm: ${secrets.join(', ')}. Hãy ẩn danh trước khi lưu.`,
          };
        }
        const draftsDir = path.join(destVault, 'raw', 'drafts');
        fs.mkdirSync(draftsDir, { recursive: true });
        const fileName = `${stampFile()}-${getHostTag()}-${sanitizeSlug(args.kind)}-${sanitizeSlug(args.title)}.md`;
        const relPath = `raw/drafts/${fileName}`;
        const cues = Array.isArray(args.cues) ? args.cues : [];
        const tags = Array.isArray(args.tags) ? args.tags : [args.kind];
        const related = Array.isArray(args.related_notes) ? args.related_notes : [];
        const today = new Date().toISOString().slice(0, 10);

        const md = [
          '---',
          `kind: "${args.kind}"`,
          'status: draft',
          `layer: "${chosenTarget}"`,
          `created: "${today}"`,
          `host: "${getHostTag()}"`,
          `tags: [${tags.map((t) => `"${t}"`).join(', ')}]`,
          `cues: [${cues.map((c) => `"${c}"`).join(', ')}]`,
          '---',
          '',
          `# ${args.title}`,
          '',
          args.body.trim(),
          '',
          ...(related.length ? ['## Liên kết liên quan', ...related.map((r) => `- [[${r.replace(/\.md$/, '')}]]`), ''] : []),
        ].join('\n');

        fs.writeFileSync(path.join(destVault, relPath), md, 'utf8');
        const gitRes = args.auto_push ? tryGitCommitPush(destVault, `oeb: draft ${args.kind}/${sanitizeSlug(args.title)}`) : null;
        return { ok: true, layer: chosenTarget, draft_path: relPath, status: 'draft', git: gitRes };
      }

      if (name === 'reinforce') {
        const parsed = parseLayerPrefix(args.note_id);
        const resolved = resolveLayerDir(parsed, args.cwd);
        if (resolved.error) return { error: resolved.error };
        const signalsDir = path.join(resolved.dir, 'raw', 'signals');
        fs.mkdirSync(signalsDir, { recursive: true });
        const fileName = `${stampFile()}-${getHostTag()}-${sanitizeSlug(parsed.rel)}.json`;
        const relPath = `raw/signals/${fileName}`;
        const payload = {
          note_id: parsed.rel,
          outcome: args.outcome,
          new_cue: args.new_cue || null,
          reason: args.reason || null,
          host: getHostTag(),
          ts: new Date().toISOString(),
        };
        fs.writeFileSync(path.join(resolved.dir, relPath), JSON.stringify(payload, null, 2) + '\n', 'utf8');
        const gitRes = args.auto_push ? tryGitCommitPush(resolved.dir, `oeb: reinforce ${args.outcome} ${parsed.rel}`) : null;
        return { ok: true, layer: resolved.label, signal_path: relPath, outcome: args.outcome, git: gitRes };
      }

      if (name === 'sync_status') {
        const layers = getActiveLayers(args.cwd);
        const layerStatus = (layer) => {
          const idx = getIndex(layer.path);
          const stats = idx.syncIndex();
          const draftsDir = path.join(layer.path, 'raw', 'drafts');
          const draftCount = fs.existsSync(draftsDir)
            ? fs.readdirSync(draftsDir).filter((f) => f.endsWith('.md')).length
            : 0;
          let gitStatus = 'not-git';
          if (fs.existsSync(path.join(layer.path, '.git'))) {
            try {
              gitStatus = execFileSync('git', ['-C', layer.path, 'status', '-sb'], { encoding: 'utf8', timeout: 4000 }).trim();
            } catch {
              gitStatus = 'git-error';
            }
          }
          return { layer: layer.label, vault: layer.path.replace(/\\/g, '/'), drafts_pending: draftCount, index: stats, git: gitStatus };
        };

        if (layers.length === 1) {
          return layerStatus(layers[0]);
        }
        return { layers: layers.map(layerStatus) };
      }

      return { error: `Unknown tool: ${name}` };
    },
  };
}

export function startMcpStdioServer(vaultPath) {
  const { closeAll, handleTool } = createOebHandlers(vaultPath);
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

  const send = (obj) => {
    process.stdout.write(JSON.stringify(obj) + '\n');
  };

  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let req;
    try {
      req = JSON.parse(trimmed);
    } catch {
      return;
    }

    const { id, method, params } = req;
    if (method === 'notifications/initialized') return;

    if (method === 'initialize') {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: (params && params.protocolVersion) || '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: SERVER_INFO,
        },
      });
      return;
    }

    if (method === 'tools/list') {
      send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
      return;
    }

    if (method === 'tools/call') {
      try {
        const res = handleTool(params && params.name, (params && params.arguments) || {});
        send({
          jsonrpc: '2.0',
          id,
          result: { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] },
        });
      } catch (err) {
        send({
          jsonrpc: '2.0',
          id,
          result: { isError: true, content: [{ type: 'text', text: String(err.message || err) }] },
        });
      }
      return;
    }

    if (id !== undefined) {
      send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
    }
  });

  rl.on('close', () => {
    closeAll();
  });
}
