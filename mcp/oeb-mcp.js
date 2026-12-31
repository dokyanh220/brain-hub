import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { execFileSync } from 'node:child_process';
import { OebIndex, checkSecrets, extractSection, getHostTag, sanitizeSlug } from './indexer.js';

const SERVER_INFO = { name: 'oeb-mcp', version: '2.3.0' };

const TOOLS = [
  {
    name: 'recall',
    description:
      'Gợi nhớ liên tưởng kiểu não người từ Second Brain (cues song ngữ Việt/Anh + SQLite FTS5 + 1-2 hop wikilink + trọng số kinh nghiệm + Confidence Gate HIGH/AMBIGUOUS/MISS). Gọi trước khi lên plan, ngay khi gặp lỗi, hoặc trước khi làm task lặp lại.',
    inputSchema: {
      type: 'object',
      properties: {
        topic: { type: 'string', description: 'Chủ đề, tình huống hoặc tên task' },
        tags: { type: 'array', items: { type: 'string' }, description: 'Tag lọc (vd: ["sqlite", "playbook"])' },
        error_signature: { type: 'string', description: 'Chuỗi lỗi đã chuẩn hóa (bỏ path/line/ID)' },
        context: { type: 'string', description: 'Ngữ cảnh hiện tại (stack, OS, đơn luồng/song song...)' },
        hops: { type: 'integer', description: 'Số hop wikilink (1 hoặc 2, mặc định 1)' },
      },
    },
  },
  {
    name: 'inspect_detail',
    description: 'Đọc chi tiết nội dung hoặc một section cụ thể của note đã được recall trả về.',
    inputSchema: {
      type: 'object',
      required: ['note_id'],
      properties: {
        note_id: { type: 'string', description: 'Đường dẫn tương đối trong vault (vd: wiki/bugs/sqlite-busy-parallel-tests.md)' },
        section: { type: 'string', description: 'Tên tiêu đề section cần trích (tùy chọn)' },
      },
    },
  },
  {
    name: 'capture_draft',
    description:
      'Ghi bài học/bug/decision/pattern/playbook mới thành 1 file riêng trong raw/drafts/ (status: draft, 0% Git conflict). Tự chặn secret/IP nội bộ.',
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
        auto_push: { type: 'boolean', description: 'Tự git commit & push nếu vault là Git repo (mặc định false)' },
      },
    },
  },
  {
    name: 'reinforce',
    description:
      'Củng cố ký ức sau khi áp dụng note/playbook: worked → tăng success_count + học new_cue; failed → tăng fail_count + hạ needs-review/broken. Ghi 1 file tín hiệu riêng trong raw/signals/ (0% Git conflict).',
    inputSchema: {
      type: 'object',
      required: ['note_id', 'outcome'],
      properties: {
        note_id: { type: 'string' },
        outcome: { type: 'string', enum: ['worked', 'failed'] },
        new_cue: { type: 'string', description: 'Cách diễn đạt/tín hiệu mới cần bổ sung (tùy chọn)' },
        reason: { type: 'string', description: 'Lý do ngắn gọn (tùy chọn)' },
        auto_push: { type: 'boolean' },
      },
    },
  },
  {
    name: 'sync_status',
    description: 'Kiểm tra trạng thái đồng bộ Git, số draft chờ duyệt trong raw/drafts/ và tình trạng chỉ mục FTS5.',
    inputSchema: { type: 'object', properties: {} },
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

export function createOebHandlers(vaultPath) {
  const absVault = path.resolve(vaultPath);
  const index = new OebIndex(absVault);

  return {
    index,
    handleTool(name, args = {}) {
      if (name === 'recall') {
        index.maybeGitPull();
        return index.recall(args);
      }

      if (name === 'inspect_detail') {
        const rel = String(args.note_id || '').replace(/\\/g, '/').replace(/^\/+/, '');
        const target = path.resolve(absVault, rel);
        if (!target.startsWith(absVault) || !fs.existsSync(target) || !fs.statSync(target).isFile()) {
          return { error: `Không có trong vault: ${rel}` };
        }
        const raw = fs.readFileSync(target, 'utf8');
        const content = args.section ? extractSection(raw, args.section) : raw;
        return { note_id: rel, content: content || '(Không tìm thấy section yêu cầu)' };
      }

      if (name === 'capture_draft') {
        const combined = `${args.title || ''}\n${args.body || ''}\n${(args.cues || []).join(' ')}`;
        const secrets = checkSecrets(combined);
        if (secrets.length > 0) {
          return {
            blocked: true,
            error: `Từ chối ghi draft vì phát hiện dữ liệu nhạy cảm: ${secrets.join(', ')}. Hãy ẩn danh trước khi lưu.`,
          };
        }
        const draftsDir = path.join(absVault, 'raw', 'drafts');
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

        fs.writeFileSync(path.join(absVault, relPath), md, 'utf8');
        const gitRes = args.auto_push ? tryGitCommitPush(absVault, `oeb: draft ${args.kind}/${sanitizeSlug(args.title)}`) : null;
        return { ok: true, draft_path: relPath, status: 'draft', git: gitRes };
      }

      if (name === 'reinforce') {
        const signalsDir = path.join(absVault, 'raw', 'signals');
        fs.mkdirSync(signalsDir, { recursive: true });
        const noteId = String(args.note_id || '').replace(/\\/g, '/');
        const fileName = `${stampFile()}-${getHostTag()}-${sanitizeSlug(noteId)}.json`;
        const relPath = `raw/signals/${fileName}`;
        const payload = {
          note_id: noteId,
          outcome: args.outcome,
          new_cue: args.new_cue || null,
          reason: args.reason || null,
          host: getHostTag(),
          ts: new Date().toISOString(),
        };
        fs.writeFileSync(path.join(absVault, relPath), JSON.stringify(payload, null, 2) + '\n', 'utf8');
        const gitRes = args.auto_push ? tryGitCommitPush(absVault, `oeb: reinforce ${args.outcome} ${noteId}`) : null;
        return { ok: true, signal_path: relPath, outcome: args.outcome, git: gitRes };
      }

      if (name === 'sync_status') {
        const stats = index.syncIndex();
        const draftsDir = path.join(absVault, 'raw', 'drafts');
        const draftCount = fs.existsSync(draftsDir)
          ? fs.readdirSync(draftsDir).filter((f) => f.endsWith('.md')).length
          : 0;
        let gitStatus = 'not-git';
        if (fs.existsSync(path.join(absVault, '.git'))) {
          try {
            gitStatus = execFileSync('git', ['-C', absVault, 'status', '-sb'], { encoding: 'utf8', timeout: 4000 }).trim();
          } catch {
            gitStatus = 'git-error';
          }
        }
        return { vault: absVault.replace(/\\/g, '/'), drafts_pending: draftCount, index: stats, git: gitStatus };
      }

      return { error: `Unknown tool: ${name}` };
    },
  };
}

export function startMcpStdioServer(vaultPath) {
  const { index, handleTool } = createOebHandlers(vaultPath);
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
    index.close();
  });
}
