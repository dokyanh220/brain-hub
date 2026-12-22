# Hướng dẫn sử dụng — Second Brain trên Obsidian

Tài liệu này giúp bạn tự khởi tạo vault Obsidian, nạp skill package từ `brain-hub`, cấu hình MCP filesystem và vận hành AI Agent mỗi ngày.

> **Quan trọng:** AI Agent **không** được tự tạo vault và **không** được sửa thư mục `.obsidian/`. Bạn tự thực hiện bước tạo vault một lần duy nhất.

---

## 1. Tạo vault thủ công trong Obsidian

1. Mở ứng dụng Obsidian → chọn **Create new vault**.
2. Đặt tên (ví dụ `my-second-brain`) và chọn thư mục lưu trữ (ví dụ `C:\Users\ten-ban\Obsidian\my-second-brain` hoặc `~/Obsidian/my-second-brain`).
3. Ghi lại đường dẫn tuyệt đối này — đây chính là **`VAULT_PATH`**.
4. Obsidian sẽ tự tạo thư mục ẩn `.obsidian/`. Đừng chia sẻ quyền sửa thư mục này cho quy trình tự động.

---

## 2. Cây thư mục chuẩn của vault

Tạo các thư mục con sau bên trong vault của bạn:

```text
vault/
├── INDEX.md                    # Bản đồ tổng (≤ 300 dòng), agent đọc đầu tiên
├── MAP.md                      # Đồ thị project ↔ wiki ↔ raw
├── raw/                        # Kho đầu vào (chỉ ghi, KHÔNG sửa nội dung gốc)
│   ├── ideas/                  # Ý tưởng nhanh
│   ├── web/                    # Ghi chú/bài viết cắt từ web
│   ├── inbox/                  # Hộp thư thả nhanh chưa phân loại
│   ├── _archived/              # Raw note đã chưng cất xong (giữ để link source không gãy)
│   └── _manifest.md            # Bảng trạng thái pending / distilled / archived
├── wiki/                       # Kho tri thức đã chưng cất
│   ├── _index.md               # (Tùy chọn) sub-index khi INDEX.md > 300 dòng
│   ├── patterns/               # Mẫu thiết kế tái sử dụng
│   ├── decisions/              # Quyết định kiến trúc đã promote từ dự án
│   ├── lessons/                # Bài học (mỗi bài học 1 file)
│   ├── tech/                   # Ghi chú kỹ thuật, công cụ, thư viện
│   └── _conflicts.md           # Xung đột tri thức chờ bạn quyết định
├── projects/                   # Nhật ký dự án
│   ├── _index.md               # (Tùy chọn) sub-index khi INDEX.md > 300 dòng
│   ├── _template.md            # Mẫu tạo dự án mới
│   └── YYYY-MM-<slug>/         # Mỗi dự án một thư mục
│       ├── journal.md          # Nhật ký phiên, brainstorm block, chu trình TDD
│       ├── decisions.md        # Toàn bộ ADR của dự án (ADR-001, ADR-002...)
│       ├── lessons.md          # Danh sách [[wiki/lessons/...]] + 1 dòng ngữ cảnh
│       ├── artifacts.md        # Đường dẫn repo, test, canvas, tài liệu
│       └── GLOSSARY.md         # Ngôn ngữ chung của dự án
├── canvases/                   # Sơ đồ trực quan cho người dùng (không thay INDEX.md)
│   ├── oeb-workflow.canvas
│   └── project-<slug>.canvas
├── .agent/                     # Quy tắc và metadata cho AI Agent
│   ├── rules.md                # Bản copy từ skill/SKILL.md
│   ├── references/             # Tài liệu chi tiết (agent chỉ mở khi cần)
│   ├── state.json              # Trạng thái phiên & read_set theo phiên hiện tại
│   └── log.md                  # Nhật ký ghi file, CONFLICT và MAINTENANCE
└── templates/                  # Các mẫu ghi chú dùng lại
    ├── raw-note.md
    ├── wiki-note.md
    ├── project.md
    ├── adr.md
    └── ...
```

