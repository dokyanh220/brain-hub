# Hàng đợi đề xuất có kiểm soát (`PENDING QUEUE` — 7 file)

> Mục tiêu: agent **tự động ghi chép** ứng viên ngay khi phát hiện, nhưng **KHÔNG tự phán xét** ghi vào `wiki/` khi chưa có người dùng duyệt.

## 1. Cấu trúc thư mục `.agent/pending/`

```text
.agent/pending/
├── lessons.jsonl          # Ứng viên bài học → wiki/lessons/
├── decisions.jsonl        # Ứng viên quyết định tái sử dụng → wiki/decisions/
├── patterns.jsonl         # Ứng viên mẫu thiết kế → wiki/patterns/
├── bugs.jsonl             # Bug record 5 giai đoạn → wiki/bugs/ (+ _bug-index, _bug-context-map)
├── loops.jsonl            # Loop record khi chạm ngưỡng Loop Detection
├── self-corrections.jsonl # Ghi nhận 4 loại sửa sai suy luận
├── conflicts.jsonl        # Xung đột tri thức → wiki/_conflicts.md (chờ user chốt)
└── _index.md              # Tóm tắt sinh tự động (≤ 20 dòng), hook sở hữu
```

## 2. Quy tắc append-only & bất biến

- **Cấm xóa dòng cũ. Cấm sửa dòng cũ.**
- Mỗi dòng trong `*.jsonl` là một đối tượng JSON độc lập, định danh bằng `id`.
- **Tiền tố `id`:** `L-` (lesson), `D-` (decision), `P-` (pattern), `bug-YYYYMMDD-NNN` (bug), `loop-YYYYMMDD-NNN` (loop), `sc-YYYYMMDD-NNN` (self-correction), `C-` (conflict).
- **Trạng thái đặc thù của `bugs.jsonl`:** cho phép đi qua `investigating` → `resolved` (append dòng mới cùng `id`), vẫn hiển thị trong `_index.md` cho tới khi user chốt `approved` hoặc `rejected`.
- **Khóa bất biến:** một khi `id` đã có `approved` hoặc `rejected`, mọi dòng xuất hiện sau cùng `id` đều bị **bỏ qua**.

### Ví dụ ứng viên + dòng duyệt

```json
{"id":"L-20261222-01","ts":"2026-12-22T10:15:00Z","status":"pending","title":"Luôn đặt busy_timeout cho SQLite","summary":"Chạy test song song trên cùng file DB gây SQLITE_BUSY nếu busy_timeout=0.","evidence":["[[projects/2026-12-url-shortener/journal]]"],"project":"projects/2026-12-url-shortener","tags":["sqlite","testing","lesson"]}
{"id":"L-20261222-01","ts":"2026-12-23T08:00:00Z","status":"approved","decided_by":"user","target":"wiki/lessons/sqlite-busy-timeout.md","reason":"Áp dụng cho mọi dự án Node+SQLite."}
```

## 3. Hỏi user cuối phiên (Bước 19) & Duyệt đầu phiên sau (Bước 5)

### A. Hỏi user cuối phiên (đề xuất ghi nhận)
Sau khi hoàn thành task (hoặc pause), nếu phiên có ứng viên (`bugs`, `loops`, `lessons`, `decisions`, `patterns`, `self-corrections`) → hỏi cụ thể theo format:

```text
📝 Phiên này có N đề xuất ghi vào brain:

[1] <loại>: <tiêu đề>
    - <tóm tắt 2-3 dòng: đã thử gì, kết quả, fix>
    - Loop: <có/không, loại gì>
    → Ghi vào: pending/<file>.jsonl

[2] <loại>: <tiêu đề>
    - <tóm tắt>
    → Ghi vào: pending/<file>.jsonl

Duyệt cái nào? (1 / 2 / all / none / xem chi tiết)
```

- `1` / `2` / `all` → append các mục được chọn vào `.agent/pending/<file>.jsonl`.
- `none` → ghi với `status: "rejected"` (không đưa vào wiki).
- `xem chi tiết` → trình bày đầy đủ record trước khi hỏi lại.
- `auto` (nếu user muốn) → tự append tất cả không hỏi lại.
- Không trả lời → mặc định append tất cả (tránh mất dữ liệu) và nhắc duyệt đầu phiên sau.
- Không có ứng viên → không hỏi, chỉ ghi `journal.md`.

### B. Duyệt đầu phiên sau (Bước 3 & 5)
1. Agent đọc `.agent/pending/_index.md` (≤ 20 dòng).
2. Nếu có mục chưa chốt → **STOP** và hỏi user:
   ```text
   Có N đề xuất chờ duyệt:
   [1] lessons: <title> — <1 dòng>
   [2] bugs: <title> — <1 dòng>
   Duyệt cái nào? (số / all / none)
   ```
3. **Duyệt (`approved`):** tạo/cập nhật file đích trong `wiki/` (với `bug` thì tạo `wiki/bugs/<slug>.md` + cập nhật `_bug-index.md` + `_bug-context-map.md`), cập nhật `INDEX.md`, rồi append dòng `approved`.
4. **Từ chối (`rejected`):** append dòng `rejected` kèm `reason`. Không xóa dòng cũ.
5. Cuối phiên hook `on_stop.js` tái tạo `_index.md` (hoặc chạy tay `brain-hub pending reindex`).
