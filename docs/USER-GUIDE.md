# Hướng dẫn sử dụng — OEB v2.0 (Obsidian Experience Brain)

> **Quan trọng:** Bạn tự tạo vault bằng Obsidian (để sinh `.obsidian/`). `brain-hub init` và AI Agent chỉ dựng cấu trúc thư mục con bên trong, **không** tự tạo hay sửa `.obsidian/`.

## 1. Tạo vault thủ công trong Obsidian
1. Mở Obsidian → **Create new vault** (ví dụ `C:\Users\ten-ban\Obsidian\my-second-brain`).
2. Xác nhận bên trong đã có thư mục ẩn `.obsidian/`.

## 2. Khởi tạo bằng CLI `brain-hub`
```bash
# Cơ bản (dựng cấu trúc v2 + vault/.agents/hooks.json)
brain-hub init --vault "C:/Users/ten-ban/Obsidian/my-second-brain"

# Khuyên dùng: kèm hook global Antigravity + Claude Code
brain-hub init --vault "C:/Users/ten-ban/Obsidian/my-second-brain" --global --claude

# Tùy chọn: cài skill ở cấp dự án thay vì chỉ global
brain-hub init --vault "C:/Users/ten-ban/Obsidian/my-second-brain" --project-skill "C:/workspace/my-app"
```

## 3. Cài skill global `oeb` (mặc định, khuyên dùng)
```bash
brain-hub install-skill
```
Cài vào `~/.gemini/config/skills/oeb/` (tự gỡ bản cũ `obsidian-second-brain` nếu còn).

## 4. Cấu hình MCP filesystem & `VAULT_PATH`
Dùng `@modelcontextprotocol/server-filesystem` chỉ cấp quyền thư mục vault (không dùng Local REST API):
```json
{
  "mcpServers": {
    "obsidian-vault": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "C:/Users/ten-ban/Obsidian/my-second-brain"]
    }
  }
}
```
Nạp `VAULT_PATH` qua biến môi trường hoặc thêm vào `AGENTS.md`/`CLAUDE.md` của repo:
```markdown
## OEB v2 (Second Brain)
- `VAULT_PATH`: `C:/Users/ten-ban/Obsidian/my-second-brain`
- Đầu mỗi phiên: đọc `<VAULT_PATH>/.agent/rules.md` và tuân thủ quy trình 18 bước.
```

## 5. Vận hành hằng ngày (Pending Queue, Bug 3 tầng & Loop Detection)
- **Đầu phiên:** hook `on_session_start.js` nạp `recovered_bug` (nếu phiên trước đang dở bug), nhắc số mục pending và trạng thái bảo trì. Agent đọc `INDEX.md`, `state.json`, `pending/_index.md` và **session mới nhất**; nếu có pending → dừng chờ bạn duyệt.
- **Khi gặp lỗi:** agent chạy **Recall Engine** (`wiki/_bug-index.md` → `wiki/bugs/<slug>.md` → `wiki/_bug-context-map.md`). Nếu ≥ 2 bug khớp hoặc không chắc context → agent **HỎI BẠN**.
- **Khi sửa lỗi lặp lại:** trước mỗi lần thử fix agent chạy Loop Detection 3 lớp. Chạm ngưỡng (`attempts >= 3`, trùng error signature, sửa cùng file ≥ 3 lần…) → agent **DỪNG** và gửi báo cáo `⚠️ PHÁT HIỆN VÒNG LẶP — DỪNG DEBUG` chờ bạn quyết định.
- **Cuối phiên:** hook `on_stop.js` tái tạo `pending/_index.md` từ **7 file `.jsonl`** và lưu tóm tắt phiên vào `.agent/sessions/YYYYMMDD-HHMM.md`.
- **Kiểm tra & bảo trì:** chạy `brain-hub validate` hoặc `brain-hub pending reindex` bất cứ lúc nào. Chi tiết bảo trì tại [MAINTENANCE-CHECKLIST.md](./MAINTENANCE-CHECKLIST.md).
- **Vector Database:** chưa dùng ở giai đoạn 1 (chỉ cân nhắc khi vault > 1.000 note).
