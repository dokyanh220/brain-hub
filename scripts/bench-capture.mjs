#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

function getArg(flag, fallback = null) {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 && idx + 1 < process.argv.length ? process.argv[idx + 1] : fallback;
}

function readJson(p, fallback = {}) {
  try {
    return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '')) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(p, data) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

function parseActivitySlice(activityText) {
  const stats = {
    sessionStarts: 0,
    sessionStops: 0,
    autoRecalls: 0,
    autoRecallHigh: 0,
    autoRecallAmbiguous: 0,
    autoRecallNotes: 0,
    manualRecalls: 0,
    captures: 0,
    reinforces: 0,
  };
  for (const line of activityText.split(/\r?\n/)) {
    if (line.includes('**SESSION_START**')) stats.sessionStarts += 1;
    if (line.includes('**SESSION_STOP**')) stats.sessionStops += 1;
    if (line.includes('**RECALL**')) stats.manualRecalls += 1;
    if (line.includes('**CAPTURE**')) stats.captures += 1;
    if (line.includes('**REINFORCE**')) stats.reinforces += 1;
    const ar = line.match(/\*\*AUTO_RECALL\*\*\s+\((\w+)\)\s+\+(\d+)\s+note/);
    if (ar) {
      stats.autoRecalls += 1;
      stats.autoRecallNotes += Number(ar[2] || 0);
      if (ar[1] === 'HIGH') stats.autoRecallHigh += 1;
      else if (ar[1] === 'AMBIGUOUS') stats.autoRecallAmbiguous += 1;
    }
  }
  return stats;
}

function runTimedNode(args, stdinText) {
  const start = performance.now();
  const res = spawnSync(process.execPath, args, {
    input: stdinText,
    encoding: 'utf8',
    timeout: 15000,
    cwd: REPO_ROOT,
  });
  const ms = Math.round(performance.now() - start);
  const out = (res.stdout || '').trim();
  const estTokens = Math.ceil(out.length / 4);
  return { ms, chars: out.length, estTokens, status: res.status ?? -1, out };
}

function cmdStart() {
  const demoDir = path.resolve(getArg('--demo') || process.cwd());
  const vault = path.resolve(getArg('--vault') || process.env.VAULT_PATH || '');
  const model = getArg('--model', 'unknown');
  const quotaW = getArg('--quota-w');
  const quota5h = getArg('--quota-5h');
  const pkg = readJson(path.join(REPO_ROOT, 'package.json'), { version: 'unknown' });

  const actPath = path.join(vault, 'ACTIVITY.md');
  const activityOffset = fs.existsSync(actPath) ? fs.readFileSync(actPath, 'utf8').length : 0;

  const reportPath = path.join(demoDir, '.bench', 'report.json');
  const report = {
    version: pkg.version,
    model,
    demoDir,
    vault,
    startedAt: new Date().toISOString(),
    quotaStart: {
      weeklyPct: quotaW !== null ? Number(quotaW) : null,
      fiveHourPct: quota5h !== null ? Number(quota5h) : null,
    },
    activityOffset,
    micro: null,
    finishedAt: null,
    quotaEnd: null,
    quotaDelta: null,
    activityStats: null,
    smokePass: null,
  };
  writeJson(reportPath, report);
  console.log(`✅ Đã ghi mốc bắt đầu benchmark tại: ${reportPath}`);
}

function cmdMeasure() {
  const demoDir = path.resolve(getArg('--demo') || process.cwd());
  const vault = path.resolve(getArg('--vault') || process.env.VAULT_PATH || '');
  const reportPath = path.join(demoDir, '.bench', 'report.json');
  const report = readJson(reportPath, { demoDir, vault });

  const cases = [
    {
      name: 'on_session_start',
      file: path.join(REPO_ROOT, 'hooks', 'on_session_start.js'),
      stdin: JSON.stringify({ conversationId: 'bench-v26', cwd: demoDir }),
    },
    {
      name: 'on_prompt (HIT)',
      file: path.join(REPO_ROOT, 'hooks', 'on_prompt.js'),
      stdin: JSON.stringify({
        conversationId: 'bench-v26',
        invocationNum: 0,
        lastUserInput: 'server port policy disk usage demo-system-monitor',
        cwd: demoDir,
      }),
    },
    {
      name: 'on_prompt (MISS)',
      file: path.join(REPO_ROOT, 'hooks', 'on_prompt.js'),
      stdin: JSON.stringify({
        conversationId: 'bench-v26-miss',
        invocationNum: 0,
        lastUserInput: 'cong thuc nau pho bo truyen thong ha noi',
        cwd: demoDir,
      }),
    },
    {
      name: 'on_prompt (skip i=1)',
      file: path.join(REPO_ROOT, 'hooks', 'on_prompt.js'),
      stdin: JSON.stringify({
        conversationId: 'bench-v26',
        invocationNum: 1,
        lastUserInput: 'server port policy disk usage demo-system-monitor',
        cwd: demoDir,
      }),
    },
    {
      name: 'on_pre_edit (no-oeb)',
      file: path.join(REPO_ROOT, 'hooks', 'on_pre_edit.js'),
      stdin: JSON.stringify({
        conversationId: 'bench-v26',
        lastUserInput: '[no-oeb] fix typo',
        tool_name: 'edit_file',
        cwd: demoDir,
      }),
    },
    {
      name: 'on_stop (clean)',
      file: path.join(REPO_ROOT, 'hooks', 'on_stop.js'),
      stdin: JSON.stringify({ conversationId: 'bench-v26-clean', cwd: demoDir }),
    },
  ];

  const micro = [];
  for (const c of cases) {
    const r = runTimedNode([c.file, '--vault', vault, '--pkg', REPO_ROOT], c.stdin);
    micro.push({ name: c.name, ms: r.ms, chars: r.chars, estTokens: r.estTokens, status: r.status });
    console.log(
      `${c.name.padEnd(22)} | ${String(r.ms).padStart(5)} ms | ${String(r.chars).padStart(5)} chars | ~${String(r.estTokens).padStart(4)} tok`,
    );
  }

  const mcpRes = runTimedNode(
    [path.join(REPO_ROOT, 'bin', 'brain-hub.js'), 'mcp', '--vault', vault],
    JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name: 'recall',
        arguments: { topic: 'server port policy disk usage', cwd: demoDir },
      },
    }) + '\n',
  );
  micro.push({
    name: 'oeb-mcp/recall (cold)',
    ms: mcpRes.ms,
    chars: mcpRes.chars,
    estTokens: mcpRes.estTokens,
    status: mcpRes.status,
  });
  console.log(
    `${'oeb-mcp/recall (cold)'.padEnd(22)} | ${String(mcpRes.ms).padStart(5)} ms | ${String(mcpRes.chars).padStart(5)} chars | ~${String(mcpRes.estTokens).padStart(4)} tok`,
  );

  report.micro = micro;
  writeJson(reportPath, report);
}

