# Quy trình chưng cất `raw/` → `wiki/`

> Mục tiêu: biến ghi chú thô, rời rạc thành tri thức ngắn gọn, có liên kết và kiểm chứng được — mà **không bao giờ sửa nội dung gốc trong `raw/`**.

## 1. Quy tắc bất biến của `raw/`

- File trong `raw/ideas/`, `raw/web/`, `raw/inbox/` là **chỉ ghi thêm, không sửa nội dung**.
- Trạng thái xử lý (`pending` | `distilled` | `archived`) **chỉ lưu trong `raw/_manifest.md`**, mỗi raw note một dòng. Không thêm trường `status:` vào file raw gốc.
- Sau khi chưng cất xong, **chuyển** raw note sang `raw/_archived/` (không xóa) để mọi link `source:` trong `wiki/` vẫn trỏ tới file thật.

## 2. Định dạng dòng trong `raw/_manifest.md`

```markdown
- <relative-path> — status: pending|distilled|archived — added: YYYY-MM-DD — wiki: [[...]]|—
```

Ví dụ:
```markdown
- raw/ideas/2026-12-10-base62-vs-nanoid.md — status: pending — added: 2026-12-10 — wiki: —
- raw/_archived/2026-12-05-sqlite-wal.md — status: archived — added: 2026-12-05 — wiki: [[wiki/tech/sqlite-wal]]
```

- Raw note mới do người dùng bỏ vào `raw/inbox/` chưa kịp có dòng trong `_manifest.md` → khi phát hiện ở phiên bảo trì hoặc khi người dùng nhờ xử lý, agent thêm dòng với `status: pending`.

## 3. Quy trình 5 bước chưng cất

1. **Đọc raw note** (ghi hash vào `read_set` nếu định di chuyển sang `_archived/`).
2. **Trả lời 3 câu hỏi bắt buộc** (sẽ ghi thẳng vào note wiki tạo ra):
   - **Liên kết với tri thức nào đã có?** → liệt kê `[[link]]` tới file thật trong `wiki/` hoặc `projects/`; nếu chưa có, ghi rõ `Chưa có liên kết trực tiếp` và kiểm tra lại xem có đáng chưng cất không.
   - **Giải quyết vấn đề gì?** → đúng **1 câu** súc tích, không lan man.
   - **Mâu thuẫn với note nào?** → nếu có, ghi `[[link]]` và mô tả ngắn, đồng thời **append ngay mục `open` vào `.agent/pending/conflicts.jsonl` và HỎI người dùng** (khi user chốt mới ghi/cập nhật vào `wiki/_conflicts.md`); nếu không, ghi `Không phát hiện mâu thuẫn`.
3. **Đánh giá chọn lọc:**
   - **Chưa đủ giá trị** (không có liên kết, không rõ vấn đề giải quyết, hoặc chỉ là tin rác/lời nhắc thoáng qua) → **để nguyên** file ở vị trí cũ, cập nhật/đảm bảo dòng trong `raw/_manifest.md` có `status: pending` (hoặc đề xuất người dùng xóa nếu quá 7 ngày).
   - **Đủ giá trị** → sang bước 4.
4. **Tạo hoặc bổ sung note wiki:**
   - Nếu chủ đề chưa có → tạo file mới theo `templates/wiki-note.md` tại thư mục phù hợp (`wiki/patterns/`, `wiki/decisions/`, `wiki/lessons/`, `wiki/tech/`).
   - Ghi frontmatter `tags` (chỉ dùng tag trong mục `## Tags` của `INDEX.md`), `source: [[raw/_archived/<tên-file>]]`, `created`, `updated`.
   - Nếu bổ sung vào note wiki đã có → chỉ append/chỉnh gọn, thêm `source` mới và cập nhật `updated:`.
   - Cập nhật `INDEX.md` (thêm dòng mới hoặc cập nhật ngày) và `MAP.md` (nếu liên quan dự án).
5. **Archive raw note:**
   - Di chuyển file gốc sang `raw/_archived/<tên-file>` (kiểm tra hash nguồn và đích chưa tồn tại).
   - Đảm bảo `source:` trong wiki note trỏ đúng tới `[[raw/_archived/<tên-file>]]` (không để link chết trỏ về `raw/inbox/...`).
   - Cập nhật dòng trong `raw/_manifest.md` thành đường dẫn mới, `status: archived`, và `wiki: [[...]]`.

*(Nếu tạo wiki note xong nhưng chưa kịp archive vì chờ user xác nhận xung đột, tạm đặt `status: distilled` và giữ đường dẫn `source:` đúng vị trí hiện tại; khi user chốt thì chuyển sang `_archived/` và cập nhật cả hai nơi.)*

## 4. Ví dụ minh họa

**Raw note:** `raw/_archived/2026-12-05-sqlite-wal.md` (ghi nhanh về chế độ WAL cho SQLite trên VPS).

**Kết quả sau chưng cất:**
- Tạo `wiki/tech/sqlite-wal.md` với:
  - `tags: [sqlite, database, performance]`
  - `source: [[raw/_archived/2026-12-05-sqlite-wal]]`
  - **Liên kết:** `[[wiki/decisions/sqlite-for-small-services]]`, `[[wiki/lessons/sqlite-busy-timeout]]`
  - **Giải quyết vấn đề gì:** Cho phép đọc đồng thời khi có thao tác ghi trên SQLite mà không khóa toàn bộ cơ sở dữ liệu.
  - **Mâu thuẫn:** Có khả năng hỏng dữ liệu nếu đặt file SQLite trên ổ mạng chia sẻ — đã append `C-20261221-01` vào `.agent/pending/conflicts.jsonl` và theo dõi tại `[[wiki/_conflicts]]`.
- `raw/_manifest.md` cập nhật thành `status: archived — wiki: [[wiki/tech/sqlite-wal]]`.
- `INDEX.md` thêm 1 dòng mục `## Wiki`.
