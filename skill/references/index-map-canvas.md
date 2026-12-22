# Định dạng `INDEX.md`, sub-index, `MAP.md` và Canvas

## 1. Cấu trúc chuẩn của `INDEX.md` (tối đa 300 dòng)

```markdown
# INDEX

Bản đồ tổng của vault. Agent đọc file này đầu tiên ở bước 1. Tối đa 300 dòng.

## Tags
<!-- Từ điển tag kiểm soát (kebab-case). Chỉ dùng tag có trong danh sách này. -->
architecture, backend, database, decision, lesson, pattern, performance,
sqlite, tdd, testing, typescript, web

## Raw
- [raw] raw/_manifest.md — Danh sách toàn bộ ghi chú thô và trạng thái xử lý — updated: 2026-12-22

## Wiki
- [database, sqlite, performance] wiki/tech/sqlite-wal.md — Bật chế độ WAL cho SQLite để đọc đồng thời khi ghi — updated: 2026-12-20

## Projects
- [backend, sqlite, typescript] projects/2026-12-url-shortener/journal.md — Nhật ký dự án rút gọn URL — updated: 2026-12-22
```

- **Định dạng từng dòng mục:**
  `- [tag1, tag2] <relative-path> — <1 câu mô tả> — updated: YYYY-MM-DD`
- **Lưu ý:**
  - Đường dẫn dùng `/` tương đối từ gốc vault.
  - Tag phải tồn tại ở mục `## Tags`. Muốn dùng tag mới → thêm vào `## Tags` trước.
  - Các file điều phối như `wiki/_conflicts.md` hoặc `projects/_template.md` không bắt buộc liệt kê như tri thức chính, nhưng có thể thêm 1 dòng tham chiếu ở cuối mục nếu hữu ích.

## 2. Cơ chế sub-index (khi `INDEX.md` vượt 300 dòng)

1. Agent **báo người dùng xác nhận** trước khi tách.
2. Sau khi được duyệt:
   - `INDEX.md` giữ mục `## Tags`, mục `## Raw`, và thay danh sách chi tiết bằng con trỏ:
     - `wiki/_index.md` — toàn bộ mục `wiki/` (tối đa 300 dòng).
     - `projects/_index.md` — toàn bộ mục `projects/` (tối đa 300 dòng).
   - Ở bước 1, agent vẫn chỉ đọc `INDEX.md`; chỉ mở sub-index liên quan tới task.
3. Nếu một sub-index cũng vượt 300 dòng → tách tiếp theo thư mục con (ví dụ `wiki/lessons/_index.md`) sau khi hỏi người dùng.

## 3. Cấu trúc `MAP.md`

`MAP.md` thể hiện quan hệ đồ thị giữa **dự án ↔ wiki ↔ raw** để tra cứu ảnh hưởng khi sửa hoặc hỏi người dùng trước khi xóa:

```markdown
# MAP — Quan hệ Dự án ↔ Wiki ↔ Raw

Định dạng: `<project> → [[wiki]] ← [[raw]]`

- [[projects/2026-12-url-shortener/journal]] → [[wiki/decisions/sqlite-for-small-services]] ← [[projects/2026-12-url-shortener/decisions]]
- [[projects/2026-12-url-shortener/journal]] → [[wiki/tech/sqlite-wal]] ← [[raw/_archived/2026-12-05-sqlite-wal]]
```

## 4. Canvas JSON (`.canvas`, theo chuẩn JSON Canvas 1.0)

- Canvas giúp **con người nhìn luồng trực quan** trong Obsidian (`canvases/oeb-workflow.canvas`, `canvases/project-<slug>.canvas`).
- **Canvas KHÔNG thay thế `INDEX.md`.** Agent không cần đọc `.canvas` ở bước 1.
- Chỉ dùng JSON hợp lệ gồm 2 khóa cấp cao `nodes` và `edges`. Kiểu node phổ biến: `"file"` (trỏ file trong vault) và `"text"` (nhãn ngắn).

Ví dụ tối thiểu hợp lệ:

```json
{
  "nodes": [
    {
      "id": "n-raw",
      "type": "file",
      "file": "raw/_manifest.md",
      "x": 0,
      "y": 0,
      "width": 280,
      "height": 120
    },
    {
      "id": "n-index",
      "type": "file",
      "file": "INDEX.md",
      "x": 360,
      "y": 0,
      "width": 280,
      "height": 120
    },
    {
      "id": "n-note",
      "type": "text",
      "text": "Chưng cất raw → wiki (3 câu hỏi)",
      "x": 180,
      "y": 170,
      "width": 280,
      "height": 80
    }
  ],
  "edges": [
    {
      "id": "e-1",
      "fromNode": "n-raw",
      "fromSide": "right",
      "toNode": "n-index",
      "toSide": "left",
      "label": "distill"
    }
  ]
}
```
