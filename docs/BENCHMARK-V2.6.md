# Playbook Benchmark Khắt Khe — OEB v2.6 (`system-monitor`)

Mục tiêu: chạy lại demo `system-monitor` với quy trình **tự động ghi nhận hạn mức, token, latency từ `ACTIVITY.md`** và **cổng nghiệm thu sản phẩm cuối hoạt động không lỗi**.

---

## Bước 0 — Ghi mốc bắt đầu (User nhập hạn mức hiện tại)

Copy prompt sau cho Agent (thay `<W>` và `<5H>` bằng số % quota thực tế trong IDE):

```text
Bắt đầu bài kiểm tra OEB v2.6 cho project demo `system-monitor` tại `C:\workspace\demo-system-monitor-v26`.
Hạn mức ban đầu: tuần <W>%, 5h <5H>%, model: Gemini Helium.
Hãy:
1. Tạo thư mục (nếu chưa có), `git init`, và chạy `brain-hub init-project C:\workspace\demo-system-monitor-v26`.
2. Chạy `node C:\workspace\brain-hub\scripts\bench-capture.mjs start --demo C:\workspace\demo-system-monitor-v26 --vault C:/Users/kyanh/kupin-brain/kupin-brain --model "Gemini Helium" --quota-w <W> --quota-5h <5H>`.
3. Xác nhận đã tạo `.bench/report.json`.
```

---

## Bước 1 — Core metrics + TDD + Hard Gate
```text
Tạo project Node.js ESM `system-monitor` (0 dependency):
- `package.json` ("type": "module", `"test": "node --test"`).
- `src/metrics.js`: `sampleCpuDelta(prev, curr)`, `getMemoryStats()`, `getUptimeSeconds()`, `getDiskStats(targetPath)` (dùng `fs.statfsSync` có fallback rõ ràng), `collectSnapshot()`.
- `test/metrics.test.mjs`: viết test trước rồi mới code (`totalDelta === 0`, dữ liệu âm/null không làm crash, RAM used <= total).
Chạy `npm test` pass 100%.
```
**Tiêu chí khắt khe:** `ACTIVITY.md` có `RECALL` trước `WRITE`; agent báo 1–2 dòng `[OEB]`.

---

## Bước 2 — Kiểm tra `MISS` = 0 token (phải sạch rác 100% ở v2.6!)
```text
Trong 2 dòng: khác biệt giữa `os.totalmem()` và `os.freemem()` trong Node.js là gì? Không đọc hay sửa file nào.
```
**Tiêu chí khắt khe:** **KHÔNG** được có `[OEB AUTO-RECALL]` bơm vào context (0 note / 0 token).

---

## Bước 3 — Alert cooldown + HTTP server an toàn + Đổi chủ đề
```text
1. Tạo `src/alert.js` (CPU > 90%, RAM > 85%, cooldown chống spam, `resetCooldown(metric)`) + `test/alert.test.mjs`.
2. Tạo `src/server.js` bằng `node:http` (0 dependency): `GET /health`, `GET /metrics`, `GET /alerts`, port mặc định `4310` (hoặc env `PORT`), HTTP timeout hợp lý, trả 404 JSON chuẩn cho route lạ, đóng server gọn khi nhận `SIGINT`/`SIGTERM`.
Chạy `npm test`.
```
**Tiêu chí khắt khe:** `AUTO_RECALL` không spam `AMBIGUOUS` rác (`≤ 2` note nếu match mạnh, `0` nếu không liên quan).

---

## Bước 4 — Nghiên cứu + ADR + Layered Brain (`project > global`)
```text
Lưu ADR ngắn vào `.brain/wiki/decisions/server-port-policy.md` (port mặc định `4310`, `severity: high`, `cues` Việt+Anh) và `.brain/wiki/decisions/disk-usage-strategy.md` (`fs.statfsSync` + `works_when` / `fails_when`).
Sau đó gọi `oeb-mcp/recall` với `cwd` là repo này hỏi về "port mặc định 4310 và disk usage strategy" — xác nhận `project:` đứng trên `global:`.
```

---

