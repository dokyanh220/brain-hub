import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { OebIndex } from '../mcp/indexer.js';
import { createOebHandlers } from '../mcp/oeb-mcp.js';
import { writeVaultGitignore } from '../lib/fsutil.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const EXAMPLE_VAULT = path.join(ROOT, 'examples', 'url-shortener');

function mkTemp(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name);
    const d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

const cleanupDirs = [];
try {
  // 1. FTS5 + Incremental Index + Auto-gen INDEX.md khi thiếu (fresh clone)
  const v1 = mkTemp('oeb-t1-');
  cleanupDirs.push(v1);
  copyDir(EXAMPLE_VAULT, v1);
  fs.unlinkSync(path.join(v1, 'INDEX.md')); // giả lập máy clone mới bị gitignore INDEX.md

  const idx = new OebIndex(v1);
  const s1 = idx.syncIndex();
  assert.equal(s1.engine, 'node:sqlite-fts5', 'Phải dùng node:sqlite FTS5 trên Node 24');
  assert.ok(s1.indexed >= 10, `Expected >=10 indexed, got ${s1.indexed}`);
  assert.ok(fs.existsSync(path.join(v1, 'INDEX.md')), 'syncIndex phải tự sinh INDEX.md khi thiếu');
  const s2 = idx.syncIndex();
  assert.equal(s2.indexed, 0, 'Lần sync thứ 2 phải bỏ qua toàn bộ file chưa đổi');
  assert.equal(s2.skipped, s1.total);

  const idxGen = idx.regenerateIndex();
  assert.ok(idxGen.lines <= 300 && idxGen.total >= 10);
  assert.ok(fs.readFileSync(path.join(v1, 'INDEX.md'), 'utf8').includes('wiki/bugs/sqlite-busy-parallel-tests.md'));
  console.log('✅ Test 1 PASS: FTS5 incremental index & auto-regen missing INDEX.md');

  // 2. Associative Recall & Confidence Gate (Vietnamese cue -> English bug, AMBIGUOUS, MISS)
  const rAmbig = idx.recall({ topic: 'khóa DB khi chạy test', error_signature: 'SQLITE_BUSY' });
  assert.equal(rAmbig.confidence, 'AMBIGUOUS', `Expected AMBIGUOUS, got ${rAmbig.confidence}`);
  assert.ok(rAmbig.results.some((r) => r.note_id.includes('sqlite-lock-unclosed-transaction')));
  assert.ok(rAmbig.results.some((r) => r.note_id.includes('sqlite-busy-parallel-tests')));

  const rMiss = idx.recall({ topic: 'kubernetes helm chart ingress controller' });
  assert.equal(rMiss.confidence, 'MISS', `Expected MISS, got ${rMiss.confidence}`);
  assert.equal(rMiss.results.length, 0);
  idx.close();
  console.log('✅ Test 2 PASS: Associative Recall (cues Việt→Anh, AMBIGUOUS, MISS)');

  // 3. Secret Guard + capture_draft + reinforce
  const h = createOebHandlers(v1);
  const blockedToken = h.handleTool('capture_draft', {
    kind: 'lesson',
    title: 'Leak test',
    body: 'Token la ghp_1234567890abcdef1234567890abcdef1234',
  });
  assert.equal(blockedToken.blocked, true, 'Phải chặn GitHub token');

  const blockedIp = h.handleTool('capture_draft', {
    kind: 'lesson',
    title: 'Internal IP test',
    body: 'Server noi bo tai 192.168.1.50',
  });
  assert.equal(blockedIp.blocked, true, 'Phải chặn IP nội bộ');

  const okDraft = h.handleTool('capture_draft', {
    kind: 'lesson',
    title: 'Tranh loi khoa DB khi test',
    cues: ['khóa bảng', 'sqlite lock'],
    body: 'Luon dat busy_timeout va ROLLBACK trong catch.',
    tags: ['sqlite', 'lesson'],
  });
  assert.equal(okDraft.ok, true);
  assert.ok(fs.existsSync(path.join(v1, okDraft.draft_path)));

  // Reinforce failed -> needs-review; reinforce worked + new_cue -> recalls new_cue
  h.handleTool('reinforce', {
    note_id: 'wiki/playbooks/node-sqlite-tdd-setup.md',
    outcome: 'failed',
    reason: 'Thử nghiệm hạ trạng thái',
  });
  const afterFail = h.handleTool('recall', { topic: 'khởi tạo SQLite TDD', tags: ['playbook'] });
  const pb = afterFail.results.find((r) => r.note_id === 'wiki/playbooks/node-sqlite-tdd-setup.md');
  assert.ok(pb && pb.status === 'needs-review', `Expected needs-review, got ${pb && pb.status}`);

  h.handleTool('reinforce', {
    note_id: 'wiki/decisions/sqlite-for-small-services.md',
    outcome: 'worked',
    new_cue: 'dich vu nho don node sieu gon',
  });
  const afterCue = h.handleTool('recall', { topic: 'dich vu nho don node sieu gon' });
  assert.ok(
    afterCue.results.some((r) => r.note_id === 'wiki/decisions/sqlite-for-small-services.md'),
    'Phải gợi nhớ được qua new_cue vừa học từ reinforce',
  );
  h.index.close();
  console.log('✅ Test 3 PASS: Secret guard, capture_draft, reinforce (needs-review + new_cue)');

  // 4. 2-Clone Git Conflict Simulation (Windows home <-> Debian work)
  const gitRoot = mkTemp('oeb-git-');
  cleanupDirs.push(gitRoot);
  const bare = path.join(gitRoot, 'remote.git');
  const home = path.join(gitRoot, 'home');
  const work = path.join(gitRoot, 'work');

  execFileSync('git', ['init', '--bare', bare], { stdio: 'pipe' });
  execFileSync('git', ['clone', bare, home], { stdio: 'pipe' });
  execFileSync('git', ['-C', home, 'config', 'user.email', 'test@local'], { stdio: 'pipe' });
  execFileSync('git', ['-C', home, 'config', 'user.name', 'Home'], { stdio: 'pipe' });
  copyDir(EXAMPLE_VAULT, home);
  writeVaultGitignore(home);
  execFileSync('git', ['-C', home, 'add', '.'], { stdio: 'pipe' });
  execFileSync('git', ['-C', home, 'commit', '-m', 'init vault'], { stdio: 'pipe' });
  execFileSync('git', ['-C', home, 'push', '-u', 'origin', 'HEAD'], { stdio: 'pipe' });

  execFileSync('git', ['clone', bare, work], { stdio: 'pipe' });
  execFileSync('git', ['-C', work, 'config', 'user.email', 'test@local'], { stdio: 'pipe' });
  execFileSync('git', ['-C', work, 'config', 'user.name', 'Work'], { stdio: 'pipe' });

  // Both machines concurrently capture drafts + reinforce + rebuild local cache.sqlite & INDEX.md
  const hHome = createOebHandlers(home);
  const hWork = createOebHandlers(work);
  hHome.handleTool('capture_draft', { kind: 'lesson', title: 'Home discovery', body: 'From home', auto_push: true });
  hHome.index.regenerateIndex();
  hWork.handleTool('capture_draft', { kind: 'lesson', title: 'Work discovery', body: 'From work', auto_push: false });
  hWork.handleTool('reinforce', { note_id: 'wiki/tech/sqlite-wal.md', outcome: 'worked', new_cue: 'wal ssd', auto_push: false });
  hWork.index.regenerateIndex();

  execFileSync('git', ['-C', work, 'add', 'raw/drafts', 'raw/signals'], { stdio: 'pipe' });
  execFileSync('git', ['-C', work, 'commit', '-m', 'work draft + signal'], { stdio: 'pipe' });
  execFileSync('git', ['-C', work, 'pull', '--rebase', '--autostash'], { stdio: 'pipe' });
  execFileSync('git', ['-C', work, 'push'], { stdio: 'pipe' });
  execFileSync('git', ['-C', home, 'pull', '--rebase', '--autostash'], { stdio: 'pipe' });

  const homeDrafts = fs.readdirSync(path.join(home, 'raw', 'drafts')).filter((f) => f.endsWith('.md'));
  const workDrafts = fs.readdirSync(path.join(work, 'raw', 'drafts')).filter((f) => f.endsWith('.md'));
  assert.equal(homeDrafts.length, 2, 'Home phải thấy đủ cả 2 draft sau sync');
  assert.equal(workDrafts.length, 2, 'Work phải thấy đủ cả 2 draft sau sync');
  hHome.index.close();
  hWork.index.close();
  console.log('✅ Test 4 PASS: 2-Clone Git sync song song — 0 merge conflict');

  // 5. JSON-RPC 2.0 Stdio Smoke Test via CLI `brain-hub mcp`
  const rpcInput = [
    JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } }),
    JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
    JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
    JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'sync_status', arguments: {} } }),
  ].join('\n') + '\n';

  const res = spawnSync(process.execPath, [path.join(ROOT, 'bin', 'brain-hub.js'), 'mcp', '--vault', v1], {
    input: rpcInput,
    encoding: 'utf8',
    timeout: 8000,
  });
  assert.equal(res.status, 0, `MCP stdio exited with ${res.status}: ${res.stderr}`);
  const outLines = res.stdout.trim().split(/\r?\n/).map((l) => JSON.parse(l));
  assert.equal(outLines.length, 3);
  assert.equal(outLines[0].result.serverInfo.name, 'oeb-mcp');
  assert.equal(outLines[1].result.tools.length, 5, 'Phải có đúng 5 tool');
  const statusPayload = JSON.parse(outLines[2].result.content[0].text);
  assert.ok(statusPayload.index.total >= 10);
  console.log('✅ Test 5 PASS: JSON-RPC 2.0 stdio smoke test (5 tools, exit 0)');

  // 6. Hard Gate (on_pre_edit.js deny -> [no-oeb] bypass -> on_edit.js recall unlock -> allow)
  const fakeHome = mkTemp('oeb-hg-home-');
  cleanupDirs.push(fakeHome);
  fs.mkdirSync(path.join(fakeHome, '.gemini', 'config'), { recursive: true });
  fs.writeFileSync(
    path.join(fakeHome, '.gemini', 'config', 'mcp_config.json'),
    JSON.stringify({ mcpServers: { 'oeb-mcp': { command: 'node', args: [] } } }),
    'utf8',
  );
  const envWithFakeHome = { ...process.env, USERPROFILE: fakeHome, HOME: fakeHome };
  const preScript = path.join(ROOT, 'hooks', 'on_pre_edit.js');
  const postScript = path.join(ROOT, 'hooks', 'on_edit.js');

  const runHook = (script, payload) => {
    const r = spawnSync(process.execPath, [script, '--vault', v1], {
      input: JSON.stringify(payload),
      encoding: 'utf8',
      env: envWithFakeHome,
      timeout: 5000,
    });
    assert.equal(r.status, 0, `${script} failed: ${r.stderr}`);
    return JSON.parse(r.stdout.trim());
  };

  const denied = runHook(preScript, {
    conversationId: 'conv-hg-1',
    lastUserInput: 'Fix SQLite lock bug',
    toolCall: { name: 'write_file', args: { Path: path.join(fakeHome, 'app.py') } },
  });
  assert.equal(denied.decision, 'deny', 'Phải chặn write_file khi chưa gọi oeb-mcp/recall');
  assert.ok(denied.reason.includes('OEB HARD GATE'));

  const bypassed = runHook(preScript, {
    conversationId: 'conv-hg-1',
    lastUserInput: 'Sửa nhanh typo [no-oeb]',
    toolCall: { name: 'write_file', args: { Path: path.join(fakeHome, 'app.py') } },
  });
  assert.equal(bypassed.decision, 'allow', 'Phải cho qua khi có [no-oeb]');

  runHook(postScript, {
    conversationId: 'conv-hg-1',
    toolCall: {
      name: 'call_mcp_tool',
      args: { ServerName: 'oeb-mcp', ToolName: 'recall', Arguments: { topic: 'sqlite lock' } },
    },
  });
  assert.ok(
    fs.readFileSync(path.join(v1, 'ACTIVITY.md'), 'utf8').includes('**RECALL** (oeb-mcp:recall)'),
    'ACTIVITY.md phải ghi nhận oeb-mcp:recall',
  );

  const unlocked = runHook(preScript, {
    conversationId: 'conv-hg-1',
    lastUserInput: 'Fix SQLite lock bug',
    toolCall: { name: 'write_file', args: { Path: path.join(fakeHome, 'app.py') } },
  });
  assert.equal(unlocked.decision, 'allow', 'Phải mở khóa sau khi đã gọi oeb-mcp/recall');
  console.log('✅ Test 6 PASS: OEB Hard Gate (deny → [no-oeb] bypass → recall unlock → allow)');

  // 7. Layered Brain Router (project > global, override_warning, prefixed note_id, capture_draft target guard)
  const tempRepo = mkTemp('oeb-proj-');
  cleanupDirs.push(tempRepo);
  const initProj = spawnSync(process.execPath, [path.join(ROOT, 'bin', 'brain-hub.js'), 'init-project', tempRepo], {
    encoding: 'utf8',
    timeout: 5000,
  });
  assert.equal(initProj.status, 0, `init-project failed: ${initProj.stderr}`);
  const projDecision = path.join(tempRepo, '.brain', 'wiki', 'decisions', 'no-wal-on-nfs.md');
  fs.writeFileSync(
    projDecision,
    [
      '---',
      'tags: [database, sqlite, decision]',
      'cues: ["SQLITE_BUSY", "WAL", "NFS"]',
      'status: verified',
      'updated: "2026-12-31"',
      '---',
      '',
      '# Cấm WAL trên NFS cho dự án này',
      '',
      '## Root cause',
      'Repo chạy trên ổ mạng NFS nên cấm dùng WAL, dùng DELETE journal mode.',
      '',
    ].join('\n'),
    'utf8',
  );

  const hl = createOebHandlers(v1);
  const layeredRecall = hl.handleTool('recall', {
    topic: 'SQLITE_BUSY WAL',
    error_signature: 'SQLITE_BUSY',
    cwd: tempRepo,
  });
  assert.ok(layeredRecall.results.length >= 2 && layeredRecall.results.length <= 3, 'Phải gộp top-3');
  assert.ok(
    layeredRecall.results[0].note_id.startsWith('project:'),
    `Kết quả #1 phải thuộc project:, nhận được ${layeredRecall.results[0].note_id}`,
  );
  assert.ok(
    layeredRecall.results.some((r) => r.note_id.startsWith('global:')),
    'Phải có kèm kết quả global:',
  );
  assert.ok(layeredRecall.override_warning, 'Phải phát sinh override_warning khi ghi đè rule high/loop_prone của Global');

  const projDetail = hl.handleTool('inspect_detail', {
    note_id: 'project:wiki/decisions/no-wal-on-nfs.md',
    cwd: tempRepo,
  });
  assert.ok(projDetail.content.includes('DELETE journal mode'), 'inspect_detail phải đọc đúng Project Brain');

  const missingTarget = hl.handleTool('capture_draft', {
    kind: 'lesson',
    title: 'Missing target test',
    body: 'Body text',
    cwd: tempRepo,
  });
  assert.equal(missingTarget.blocked, true, 'Phải chặn capture_draft thiếu target khi repo có .brain/');

  const draftProj = hl.handleTool('capture_draft', {
    kind: 'decision',
    title: 'Project only hack',
    body: 'Chi dung trong repo nay',
    cwd: tempRepo,
    target: 'project',
  });
  assert.equal(draftProj.ok, true);
  assert.equal(draftProj.layer, 'project');
  assert.ok(fs.existsSync(path.join(tempRepo, '.brain', draftProj.draft_path)));

  const draftGlob = hl.handleTool('capture_draft', {
    kind: 'lesson',
    title: 'Global reusable lesson',
    body: 'Dung chung nhieu du an',
    cwd: tempRepo,
    target: 'global',
  });
  assert.equal(draftGlob.ok, true);
  assert.equal(draftGlob.layer, 'global');
  assert.ok(fs.existsSync(path.join(v1, draftGlob.draft_path)));

  const reinfProj = hl.handleTool('reinforce', {
    note_id: 'project:wiki/decisions/no-wal-on-nfs.md',
    outcome: 'worked',
    cwd: tempRepo,
  });
  assert.equal(reinfProj.ok, true);
  assert.equal(reinfProj.layer, 'project');
  assert.ok(fs.existsSync(path.join(tempRepo, '.brain', reinfProj.signal_path)));

  const statusLayered = hl.handleTool('sync_status', { cwd: tempRepo });
  assert.ok(Array.isArray(statusLayered.layers) && statusLayered.layers.length >= 2);
  hl.closeAll();
  console.log('✅ Test 7 PASS: Layered Brain (project > global, override_warning, prefixed IDs, target guard)');

  // 8. Auto-Recall Harness (PreInvocation topic-shift + dedupe + invocationNum gate) & Clean Stop Hook
  const promptScript = path.join(ROOT, 'hooks', 'on_prompt.js');
  const stopScript = path.join(ROOT, 'hooks', 'on_stop.js');
  const runPrompt = (payload) => {
    const r = spawnSync(process.execPath, [promptScript, '--vault', v1, '--pkg', ROOT], {
      input: JSON.stringify(payload),
      encoding: 'utf8',
      env: envWithFakeHome,
      timeout: 5000,
    });
    assert.equal(r.status, 0, `on_prompt failed: ${r.stderr}`);
    return JSON.parse(r.stdout.trim());
  };

  // Turn 1: unrelated topic -> MISS -> {} (0 token)
  const pMiss = runPrompt({ conversationId: 'conv-tr', invocationNum: 0, lastUserInput: 'Sửa file .pkt Packet Tracer' });
  assert.deepEqual(pMiss, {}, 'Chủ đề chưa có trong brain phải trả {}');

  // Turn 2: topic shift to SQLite lock -> auto-injects top matching notes!
  const pShift = runPrompt({
    conversationId: 'conv-tr',
    invocationNum: 0,
    lastUserInput: 'khóa DB khi chạy test song song SQLITE_BUSY',
  });
  assert.ok(Array.isArray(pShift.injectSteps) && pShift.injectSteps.length === 1, 'Phải tự inject khi đổi chủ đề');
  const msgText = pShift.injectSteps[0].systemMessage.systemMessage;
  assert.ok(msgText.includes('OEB AUTO-RECALL') && msgText.includes('sqlite-busy-parallel-tests'));

  // Turn 3: same topic again -> deduped -> {}
  const pDup = runPrompt({
    conversationId: 'conv-tr',
    invocationNum: 0,
    lastUserInput: 'khóa DB khi chạy test song song SQLITE_BUSY',
  });
  assert.deepEqual(pDup, {}, 'Phải dedupe note đã bơm trong cùng conversationId');

  // Turn 4: mid-tool-loop invocationNum=1 -> skipped immediately
  const pMid = runPrompt({
    conversationId: 'conv-tr-2',
    invocationNum: 1,
    lastUserInput: 'khóa DB khi chạy test song song SQLITE_BUSY',
  });
  assert.deepEqual(pMid, {}, 'Không chạy ở invocationNum !== 0');

  // Clean on_stop: reset recent_edited_files first, then 2 calls with no open bug & no edits produce 0 SESSION_STOP spam
  const hsPath = path.join(v1, '.agent', 'hook-state.json');
  const hsObj = JSON.parse(fs.readFileSync(hsPath, 'utf8'));
  hsObj.recent_edited_files = {};
  fs.writeFileSync(hsPath, JSON.stringify(hsObj, null, 2), 'utf8');
  const actBefore = fs.readFileSync(path.join(v1, 'ACTIVITY.md'), 'utf8');
  const stopCountBefore = (actBefore.match(/\*\*SESSION_STOP\*\*/g) || []).length;
  const sessionsDir = path.join(v1, '.agent', 'sessions');
  const sessBefore = fs.existsSync(sessionsDir) ? fs.readdirSync(sessionsDir).length : 0;
  for (let i = 0; i < 2; i += 1) {
    const rs = spawnSync(process.execPath, [stopScript, '--vault', v1], {
      input: JSON.stringify({ conversationId: 'conv-tr' }),
      encoding: 'utf8',
      env: envWithFakeHome,
      timeout: 5000,
    });
    assert.equal(rs.status, 0);
  }
  const actAfter = fs.readFileSync(path.join(v1, 'ACTIVITY.md'), 'utf8');
  const stopCountAfter = (actAfter.match(/\*\*SESSION_STOP\*\*/g) || []).length;
  const sessAfter = fs.existsSync(sessionsDir) ? fs.readdirSync(sessionsDir).length : 0;
  assert.equal(stopCountAfter, stopCountBefore, 'Không spam SESSION_STOP khi không có thay đổi');
  assert.equal(sessAfter, sessBefore, 'Không tạo file session mới khi current_bug đang trống');
  console.log('✅ Test 8 PASS: Auto-Recall topic-shift + dedupe + clean on_stop (0 spam)');

  // --- Test 9: v2.6 improvements (stopword MISS gate, SESSION_STOP ws=, git pull cache, bench-capture) ---
  const hV26 = createOebHandlers(v1);
  try {
    const loose = hV26.handleTool('recall', { topic: 'windows test server cpu port config demo' });
    assert.equal(loose.confidence, 'MISS', 'Truy vấn toàn từ chung/stopword phải trả MISS ở v2.6');
    const gitPull1 = hV26.index.maybeGitPull(60000);
    assert.equal(gitPull1.skipped, true, 'Vault tạm không có .git → skip');
  } finally {
    hV26.closeAll();
  }

  // on_stop logs ws=<basename(cwd)> when cwd is outside vault, and counts per-conversation touched files
  const fakeWs = path.join(os.tmpdir(), `demo-ws-${Date.now()}`);
  fs.mkdirSync(fakeWs, { recursive: true });
  cleanupDirs.push(fakeWs);
  const hsV26 = JSON.parse(fs.readFileSync(hsPath, 'utf8'));
  hsV26.recent_edited_files = { 'old-file-1.md': 3, 'old-file-2.md': 1 };
  hsV26.session_edited_files = { 'conv-v26': { 'src/metrics.js': 1 } };
  fs.writeFileSync(hsPath, JSON.stringify(hsV26, null, 2), 'utf8');
  const rsWs = spawnSync(process.execPath, [stopScript, '--vault', v1], {
    input: JSON.stringify({ conversationId: 'conv-v26', cwd: fakeWs }),
    encoding: 'utf8',
    env: envWithFakeHome,
    timeout: 5000,
  });
  assert.equal(rsWs.status, 0);
  const actV26 = fs.readFileSync(path.join(v1, 'ACTIVITY.md'), 'utf8');
  assert.ok(actV26.includes(`ws=\`${path.basename(fakeWs)}\``), 'SESSION_STOP phải ghi đúng ws= khi khác vault');
  assert.ok(actV26.includes('touched=1'), 'SESSION_STOP phải đếm touched theo conversationId thay vì cộng dồn');

  // Smoke test scripts/bench-capture.mjs start -> finish
  const benchScript = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', 'scripts', 'bench-capture.mjs');
  const bStart = spawnSync(
    process.execPath,
    [benchScript, 'start', '--demo', fakeWs, '--vault', v1, '--model', 'Gemini Helium', '--quota-w', '46', '--quota-5h', '85'],
    { encoding: 'utf8' },
  );
  assert.equal(bStart.status, 0);
  fs.appendFileSync(path.join(v1, 'ACTIVITY.md'), '- `10:00:00` **AUTO_RECALL** (HIGH) +1 note: `wiki/a.md`\n');
  const outMd = path.join(fakeWs, 'report.md');
  const bFinish = spawnSync(
    process.execPath,
    [benchScript, 'finish', '--demo', fakeWs, '--vault', v1, '--quota-w', '44', '--quota-5h', '83', '--smoke-pass', 'true', '--out', outMd],
    { encoding: 'utf8' },
  );
  assert.equal(bFinish.status, 0);
  const repJson = JSON.parse(fs.readFileSync(path.join(fakeWs, '.bench', 'report.json'), 'utf8'));
  assert.equal(repJson.quotaDelta.weeklyPct, -2);
  assert.equal(repJson.quotaDelta.fiveHourPct, -2);
  assert.equal(repJson.activityStats.autoRecalls, 1);
  assert.equal(repJson.smokePass, true);
  assert.ok(fs.existsSync(outMd));
  console.log('✅ Test 9 PASS: v2.6 strict MISS gate + SESSION_STOP ws/touched + bench-capture');

  console.log('\n🎉 ALL 9 OEB v2.6 AUTOMATED TESTS PASSED!');
} finally {
  for (const d of cleanupDirs) {
    try {
      fs.rmSync(d, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
}