---

## 3. Bảng copy file từ `brain-hub` vào vault

| File nguồn trong `brain-hub/` | Vị trí đích trong `vault/` | Ghi chú |
| :--- | :--- | :--- |
| `skill/SKILL.md` | `.agent/rules.md` | Quy tắc cốt lõi agent đọc khi bắt đầu |
| `skill/references/*` | `.agent/references/*` | 7 file tham chiếu chi tiết |
| `templates/*` | `templates/*` | Giữ nguyên bộ template trong vault |
| `templates/project.md` | `projects/_template.md` | Mẫu khung dự án mới |
| `templates/INDEX.md` | `INDEX.md` | Thay `{{YYYY-MM-DD}}` bằng ngày tạo |
| `templates/MAP.md` | `MAP.md` | Khởi đầu rỗng |
| `templates/manifest.md` | `raw/_manifest.md` | Xóa dòng mẫu nếu chưa có raw note |
| `templates/conflicts.md` | `wiki/_conflicts.md` | Xóa mục mẫu `C-001` khi khởi tạo sạch |
| `templates/state.json` | `.agent/state.json` | Sửa `vault_path` thành đường dẫn thật của bạn |
| `templates/log.md` | `.agent/log.md` | Thay `{{YYYY-MM-DD}}` bằng ngày tạo |
| `examples/url-shortener/canvases/oeb-workflow.canvas` | `canvases/oeb-workflow.canvas` | (Tùy chọn) canvas quy trình mẫu |

*Lưu ý:* `examples/url-shortener/` chỉ để tham khảo cách điền thực tế; không bắt buộc copy vào vault thật.

---

## 4. Cấu hình MCP filesystem & nạp `VAULT_PATH`

### 4.1. Cấu hình MCP filesystem

Dùng `@modelcontextprotocol/server-filesystem` và **chỉ cấp quyền duy nhất thư mục vault** (không mở rộng ra cả ổ đĩa).

Ví dụ cấu hình JSON (điều chỉnh khóa gốc theo từng client — `mcpServers` cho Claude Code/Cursor, hoặc mục MCP tương đương trong Codex):

```json
{
  "mcpServers": {
    "obsidian-vault": {
      "command": "npx",
      "args": [
        "-y",
        "@modelcontextprotocol/server-filesystem",
        "C:/Users/ten-ban/Obsidian/my-second-brain"
      ]
    }
  }
}
```

*Lưu ý:* các tool thường dùng gồm `read_text_file` (hoặc `read_file`), `write_file`, `edit_file`, `list_directory`, `search_files`, `get_file_info`, `move_file`, `create_directory`. Tên tool có thể khác đôi chút tùy client. Không dùng Obsidian Local REST API.

Nếu agent của bạn **không có shell** để chạy `Get-FileHash`/`sha256sum`, agent sẽ tự dùng chế độ fallback (`mtime` + `size` + so nguyên văn trước khi ghi) như mô tả trong `.agent/references/write-safety.md`.

### 4.2. Nạp `VAULT_PATH`

Chọn một (hoặc kết hợp) trong 3 cách:

- **Windows (PowerShell):**
  ```powershell
  $env:VAULT_PATH = "C:\Users\ten-ban\Obsidian\my-second-brain"
  # Lưu lâu dài cho user hiện tại:
  [Environment]::SetEnvironmentVariable("VAULT_PATH", "C:\Users\ten-ban\Obsidian\my-second-brain", "User")
  ```
- **macOS / Linux (bash/zsh):**
  ```bash
  export VAULT_PATH="$HOME/Obsidian/my-second-brain"
  ```
- **Đặt trong `AGENTS.md` hoặc `CLAUDE.md` của repo code** (khuyên dùng, hoạt động với mọi agent):
  ```markdown
  ## Second Brain
  - `VAULT_PATH`: `C:/Users/ten-ban/Obsidian/my-second-brain`
  - Đầu mỗi phiên: đọc `<VAULT_PATH>/.agent/rules.md` và tuân thủ quy trình 10 bước.
  ```

