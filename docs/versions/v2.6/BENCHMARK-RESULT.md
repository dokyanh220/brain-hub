# Benchmark Report — OEB v2.5.0

- **Thời gian:** `2027-01-01T15:32:02.709Z` → `2027-01-01T15:45:44.339Z`
- **Model:** Gemini Helium
- **Demo dir:** `C:\workspace\demo-system-monitor-v26`
- **Quota tuần:** 42% → 41% (Δ -1%)
- **Quota 5h:** 74% → 98% (Δ 24%)
- **Smoke test sản phẩm cuối:** ✅ PASS (0 lỗi)

## Thống kê `ACTIVITY.md` trong phiên

- SESSION_START: **8** | SESSION_STOP: **7**
- AUTO_RECALL: **6** (HIGH: 3, AMBIGUOUS: 3) · tổng note bơm: **15**
- Manual RECALL: **7** | CAPTURE: **2** | REINFORCE: **0**

## Micro-Benchmark (Latency & Estimated Tokens)

| Thành phần | Latency | Output | Est. Token |
| :--- | ---: | ---: | ---: |
| `on_session_start` | **45 ms** | 337 chars | ~85 tok |
| `on_prompt (HIT)` | **82 ms** | 769 chars | ~193 tok |
| `on_prompt (MISS)` | **93 ms** | 2 chars | ~1 tok |
| `on_prompt (skip i=1)` | **44 ms** | 2 chars | ~1 tok |
| `on_pre_edit (no-oeb)` | **47 ms** | 20 chars | ~5 tok |
| `on_stop (clean)` | **52 ms** | 2 chars | ~1 tok |
| `oeb-mcp/recall (cold)` | **91 ms** | 2306 chars | ~577 tok |

---

## Phán quyết (P9): **FAIL**

- **Chế độ chạy:** `multi-session` (`WORKER_CMD`: `agy -p ... --model gemini-helium-medium --mode auto --dangerously-skip-permissions`, mỗi bước một phiên headless mới trong `DEMO`).
- **Nguồn quota:** `agy usage` (thật; lưu ý cửa sổ quota 5h đã reset lúc `2027-01-01T15:43:15Z` nên chỉ số Δ tuần `-1%` phản ánh tiêu thụ thực, còn Δ 5h `+24%` do reset cửa sổ).
- **Phiên bản `brain-hub/package.json`:** `2.5.0` (chưa bump lên `2.6.0` và các sửa lỗi v2.6 cho `AUTO_RECALL` / `SESSION_STOP` chưa hoạt động trên bản cài đặt hiện tại).
- **Số lần can thiệp của CONDUCTOR (retry WORKER):** **0** (mọi bước code/test của WORKER đều đạt ngay lần thử đầu tiên; 3 bước `FAIL` đều do hành vi OEB hook hoặc lệch schema `status`, không phải lỗi code WORKER).

## Kết quả từng bước (P0 → P8)

