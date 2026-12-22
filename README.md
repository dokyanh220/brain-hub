<p align="center">
  <img src="./assets/logo.webp" alt="brain-hub logo" width="200" style="border-radius: 25%;" />
</p>

<h1 align="center">brain-hub</h1>

<p align="center">
  Bộ skill vận hành <strong>Second Brain</strong> cá nhân trên <strong>Obsidian</strong> cho AI Agent (Antigravity, Claude Code, Codex, Cursor…).
</p>

<p align="center">
  Tác giả: <strong>dokyanh</strong>
</p>

---

## Mục tiêu

`brain-hub` là một **skill package** (không chứa code ứng dụng, không tự tạo vault Obsidian) giúp AI Agent:

- **Tích lũy kinh nghiệm** xuyên suốt nhiều dự án qua `wiki/`, `ADR` và `lessons`.
- **Tra cứu tri thức trước khi code** thông qua `INDEX.md`, từ điển tag kiểm soát và grep có mục tiêu.
- **Tiết kiệm token tối đa** (~800–1500 token mỗi phiên nhờ progressive disclosure).
- **An toàn dữ liệu** với kiểm tra SHA-256 precondition trước mọi lần ghi file (có fallback `mtime` + `size` + so nguyên văn khi agent không có shell).
- **Hạn chế suy diễn** với quy trình Brainstorm → TDD → YAGNI, cấm bịa link/API, và nguyên tắc nói thẳng `"Không có trong vault."` khi không tìm thấy.

---

## Cấu trúc repository

```text
brain-hub/
├── assets/
│   └── logo.webp                    # Logo dự án
├── skill/
│   ├── SKILL.md                     # Quy tắc cốt lõi (copy vào vault/.agent/rules.md)
│   └── references/                  # 7 tài liệu chi tiết (chỉ đọc khi cần)
│       ├── write-safety.md          # SHA-256 precondition & xử lý xung đột
│       ├── distill.md               # Chưng cất raw/ → wiki/ (3 câu hỏi)
│       ├── dev-loop.md              # Brainstorm, TDD sắt đá, YAGNI & spike
│       ├── knowledge-records.md     # Quy ước ADR, lessons, pattern, GLOSSARY
│       ├── maintenance.md           # Bảo trì định kỳ theo số phiên
│       ├── state-schema.md          # Lược đồ .agent/state.json
│       └── index-map-canvas.md      # Định dạng INDEX, sub-index, MAP & Canvas
├── templates/                       # 15 mẫu ghi chú & file seed cho vault
├── docs/
│   ├── USER-GUIDE.md                # Hướng dẫn tạo vault, MCP filesystem & VAULT_PATH
│   ├── MAINTENANCE-CHECKLIST.md     # Checklist bảo trì bản dành cho người dùng
│   └── SELF-CHECK.md                # Đối chiếu quy tắc & kết quả kiểm tra tự động
└── examples/
    └── url-shortener/               # Vault mẫu thu nhỏ đã điền sẵn dữ liệu tham khảo
```

---

## Bắt đầu nhanh

1. **Tự tạo vault trong Obsidian** (agent không được tự tạo vault và không sửa `.obsidian/`).
2. **Copy các file từ `brain-hub/` vào vault** theo bảng trong [docs/USER-GUIDE.md](./docs/USER-GUIDE.md) (`skill/SKILL.md` → `vault/.agent/rules.md`, `skill/references/*` → `vault/.agent/references/*`, `templates/*` → `vault/templates/*`, kèm các file seed `INDEX.md`, `MAP.md`, `_manifest.md`, `_conflicts.md`, `state.json`, `log.md`).
3. **Cấu hình MCP filesystem** (`@modelcontextprotocol/server-filesystem`) chỉ trỏ vào thư mục vault (không dùng Local REST API).
4. **Nạp `VAULT_PATH`** qua biến môi trường hoặc thêm vào `AGENTS.md`/`CLAUDE.md` của repo code:
   ```markdown
   - `VAULT_PATH`: `<đường-dẫn-tuyệt-đối-tới-vault>`
   - Đầu mỗi phiên: đọc `<VAULT_PATH>/.agent/rules.md` và tuân thủ quy trình 10 bước.
   ```

---

## Sử dụng với Antigravity (global)

Copy thư mục `skill/` vào thư mục skill global của Antigravity:

```text
~/.gemini/config/skills/obsidian-second-brain/
├── SKILL.md
└── references/
    └── *.md
```

Với Windows PowerShell:

```powershell
$dest = "$env:USERPROFILE\.gemini\config\skills\obsidian-second-brain"
New-Item -ItemType Directory -Force -Path $dest | Out-Null
Copy-Item -Path ".\skill\*" -Destination $dest -Recurse -Force
```

---

## Nguyên tắc thiết kế cốt lõi

- **Vault do người dùng sở hữu** — agent chỉ đọc/ghi qua MCP filesystem trong phạm vi `INDEX.md` ∪ `raw/_manifest.md`.
- **Hash precondition trước mọi lần ghi** — xung đột → từ chối ghi, ghi `CONFLICT` vào `.agent/log.md`, đọc lại rồi thử lại.
- **`raw/` chỉ ghi, không sửa** — trạng thái (`pending`/`distilled`/`archived`) lưu ở `raw/_manifest.md`; chưng cất xong chuyển sang `raw/_archived/`.
- **Chưa dùng Vector DB ở giai đoạn 1** — chỉ cân nhắc khi vault vượt > 1.000 ghi chú hoặc có nhu cầu truy xuất ngữ nghĩa rõ ràng.
- **Bảo trì định kỳ** — mặc định mỗi 5 phiên (tùy chỉnh qua `maintenance_every` trong `.agent/state.json` hoặc gọi thủ công).

---

## Tài liệu

- [Hướng dẫn sử dụng đầy đủ](./docs/USER-GUIDE.md)
- [Checklist bảo trì vault](./docs/MAINTENANCE-CHECKLIST.md)
- [Báo cáo tự kiểm tra (SELF-CHECK)](./docs/SELF-CHECK.md)
- [Ví dụ dự án mẫu `url-shortener`](./examples/url-shortener/INDEX.md)

---

**Tác giả:** dokyanh