---

## 5. Quy trình làm việc hằng ngày

1. **Thả ý tưởng:** bạn tạo file ghi chú trong `raw/inbox/` hoặc `raw/ideas/` bất cứ lúc nào (có thể thêm dòng vào `raw/_manifest.md`, hoặc để agent bổ sung khi bảo trì).
2. **Bắt đầu phiên với agent:**
   - Gọi task bình thường (ví dụ: *"Làm tính năng X cho dự án `2026-12-url-shortener`"* hoặc *"Chưng cất các raw note mới"*).
   - Agent tự đọc `INDEX.md` → `.agent/state.json` → grep có mục tiêu → chỉ mở file liên quan.
   - Với task `code`, agent phải ghi brainstorm block vào `journal.md`, hỏi bạn nếu còn mơ hồ, rồi mới viết test (TDD) và code.
3. **Kết thúc phiên:** agent ghi `journal.md`, `wiki/lessons/`, ADR, cập nhật `INDEX.md`, `MAP.md`, `.agent/log.md` và tăng `sessions_count` trong `state.json` (đồng thời dọn `read_set` về `[]`).
4. **Gọi bảo trì thủ công:** nói *"Chạy bảo trì vault"* bất kỳ lúc nào (hoặc xem [MAINTENANCE-CHECKLIST.md](file:///c:/workspace/brain-hub/docs/MAINTENANCE-CHECKLIST.md)).
5. **Đổi chu kỳ bảo trì:** sửa số `maintenance_every` trong `.agent/state.json` (mặc định là `5` phiên; có thể đổi thành `3`, `7`, `10`…).
6. **Xử lý xung đột:** nếu agent báo có mục `open` trong `wiki/_conflicts.md`, mở file xem hai phía và trả lời agent chọn hướng giải quyết.

---

## 6. Khi nào cân nhắc thêm Vector Database?

**Không** thêm Vector DB ở giai đoạn 1 vì làm tăng độ phức tạp vận hành khi `INDEX.md` + grep + từ điển tag đã đủ nhanh và rẻ token. Chỉ cân nhắc bổ sung khi đạt **ít nhất 1** điều kiện:

- Vault vượt **> 1.000 ghi chú** đã chưng cất trong `wiki/` và `projects/`.
- Có nhu cầu truy xuất ngữ nghĩa rõ ràng (tìm ý tưởng tương tự dù không trùng từ khóa/tag) mà sub-index vẫn bỏ sót thường xuyên.

---

## 7. FAQ ngắn

- **Tôi sửa trực tiếp note trong Obsidian khi agent đang chạy thì có mất dữ liệu không?**
  Không — trước khi ghi, agent bắt buộc kiểm tra hash/mtime+size. Nếu thấy file đã đổi, agent từ chối ghi, ghi dòng `CONFLICT` vào `.agent/log.md`, đọc lại bản mới của bạn rồi mới hợp nhất.
- **Nếu `INDEX.md` vượt quá 300 dòng thì sao?**
  Agent sẽ báo bạn xác nhận tách thành `INDEX.md` (tổng quan) + `wiki/_index.md` + `projects/_index.md`.
- **Tại sao không xóa raw note sau khi chưng cất?**
  Để link `source: [[raw/_archived/...]]` trong `wiki/` luôn còn trỏ tới file thật, giúp bạn kiểm chứng nguồn gốc bất cứ lúc nào.
- **Tôi có thể dùng nhiều AI Agent khác nhau (Claude Code, Codex, Cursor) trên cùng vault không?**
  Có. Tất cả đều đọc chung `.agent/rules.md`, `INDEX.md` và `state.json`. Chỉ cần tránh cho hai agent ghi đồng thời vào cùng một file (dù cơ chế hash precondition vẫn chặn được ghi đè).
- **Có cần cài plugin Obsidian nào đặc biệt không?**
  Không. Obsidian chỉ là giao diện người dùng (xem, sửa, duyệt Canvas); toàn bộ quy trình vận hành chạy qua MCP filesystem.
