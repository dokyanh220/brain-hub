---
project: "2026-12-url-shortener"
updated: "2026-12-22"
tags: [backend, nodejs, sqlite, tdd, typescript]
---

# Nhật ký dự án — Dịch vụ rút gọn URL (`url-shortener`)

Thuật ngữ chuẩn: [[projects/2026-12-url-shortener/GLOSSARY]].

## Phiên 2026-12-21 — Chọn kiến trúc lưu trữ và dựng repository SQLite

- **Loại task:** `code`
- **Tri thức đã đọc trước khi làm:** [[wiki/tech/sqlite-wal]], [[wiki/decisions/sqlite-for-small-services]]

### Brainstorm — Lưu trữ `LinkRecord`
- **Mục tiêu:** Lưu ánh xạ `ShortCode` ↔ `TargetUrl` bền vững trên đĩa, đọc nhanh dưới 10 ms cho dịch vụ 1 node.
- **Ràng buộc:** Ít phụ thuộc, dễ chạy test cục bộ, không dựng container DB riêng trong giai đoạn đầu.
- **Phương án cân nhắc (≥ 2):**
  1. SQLite cục bộ (Node/TypeScript) — ưu: 1 tệp duy nhất, test bằng `:memory:` rất nhanh; nhược: chỉ 1 node ghi, cần tránh NFS/SMB.
  2. PostgreSQL — ưu: mở rộng đa node tốt; nhược: tốn công vận hành cho MVP nội bộ.
- **Rủi ro & trường hợp biên:** Lỗi `SQLITE_BUSY` khi test song song; nguy cơ hỏng WAL trên ổ mạng (đã ghi `C-001` tại [[wiki/_conflicts]]).
- **YAGNI — không làm gì lúc này?** Chưa làm cache Redis, chưa làm TTL hết hạn link, chưa làm thống kê lượt bấm.
- **Câu hỏi cần hỏi user:** Staging dùng ổ đĩa cục bộ hay volume mạng? (Chờ user chốt `C-001`.)
- **Quyết định chọn:** Chọn SQLite — ghi nhận tại [[projects/2026-12-url-shortener/decisions#ADR-001]] và promote thành [[wiki/decisions/sqlite-for-small-services]].

### Chu trình TDD
- `insert + findById trả về đúng TargetUrl` → **RED** (chưa có `createLinkRepository`) → **GREEN** (viết repository 28 dòng, dùng `:memory:`) → **REFACTOR** (tách hằng số schema, không thêm ORM).
- `truy cập song song trên file tạm` → **RED** (`SQLITE_BUSY` ở 2/5 lần chạy) → **GREEN** (thêm `PRAGMA busy_timeout = 5000;`) → **REFACTOR** (rút thành bài học [[wiki/lessons/sqlite-busy-timeout]]).

### Kết quả & bước tiếp theo
- **Hoàn thành:** Repository SQLite mỏng pass test, đã ghi mẫu [[wiki/patterns/repository-pattern-sqlite]].
- **ADR tạo mới:** `ADR-001`.
- **Bài học ghi vào wiki:** [[wiki/lessons/sqlite-busy-timeout]].
- **Bước tiếp theo:** Thiết kế bộ sinh `ShortCode` tất định và kiểm tra va chạm.

---

## Phiên 2026-12-22 — Bộ mã hóa base62 và chống va chạm tất định

- **Loại task:** `code`
- **Tri thức đã đọc trước khi làm:** [[wiki/decisions/sqlite-for-small-services]], [[wiki/patterns/repository-pattern-sqlite]], [[projects/2026-12-url-shortener/decisions#ADR-001]]

### Brainstorm — Sinh `ShortCode`
- **Mục tiêu:** Sinh `ShortCode` ngắn, duy nhất, không phụ thuộc thư viện ngoài và kiểm thử được 100% tất định.
- **Ràng buộc:** Ký tự an toàn URL (`0-9a-zA-Z`), tuân thủ `ShortCode` trong [[projects/2026-12-url-shortener/GLOSSARY]].
- **Phương án cân nhắc (≥ 2):**
  1. Bộ đếm `AUTOINCREMENT` + mã hóa base62 — ưu: không va chạm, không thêm dependency; nhược: lộ thứ tự số lượng link.
  2. `nanoid` ngẫu nhiên 7 ký tự — ưu: khó đoán; nhược: cần thêm package và vòng retry khi va chạm (ý tưởng thô ở `raw/ideas/2026-12-10-base62-vs-nanoid.md`).
- **Rủi ro & trường hợp biên:** Giá trị `0`, số âm, URL không hợp lệ (`javascript:...`).
- **YAGNI — không làm gì lúc này?** Chưa làm custom alias do người dùng tự đặt; chưa làm mã hóa xáo trộn ID.
- **Câu hỏi cần hỏi user:** Không có cho phạm vi MVP hiện tại.
- **Quyết định chọn:** Chọn bộ đếm + base62 — ghi nhận tại [[projects/2026-12-url-shortener/decisions#ADR-002]].

### Chu trình TDD
- `encodeBase62(125) === "21"` → **RED** (`encodeBase62 is not defined`) → **GREEN** (hàm thuần 8 dòng) → **REFACTOR** (xử lý `0` và ném lỗi khi input `< 0`).
- `test chống va chạm dùng dữ liệu giả tất định` → **RED** (lúc đầu thử `Math.random()` không tái lập được nhánh lỗi) → **GREEN** (chuyển sang đầu vào cố định + counter) → **REFACTOR** (ghi bài học [[wiki/lessons/test-collision-with-seeded-random]]).

### Kết quả & bước tiếp theo
- **Hoàn thành:** `encodeBase62` + `decodeBase62` và tích hợp với `createLinkRepository`, toàn bộ test xanh.
- **ADR tạo mới:** `ADR-002`.
- **Bài học ghi vào wiki:** [[wiki/lessons/test-collision-with-seeded-random]].
- **Bước tiếp theo:**
  1. Chờ người dùng chốt xung đột `C-001` tại [[wiki/_conflicts]].
  2. Xem lại `raw/ideas/2026-12-10-base62-vs-nanoid.md` (hiện đang `pending` > 7 ngày ở lần bảo trì kế).