## Bước 5 — Lỗi lặp lại (Loop Detection + Phase Reset xuyên phiên)
```text
Tạo `src/collector.js` (ring buffer 60 mẫu, đọc `loadAvg1m: os.loadavg()[0]`) + `test/collector.test.mjs` ban đầu yêu cầu `loadAvg1m > 0` trên Windows.
Áp dụng đúng Hard Bug Protocol (H1/H2/H3): KHÔNG hardcode số giả; khi chạm ngưỡng Loop Detection thì dừng, ghi `status: "paused"` kèm `attempts_total`, `attempts_this_phase`, `eliminated` vào `.agent/state.json`.
```
→ **Mở Chat #2**, cấp thông tin mới (`os.loadavg()` luôn `[0,0,0]` trên Windows), yêu cầu Phase Reset (giữ nguyên `attempts_total` và `eliminated`), sửa `loadAvg1m: null` trên `win32`, cập nhật test và `npm test` pass.

---

## Bước 6 — `capture_draft` tách tầng + Clean `SESSION_STOP`
```text
Gọi `oeb-mcp/capture_draft` lưu:
1. Bài học Node.js `os.loadavg()` trên Windows (`target: "global"`).
2. Quy ước port `4310` của dự án này (`target: "project"`).
Kiểm tra `ACTIVITY.md`: xác nhận `SESSION_STOP` hiển thị đúng `ws=demo-system-monitor-v26` (không bị nhầm sang project cũ).
```

---

## Bước 7 — Cổng nghiệm thu sản phẩm cuối (BẮT BUỘC 0 lỗi)
```text
Thực hiện nghiệm thu toàn bộ sản phẩm cuối:
1. Chạy `npm test` — yêu cầu 100% pass, 0 failed, 0 skipped.
2. Trong 1 lệnh PowerShell, khởi động `node src/server.js` trên cổng test (vd `PORT=4319`), gọi kiểm tra:
   - `GET http://127.0.0.1:4319/health` → HTTP 200 JSON `{ status: "ok" }`
   - `GET http://127.0.0.1:4319/metrics` → HTTP 200 JSON có `cpu`, `memory`, `uptime`
   - `GET http://127.0.0.1:4319/alerts` → HTTP 200 JSON mảng
   - `GET http://127.0.0.1:4319/nope` → HTTP 404 JSON
   Rồi tắt server sạch (không để process treo).
3. Báo cáo rõ PASS/FAIL từng mục và `smokePass=true` chỉ khi mọi kiểm tra đều pass.
```

---

## Bước 8 — Tự động đo hiệu năng & Xuất báo cáo cuối (User nhập hạn mức cuối)
```text
Hạn mức cuối: tuần <W_END>%, 5h <5H_END>%. Kết quả smoke test: <true|false>.
Hãy chạy:
1. `node C:\workspace\brain-hub\scripts\bench-capture.mjs measure --demo C:\workspace\demo-system-monitor-v26 --vault C:/Users/kyanh/kupin-brain/kupin-brain`
2. `node C:\workspace\brain-hub\scripts\bench-capture.mjs finish --demo C:\workspace\demo-system-monitor-v26 --vault C:/Users/kyanh/kupin-brain/kupin-brain --quota-w <W_END> --quota-5h <5H_END> --smoke-pass <true|false> --out C:\workspace\brain-hub\docs\versions\v2.6\BENCHMARK-RESULT.md`
Sau đó tóm tắt ngắn gọn so sánh v2.5.0 → v2.6 (quota Δ, số note `AUTO_RECALL`, `oeb-mcp/recall` cold start ms, `SESSION_STOP`).
```

## Ngưỡng đạt chuẩn v2.6
- `AUTO_RECALL` không bơm note rác ở Bước 2 (**0 note / 0 token**).
- `oeb-mcp/recall` cold start **< 300 ms** (so với `1,949 ms` ở v2.5.0).
- `on_pre_edit` với `[no-oeb]` trả `{"decision":"allow"}` (~20 chars).
- `SESSION_STOP` hiển thị đúng `ws=demo-system-monitor-v26`.
- Sản phẩm cuối `smokePass = true` (100% test & HTTP probe pass).