function cmdFinish() {
  const demoDir = path.resolve(getArg('--demo') || process.cwd());
  const reportPath = path.join(demoDir, '.bench', 'report.json');
  const report = readJson(reportPath, null);
  if (!report) throw new Error(`Không tìm thấy ${reportPath} — hãy chạy lệnh 'start' trước.`);

  const vault = path.resolve(getArg('--vault') || report.vault || process.env.VAULT_PATH || '');
  const quotaW = getArg('--quota-w');
  const quota5h = getArg('--quota-5h');
  const smokePass = getArg('--smoke-pass', 'false') === 'true';
  const outMd = getArg('--out');

  const actPath = path.join(vault, 'ACTIVITY.md');
  const fullText = fs.existsSync(actPath) ? fs.readFileSync(actPath, 'utf8') : '';
  const slice = fullText.slice(Number(report.activityOffset || 0));
  const activityStats = parseActivitySlice(slice);

  report.finishedAt = new Date().toISOString();
  report.quotaEnd = {
    weeklyPct: quotaW !== null ? Number(quotaW) : null,
    fiveHourPct: quota5h !== null ? Number(quota5h) : null,
  };
  report.quotaDelta = {
    weeklyPct:
      report.quotaStart?.weeklyPct !== null && report.quotaEnd.weeklyPct !== null
        ? Number((report.quotaEnd.weeklyPct - report.quotaStart.weeklyPct).toFixed(2))
        : null,
    fiveHourPct:
      report.quotaStart?.fiveHourPct !== null && report.quotaEnd.fiveHourPct !== null
        ? Number((report.quotaEnd.fiveHourPct - report.quotaStart.fiveHourPct).toFixed(2))
        : null,
  };
  report.activityStats = activityStats;
  report.smokePass = smokePass;
  writeJson(reportPath, report);

  const microRows = (report.micro || [])
    .map((m) => `| \`${m.name}\` | **${m.ms} ms** | ${m.chars} chars | ~${m.estTokens} tok |`)
    .join('\n');

  const md = [
    `# Benchmark Report — OEB v${report.version}`,
    '',
    `- **Thời gian:** \`${report.startedAt}\` → \`${report.finishedAt}\``,
    `- **Model:** ${report.model}`,
    `- **Demo dir:** \`${report.demoDir}\``,
    `- **Quota tuần:** ${report.quotaStart?.weeklyPct ?? '?'}% → ${report.quotaEnd?.weeklyPct ?? '?'}% (Δ ${report.quotaDelta?.weeklyPct ?? '?'}%)`,
    `- **Quota 5h:** ${report.quotaStart?.fiveHourPct ?? '?'}% → ${report.quotaEnd?.fiveHourPct ?? '?'}% (Δ ${report.quotaDelta?.fiveHourPct ?? '?'}%)`,
    `- **Smoke test sản phẩm cuối:** ${smokePass ? '✅ PASS (0 lỗi)' : '❌ FAIL'}`,
    '',
    '## Thống kê `ACTIVITY.md` trong phiên',
    '',
    `- SESSION_START: **${activityStats.sessionStarts}** | SESSION_STOP: **${activityStats.sessionStops}**`,
    `- AUTO_RECALL: **${activityStats.autoRecalls}** (HIGH: ${activityStats.autoRecallHigh}, AMBIGUOUS: ${activityStats.autoRecallAmbiguous}) · tổng note bơm: **${activityStats.autoRecallNotes}**`,
    `- Manual RECALL: **${activityStats.manualRecalls}** | CAPTURE: **${activityStats.captures}** | REINFORCE: **${activityStats.reinforces}**`,
    '',
    '## Micro-Benchmark (Latency & Estimated Tokens)',
    '',
    '| Thành phần | Latency | Output | Est. Token |',
    '| :--- | ---: | ---: | ---: |',
    microRows || '| (chưa chạy measure) | — | — | — |',
    '',
  ].join('\n');

  if (outMd) {
    fs.mkdirSync(path.dirname(path.resolve(outMd)), { recursive: true });
    fs.writeFileSync(path.resolve(outMd), md, 'utf8');
    console.log(`✅ Đã xuất báo cáo Markdown: ${path.resolve(outMd)}`);
  } else {
    console.log(md);
  }
}

const cmd = process.argv[2];
if (cmd === 'start') cmdStart();
else if (cmd === 'measure') cmdMeasure();
else if (cmd === 'finish') cmdFinish();
else {
  console.error('Usage: node scripts/bench-capture.mjs <start|measure|finish> [options]');
  process.exit(1);
}
