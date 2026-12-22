# Quy ước ghi chép tri thức (ADR, Lessons, Pattern, GLOSSARY)

> Mục tiêu: mỗi loại tri thức có **một nơi duy nhất làm gốc**, tránh nhân đôi nội dung gây lệch phiên bản.

## 1. Bảng phân vai

| Loại | Nơi lưu gốc (full content) | Nơi tham chiếu |
| :--- | :--- | :--- |
| ADR dự án | `projects/<slug>/decisions.md` (append `ADR-001`, `ADR-002`…) | Khi tái sử dụng được → promote sang `wiki/decisions/<slug>.md` |
| Quyết định tái sử dụng | `wiki/decisions/<slug>.md` (qua `.agent/pending/decisions.jsonl` chờ duyệt) | Link ngược về ADR gốc `[[projects/<slug>/decisions#ADR-001]]` |
| Bài học (`lesson`) | `wiki/lessons/<slug>.md` (qua `.agent/pending/lessons.jsonl` chờ duyệt) | `projects/<slug>/lessons.md` chỉ giữ danh sách `[[link]]` + 1 dòng ngữ cảnh |
| Mẫu thiết kế (`pattern`) | `wiki/patterns/<slug>.md` (qua `.agent/pending/patterns.jsonl` chờ duyệt) | Các dự án dùng nó link tới từ `journal.md` hoặc `decisions.md` |
| Thuật ngữ dự án | `projects/<slug>/GLOSSARY.md` | Bảng thuật ngữ chuẩn hóa tên biến, API và trao đổi với user |
| Xung đột | `wiki/_conflicts.md` (ứng viên mới qua `.agent/pending/conflicts.jsonl`) | Mọi note liên quan trỏ về mã `C-XXX` |

## 2. ADR — `projects/<slug>/decisions.md`

- Đánh số tăng dần trong từng dự án: `ADR-001`, `ADR-002`, …
- **Không xóa** ADR cũ. Nếu thay thế quyết định cũ, đổi `Trạng thái:` của ADR cũ thành `Superseded by ADR-00X` và tạo ADR mới.
- **Trạng thái hợp lệ:** `Proposed` | `Accepted` | `Superseded`.
- **Các mục tối thiểu:** Bối cảnh, Quyết định, Các phương án đã xét, Hệ quả (tốt / đánh đổi), Ngày, Liên kết `[[...]]`.
- **Tiêu chí promote sang `wiki/decisions/`** (đạt ít nhất 1):
  - Quyết định có thể áp dụng cho ≥ 2 dự án khác.
  - Chọn công nghệ/kiến trúc cốt lõi (DB, auth, queue, convention).
  - Rút ra được nguyên tắc rõ ràng thay vì chỉ là chi tiết một lần.
- Khi promote: **append ứng viên** vào `.agent/pending/decisions.jsonl` (trỏ `evidence` tới `[[projects/<slug>/decisions#ADR-00X]]`). Chỉ sau khi người dùng duyệt mới tạo `wiki/decisions/<slug>.md`, cập nhật `INDEX.md`, và thêm dòng `Promoted: [[wiki/decisions/<slug>]]` ngay dưới tiêu đề ADR gốc.

## 3. Lessons — `pending/lessons.jsonl` → `wiki/lessons/<slug>.md`

- Khi phát hiện bài học mới: **append NGAY** vào `.agent/pending/lessons.jsonl` (không ghi thẳng vào `wiki/lessons/` khi chưa có duyệt).
- Sau khi người dùng duyệt: tạo **1 file riêng** trong `wiki/lessons/` (đặt tên kebab-case mô tả vấn đề, ví dụ `sqlite-busy-timeout.md`), cập nhật `INDEX.md` và thêm 1 dòng link vào `projects/<slug>/lessons.md`.
- Nội dung ngắn (20–60 dòng): Triệu chứng / Bối cảnh → Nguyên nhân gốc → Cách xử lý & phòng tránh → Kiểm chứng (test hoặc bước xác nhận) → Liên kết `[[...]]`.
- Trong `projects/<slug>/lessons.md` **không chép lại** nội dung bài học; chỉ ghi 1 dòng:
  ```markdown
  - [[wiki/lessons/sqlite-busy-timeout]] — Gặp lỗi `SQLITE_BUSY` khi chạy test song song trên cùng file DB.
  ```
- Cập nhật `INDEX.md` ngay khi tạo file mới trong `wiki/lessons/`.

## 4. Pattern — `wiki/patterns/<slug>.md`

- Chỉ tạo khi mẫu đã được dùng thực tế (tối thiểu 1 dự án chạy qua test) và có khả năng lặp lại ở dự án khác.
- Cấu trúc theo `templates/wiki-note.md`, nêu rõ: **Khi nào dùng**, **Khi nào KHÔNG dùng**, **Cấu trúc/mã giả ngắn**, **Ví dụ thật trong vault** (`[[projects/...]]`).

## 5. Ngôn ngữ chung — `projects/<slug>/GLOSSARY.md`

Dùng bảng 4 cột để agent, code và người dùng gọi cùng một tên:

| Thuật ngữ | Định nghĩa | Không gọi là | Ví dụ |
| :--- | :--- | :--- | :--- |
| `ShortCode` | Chuỗi base62 duy nhất đại diện cho một URL gốc | `hash`, `token`, `slug` | `"2aB"` |
| `TargetUrl` | URL đầy đủ (http/https) được chuyển hướng tới | `link`, `dest` | `"https://example.com/a"` |

Khi thấy tên biến trong code hoặc lời người dùng mâu thuẫn với `GLOSSARY.md`, agent nêu ra để thống nhất trước khi viết tiếp.
