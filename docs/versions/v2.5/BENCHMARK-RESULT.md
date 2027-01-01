# Kết Quả Baseline — OEB v2.5.0 (+ `brain-hub update`)

- **Ngày test:** `2027-01-01` (`21:53` → `22:05`, ~12 phút)
- **Môi trường:** Windows / PowerShell / Model: **Gemini Helium**
- **Project demo:** `C:\Users\kyanh\OneDrive\Desktop\system-monitor`
- **Quota tiêu thụ:** tuần `46% → 44%` (**-2%**) | 5h `85% → 83%` (**-2%**)

---

## 1. Số liệu Micro-Benchmark (Token & Hiệu năng)

| Thành phần | Thời gian (ms) | Kích thước output | Ước lượng token | Ngưỡng v2.5 | Đạt? |
| :--- | ---: | ---: | ---: | :--- | :---: |
| `on_session_start` | **62 ms** | 368 chars | ~92 tok | < 300 ms | ✅ |
| `on_prompt` (HIT/MISS — *cwd chưa có `.brain/`*) | **45 ms** | 2 chars (`{}`) | ~1 tok | < 150 ms / 0 tok | ✅ |
| `on_prompt` (skip `invocationNum=1`) | **48 ms** | 2 chars (`{}`) | ~1 tok | < 150 ms / 0 tok | ✅ |
| `on_pre_edit` (`[no-oeb]`) | **55 ms** | 254 chars | ~64 tok | < 150 ms | ⚠️ xem mục 3 |
| `on_stop` (clean) | **50 ms** | 2 chars (`{}`) | ~1 tok | < 300 ms | ✅ |
| `oeb-mcp/recall` (cold start, Layered Brain) | **1,949 ms** | — | — | (chưa đặt ngưỡng) | ⚠️ chậm lần đầu |

> Ghi chú: khi chạy snippet PowerShell, `cwd` truyền vào là `C:/workspace/demo-system-monitor` (không trùng đường dẫn sản phẩm thật `C:\Users\kyanh\OneDrive\Desktop\system-monitor`), nên `on_prompt` trong micro-bench không quét `.brain/` của `system-monitor`.

---

## 2. Đánh giá hành vi từ `ACTIVITY.md` (12 phút, 2 phiên)

| Hạng mục | Bằng chứng log | Đánh giá |
| :--- | :--- | :---: |
| **SessionStart** | `21:53:08` & `22:03:22` ghi đúng `ws=system-monitor · pending=0` | ✅ Tốt |
| **Manual `oeb-mcp:recall`** | Agent tự gọi 4 lần (`21:53:19`, `21:57:54`, `22:01:50`, `22:03:30`) đúng thời điểm trước khi code/check | ✅ Tốt |
| **Layered Brain (`project > global`)** | `22:01:46`, `22:01:50`, `22:05:05`: `project:wiki/decisions/server-port-policy.md` & `disk-usage-strategy.md` đứng **trên** `global:` | ✅ Tốt |
| **`capture_draft` tách tầng** | `22:05:21`: lưu đủ 2 draft riêng (`os.loadavg()` + quy ước port `4310`) | ✅ Tốt |
| **Hook latency** | Tất cả 5 hook **45–62 ms** (nhanh hơn ngưỡng 3–6×) | ✅ Xuất sắc |
| **Độ chính xác `AUTO_RECALL` (`PreInvocation`)** | **11 lần** kích hoạt trong 12 phút → bơm tổng **28 note** (10 `AMBIGUOUS`, 1 `HIGH`), đa số **không liên quan** (`isolation-forest`, `rust-tokenizers`, `fake-llm-provider`, `llm-readonly-allowlist` bị gán `HIGH` nhầm!) | ❌ **Cần siết ngưỡng (v2.6)** |
| **`SESSION_STOP` context** | Ghi `project=2026-12-research-ems-ml · touched=52/53` dù đang làm ở `ws=system-monitor` | ⚠️ Bug/nhiễu |
| **`on_pre_edit` `[no-oeb]`** | Trả về **254 chars (~64 tok)** thay vì `{}`/ngắn gọn — cần kiểm tra xem có bị chặn nhầm do payload thiếu `prompt` hoặc trả message dài | ⚠️ Cần kiểm tra |
| **`oeb-mcp/recall` cold start** | **1,949 ms** (~2s) — nên đo tách thời gian init SQLite vs `git pull` auto-sync | ⚠️ Có thể tối ưu |

---

## 3. Hành động cải tiến đề xuất cho phiên bản sau (v2.6)

1. **Siết Confidence Gate cho `AUTO_RECALL` (`on_prompt.js`):**
   - Hiện tại mọi lượt đều khớp từ chung (`windows`, `cpu`, `memory`, `port`, `test`, `config`) → gây nhiễu **28 note / 11 lượt** và tốn token oan.
   - Đề xuất: tăng ngưỡng điểm tối thiểu cho `PreInvocation` auto-recall (hoặc **chỉ tự bơm khi `HIGH` / có cue trùng mạnh**, còn `AMBIGUOUS` yếu thì trả `{}`), và giới hạn tối đa **top-2** thay vì top-3.
2. **Sửa `SESSION_STOP` đọc `ws=` theo phiên:** không lấy cứng `current_project` cũ (`2026-12-research-ems-ml`) khi đang ở workspace khác (`system-monitor`), và chỉ đếm `touched` trong phiên hiện tại.
3. **Sửa snippet micro-bench cho `on_pre_edit.js`:** trong code thật (`hooks/on_pre_edit.js` dòng 66), hook đọc field `lastUserInput` (không phải `prompt`), nên test snippet trước đã bị trả JSON **deny** 254 chars thay vì `{"decision":"allow"}` (~20 chars). Đã sửa lại trong `docs/BENCHMARK-SYSTEM-MONITOR.md`.
4. **Tối ưu cold start `oeb-mcp/recall` (1,949 ms):** tách thời gian `git pull` (nền / async) khỏi đường găng truy vấn SQLite FTS5 đầu tiên.
5. **Chỉnh lại snippet micro-benchmark** cho trỏ đúng đường dẫn thật `C:/Users/kyanh/OneDrive/Desktop/system-monitor` ở các lần đo tiếp theo.