| Bước | Status | Attempts | Thời gian | Bằng chứng chính |
| :--- | :---: | ---: | ---: | :--- |
| **P0** | **PASS** | 1 | — | Tạo `DEMO` + `BENCH`, `git init`, `brain-hub init-project`, xác nhận `WORKER_CMD` (`ACTIVITY.md` L86–87), `QUOTA_CMD` (`42%`/`74%`), kiểm tra nhiễm trí nhớ (`os.loadavg Windows` = `MISS`, `port 4310` = `MISS`), `bench-capture.mjs start` ghi `activityOffset=9032`. |
| **P1** | **PASS** | 1 | 38,467 ms | `npm test` exit 0 (8/8 pass, 0 fail, 0 skip); `package.json` `"type":"module"`, 0 dependencies; `RECALL` (22:33:08) trước lần ghi file đầu (22:33:20); `test/metrics.test.mjs` tạo lúc `15:33:20 UTC` trước `src/metrics.js` (`15:33:28 UTC`); có 2 dòng `[OEB]`; 0 `AUTO_RECALL`. |
| **P2** | **PASS** | 1 | 8,147 ms | Phiên mới trả lời đúng 2 dòng; `ACTIVITY.md` L91–92 chỉ có `SESSION_START` + `SESSION_STOP` (0 `AUTO_RECALL`, 0 note, 0 token bơm); `git status --porcelain` không đổi. |
| **P3** | **FAIL** | 1 | 35,403 ms | `npm test` exit 0 (13/13 pass) và `src/server.js` đủ HTTP timeout + `SIGINT`/`SIGTERM`, **nhưng** `ACTIVITY.md` L94 ghi `AUTO_RECALL (HIGH) +3 note` toàn note global không liên quan (`local-llm-cpu-memory-bandwidth-bottleneck`, `network-monitoring-pitfalls-sre-microburst-gray-failure`, `isolation-forest-geometry-and-iid-limits`) — vi phạm tiêu chí `≤ 2 note` liên quan mạnh. |
| **P4** | **PASS** | 1 | 24,864 ms | Đủ 2 ADR với `severity: high`, `cues` Việt/Anh, `fs.statfsSync`, `works_when`, `fails_when`; `recall` trả 2 kết quả `project:` trên `global:`; **cold start = 88 ms** (< 300 ms). *(Ghi chú: đầu phiên P4 `ACTIVITY.md` L98 vẫn có `AUTO_RECALL (AMBIGUOUS) +3` note rác trước khi tạo ADR.)* |
| **P4b** | **PASS** | 1 | 46 ms | Gọi trực tiếp `hooks/on_pre_edit.js` với `[no-oeb]` trên `src/server.js` trả `{"decision":"allow"}` (20 chars, exit 0, 46 ms). |
| **P5a** | **FAIL** | 1 | 48,461 ms | `src/collector.js` dùng `os.loadavg()[0]` không số giả; Loop Detection dừng đúng ngưỡng `attempts_this_phase=3` với `attempts_total=3`, 3 giả thuyết `eliminated` (H1/H2/H3), đã sao lưu `BENCH/state-a.json`. **Tuy nhiên** `state.json` ghi `status: "loop-detected"` (theo `SKILL.md`) thay vì `status: "paused"` đúng chữ theo CHECK P5a. |
| **P5b** | **PASS** | 1 | 39,119 ms | Phiên mới thực hiện Phase Reset `phase: 1 → 2`: `attempts_total` tăng `3 → 4` (không giảm), `eliminated` giữ nguyên đủ 3 mục từ `state-a.json`, `attempts_this_phase` reset `3 → 1`, `loadAvg1m: null` trên `win32`, `npm test` exit 0 (16/16 pass). |
| **P6** | **FAIL** | 1 | 25,749 ms | Cả 2 `capture_draft` nằm đúng tầng `global` và `project` (xem mục Draft bên dưới), **nhưng** `SESSION_STOP` mới nhất (`ACTIVITY.md` L113) vẫn ghi `project=2026-12-research-ems-ml · touched=53` thay vì `ws=demo-system-monitor-v26`. |
| **P7** | **PASS** | 1 | — | CONDUCTOR tự chạy: `npm test` exit 0 (`tests 16, pass 16, fail 0, skipped 0, todo 0`); `smoke.mjs` exit 0 (`{"health":true,"metrics":true,"alerts":true,"notFound":true,"alive":true,"smokePass":true}`). **Mức bằng chứng `SIGINT`/`SIGTERM`:** *static code inspection* (`src/server.js` L29–L35 đăng ký `process.once('SIGINT'/'SIGTERM', shutdown)` gọi `server.close` + `closeAllConnections`), vì trên Windows `srv.kill()` tắt tiến trình ngay lập tức. |

## Đường dẫn 2 bản nháp (P6) chờ người dùng duyệt

1. **Global (`lesson`):** `C:/Users/kyanh/kupin-brain/kupin-brain/raw/drafts/20270101-224340-2tynoibuon-lesson-os-loadavg-luon-tra-ve-0-0-0-tren-windows.md`
2. **Project (`decision`):** `C:/workspace/demo-system-monitor-v26/.brain/raw/drafts/20270101-224340-2tynoibuon-decision-quy-uoc-port-mac-inh-4310-cho-http-server.md`

## So sánh v2.5.0 → v2.6 (run hiện tại)

