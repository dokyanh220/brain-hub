# An toàn ghi file (SHA-256 Precondition)

> Mục tiêu: không bao giờ ghi đè âm thầm lên thay đổi do người dùng sửa trong Obsidian hoặc do agent khác thực hiện.

## 1. Công cụ MCP filesystem

Máy chủ MCP chuẩn (`@modelcontextprotocol/server-filesystem`) cung cấp các thao tác cơ bản: `read_text_file` (hoặc `read_file`), `write_file`, `edit_file`, `list_directory`, `search_files`, `get_file_info`, `move_file`, `create_directory`. *(Tên tool có thể khác đôi chút tùy client.)*

Lưu ý quan trọng: MCP filesystem chuẩn **không có** tool tính SHA-256, chỉ có `get_file_info` trả về `size` và `mtime`. Vì vậy quy trình dùng chiến lược 2 tầng: ưu tiên shell, không có shell thì dùng fallback so nguyên văn.

## 2. Thứ tự lấy hash

### Tầng 1 — Ưu tiên: chạy shell (khi agent có quyền shell)

- **Windows (PowerShell):**
  ```powershell
  (Get-FileHash -Algorithm SHA256 -Path "C:\duong-dan\vault\INDEX.md").Hash.ToLower()
  ```
- **macOS / Linux (bash):**
  ```bash
  sha256sum "/duong-dan/vault/INDEX.md" | awk '{print $1}'
  ```
- Chuẩn hóa chữ thường (lowercase hex 64 ký tự) trước khi lưu và so sánh.

### Tầng 2 — Fallback: khi agent KHÔNG có shell

1. Trước khi sửa, lấy `mtime` và `size` qua `get_file_info`, đồng thời giữ bản sao nội dung đã đọc trong ngữ cảnh phiên.
2. Trong `read_set`, ghi `sha256: "fallback-no-shell"`.
3. Ngay trước khi ghi, gọi lại `get_file_info` và so `mtime` + `size`.
4. Nếu một trong hai khác (hoặc không tin cậy được `mtime`) → đọc lại toàn bộ nội dung file hiện tại bằng MCP và **so sánh nguyên văn từng ký tự** với bản đã đọc đầu phiên.
5. Nếu khác → xử lý như xung đột hash ở mục 4.

## 3. Thuật toán ghi an toàn (bắt buộc theo thứ tự)

### Trường hợp A — Sửa file đã tồn tại

1. **Khi đọc file:** lưu bản ghi vào `read_set` trong `.agent/state.json`:
   `{ "path": "INDEX.md", "sha256": "<hex64 hoặc fallback-no-shell>", "mtime": "<ISO-8601>", "size": 1234 }`
2. **Kiểm tra nhanh trước khi ghi:** gọi `get_file_info` để so `mtime` và `size` với `read_set`.
3. **Nếu `mtime` hoặc `size` khác (hoặc nghi ngờ cùng giây):**
   - Tầng 1: tính lại SHA-256 bằng shell và so với `read_set[].sha256`.
   - Tầng 2: đọc lại nội dung và so nguyên văn với bản đã đọc.
4. **Nếu khớp:** ghi file qua MCP (`write_file` hoặc `edit_file`).
5. **Nếu không khớp:** **từ chối ghi**, chuyển sang mục 4.
6. **Sau khi ghi thành công:** lấy `mtime`, `size` và SHA-256 mới (hoặc giữ `"fallback-no-shell"`), cập nhật lại phần tử tương ứng trong `read_set`. *(Nếu đang ghi chính `.agent/state.json`, không cần tự lưu hash của nó vào `read_set` của chính nó để tránh vòng lặp.)*

### Trường hợp B — Tạo file mới

1. Precondition là **file chưa tồn tại** (kiểm tra bằng `get_file_info` hoặc `list_directory`).
2. Nếu file đã tồn tại → **từ chối ghi đè**, chuyển sang đọc lại hoặc hỏi người dùng.
3. Nếu chưa tồn tại → tạo file, sau đó ghi `{path, sha256, mtime, size}` vào `read_set` (nếu còn định sửa tiếp trong phiên) và cập nhật `INDEX.md` (hoặc `raw/_manifest.md`).

### Trường hợp C — Di chuyển file (ví dụ `raw/` → `raw/_archived/`)

1. Kiểm tra file nguồn tồn tại và khớp hash trong `read_set` (nếu đã đọc).
2. Kiểm tra file đích **chưa tồn tại**.
3. Dùng `move_file`. Nếu đích đã tồn tại → dừng và hỏi người dùng, không ghi đè.

## 4. Quy trình xử lý xung đột (CONFLICT)

1. **Từ chối ghi** — không thực hiện `write_file` hay `edit_file`.
2. **Ghi log** — append một dòng vào `.agent/log.md` theo đúng định dạng:
   ```
   - 2026-12-22T09:30 CONFLICT <relative-path> expected=<8 ký tự đầu> actual=<8 ký tự đầu> → reread
   ```
   *(Với tầng 2 ghi `expected=fallback actual=changed`.)*
3. **Đọc lại bản mới** trên đĩa và cập nhật `read_set` với metadata/hash mới.
4. **Hợp nhất có ý thức** thay đổi của phiên hiện tại lên bản mới (không xóa phần người dùng vừa thêm). Nếu thay đổi xung đột trực tiếp về ý nghĩa → ghi vào `wiki/_conflicts.md` hoặc hỏi người dùng.
5. **Thử lại** bước kiểm tra & ghi. Tối đa **2 lần thử lại** cho cùng một file trong một phiên; nếu vẫn xung đột → dừng và báo người dùng.

## 5. Ví dụ log và bản ghi `read_set`

```json
{
  "path": "wiki/tech/sqlite-wal.md",
  "sha256": "a3f91c2b8e04d7f123456789abcdef0123456789abcdef0123456789abcdef01",
  "mtime": "2026-12-22T09:15:02Z",
  "size": 1480
}
```

```markdown
- 2026-12-22T09:30 CONFLICT wiki/tech/sqlite-wal.md expected=a3f91c2b actual=d4029f11 → reread
- 2026-12-22T09:31 WRITE wiki/tech/sqlite-wal.md sha256=7bc4410e (retry 1 thành công)
```

## 6. Mẹo nhỏ

- Khi sửa chỉ một đoạn trong file lớn, ưu tiên `edit_file` sau khi đã pass precondition để giảm rủi ro làm sai vùng khác.
- Với `.agent/log.md`, chỉ **append** dòng mới; vẫn kiểm tra precondition trước khi ghi.