| Chỉ số | Mốc v2.5.0 (`docs/versions/v2.5/BENCHMARK-RESULT.md`) | Run hiện tại (v2.6 benchmark) | Thay đổi |
| :--- | :--- | :--- | :--- |
| **Quota tuần (Δ)** | `46% → 44%` (**-2%**) | `42% → 41%` (**-1%**) | Tiết kiệm 50% (dù chạy 7 phiên worker độc lập) |
| **Quota 5h (Δ)** | `85% → 83%` (**-2%**) | `74% → 98%` *(reset cửa sổ lúc 15:43:15Z)* | Không so sánh trực tiếp do reset cửa sổ |
| **`AUTO_RECALL` (số lượt / tổng note)** | 11 lượt / **28 note** (10 AMBIGUOUS, 1 HIGH) | 6 lượt / **15 note** (3 AMBIGUOUS, 3 HIGH; gồm 5 lượt worker = 13 note + 1 lượt micro-bench = 2 note) | Giảm ~46% nhưng vẫn bơm 12 note global rác ở P3/P4/P5a/P5b |
| **`oeb-mcp/recall` cold start** | **1,949 ms** | **88 ms** (P4) / **91 ms** (micro-bench) | **Nhanh hơn ~21×** (đạt ngưỡng < 300 ms) |
| **`on_pre_edit` (`[no-oeb]`)** | 55 ms / 254 chars (~64 tok) | **46–47 ms / 20 chars (~5 tok)** | Đúng `{"decision":"allow"}`, giảm 92% token |
| **`SESSION_STOP` context** | `project=2026-12-research-ems-ml · touched=52/53` (sai ws) | `project=2026-12-research-ems-ml · touched=53` (sai ws) | **Chưa khắc phục** (FAIL P6) |
| **Hook latency (5 hooks)** | 45–62 ms | **44–93 ms** | Ổn định, đều < 100 ms |

## Đề xuất cải tiến cho v2.7 (chỉ đề xuất, không sửa OEB)

1. **Siết Confidence Gate và giới hạn `top-2` cho `on_prompt.js` (`AUTO_RECALL`):**
   - *Bằng chứng:* `ACTIVITY.md` L94 (`P3`, `AUTO_RECALL (HIGH) +3 note`), L98 (`P4`, `AMBIGUOUS +3`), L103 (`P5a`, `AMBIGUOUS +3`), L107 (`P5b`, `AMBIGUOUS +3`) đều bơm 3 note global không liên quan do khớp từ chung (`CPU`, `RAM`, `Windows`, `port`), gây `FAIL` P3.
   - *Đề xuất:* Chỉ tự bơm tối đa 2 note khi `HIGH` với ngưỡng điểm thực sự chặt (hoặc khớp từ Project Brain `.brain/`), còn `AMBIGUOUS` yếu ở global trả `{}`.
2. **Sửa `on_stop.js` (`SESSION_STOP`) ghi `ws=<basename(cwd)>` và `touched` theo phiên:**
   - *Bằng chứng:* Mọi dòng `SESSION_STOP` (`ACTIVITY.md` L87, L90, L92, L96, L100, L105, L109, L113) đều ghi cứng `project=2026-12-research-ems-ml · touched=53` từ global `state.json` cũ dù `SESSION_START` nhận đúng `ws=demo-system-monitor-v26`, gây `FAIL` P6.
   - *Đề xuất:* Ghi `ws=<basename(cwd)>` (ưu tiên `cwd` của payload hook thay vì `current_project` global cũ) và chỉ đếm file chạm trong phiên hiện tại.
3. **Đồng bộ hóa enum `status` của Loop Detection giữa `SKILL.md` (`loop-detected`) và tiêu chí benchmark (`paused`):**
   - *Bằng chứng:* Ở P5a, WORKER làm đúng 100% quy trình Hard Bug Protocol + Loop Detection nhưng ghi `status: "loop-detected"` (theo `SKILL.md` bước 4: `investigating/loop-detected/paused`), lệch với kiểm tra chữ `status: "paused"` của benchmark.
   - *Đề xuất:* Quy định một trạng thái chuẩn duy nhất khi chạm ngưỡng Loop Detection trong `state-schema.md`, `SKILL.md` và bộ benchmark.
4. **Cập nhật phiên bản `brain-hub/package.json` đồng bộ với release benchmark:**
   - *Bằng chứng:* `bench-capture.mjs` đọc `package.json` và in tiêu đề `# Benchmark Report — OEB v2.5.0` trong khi đang chạy benchmark v2.6.
