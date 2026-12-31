<p align="center">
  <img src="./assets/logo.webp" alt="OEB brain-hub logo" width="180" />
</p>

<h1 align="center">OEB — Obsidian Experience Brain (v2.4.0)</h1>

<p align="center">
  <strong>@dokyanh/brain-hub</strong> — CLI, skill, templates và hooks vận hành <strong>Second Brain</strong> cá nhân trên <strong>Obsidian</strong> cho AI Agent (Antigravity, Claude Code, Cursor, Codex…).
</p>

<p align="center">
  Tác giả: <strong>dokyanh</strong>
</p>

---

## 1. Các chức năng đã hoàn thiện (v2.4.0)

| Nhóm chức năng | Đã làm được gì? |
| :--- | :--- |
| **Layered Brain Router (`project > team? > global`)** | 1 server `oeb-mcp` duy nhất (5 tool) tự phát hiện `<repo>/.brain/` qua `cwd`, tổng `recall` giữ top-3 (≤ 600 token), phát sinh `override_warning` khi ghi đè rule `high`/`loop_prone` của Global, bắt buộc chọn rõ `target` khi `capture_draft`. |
| **Local Slim MCP 5 tool (`oeb-mcp.js`)** | Thay thế `@modelcontextprotocol/server-filesystem` (~14 tool) bằng 5 tool (`recall`, `inspect_detail`, `capture_draft`, `reinforce`, `sync_status`) dùng `node:sqlite` FTS5 (0 dependency mới) + **Associative Recall** (`cues` song ngữ, Spreading Activation, Confidence Gate `HIGH`/`AMBIGUOUS`/`MISS`). |
| **Đồng bộ 2 máy không Git conflict** | Chế độ `--multi-machine` cho Windows nhà ↔ Debian công ty (no-sudo): 1 file/draft (`raw/drafts/`), 1 file/signal (`raw/signals/`), `.gitignore` tách Sync vs Local, tự sinh `INDEX.md` cục bộ, chặn secret/IP nội bộ trước khi ghi. |
| **3 tầng gợi nhớ lỗi** | **Tầng 1 — Nhớ lỗi** (`wiki/_bug-index.md`) → **Tầng 2 — Nhớ cách sửa** (`wiki/bugs/`) → **Tầng 3 — Nhớ ngữ cảnh** (`wiki/_bug-context-map.md`: `fix_works_when`, `fix_fails_when`, `similar_but_different`). |
| **Hard Bug Protocol & Recall Engine** | Quy trình 5 giai đoạn (ghi cả giả thuyết *sai*) + Recall 3 lớp + Proactive Recall ngay trong brainstorm. |
| **Loop Detection & Phase Reset** | Phát hiện 5 loại vòng lặp (xuyên phiên qua `.agent/sessions/`), chạm ngưỡng → **DỪNG** báo cáo + đề xuất hướng chưa thử; chỉ reset `attempts_this_phase` khi user cho thông tin mới, giữ nguyên `attempts_total` & `eliminated`; hỗ trợ `status: paused`. |
| **Playbooks tự động có xác minh** | Tự nhận biết task lặp lại (≥ 3 bước lưu ngay, 2 bước đếm qua `.agent/task-seen.json`), **auto-save** vào `wiki/playbooks/` khi `verify` pass & thoát loop (chỉ báo 1 dòng `[OEB] 📌`); tự hạ `needs-review`/`broken` nếu chạy lại gặp lỗi/dính loop. |
| **Project Check/Create Gate** | Kiểm tra `state.json`, `projects/`, `INDEX.md` trước khi tạo dự án mới (cấm tạo trùng, cấm code production khi chưa có project); hook `on_stop` & `on_session_start` tự cảnh báo thiếu thư mục hoặc nghi trùng slug. |
| **Pending Queue (7 file `.jsonl`)** | Append-only bất biến cho `lessons`, `decisions`, `patterns`, `bugs`, `loops`, `self-corrections`, `conflicts`; **hỏi cuối phiên (`📝`)** + **duyệt đầu phiên sau** từ `_index.md` (≤ 20 dòng). |
| **Lịch sử hoạt động `ACTIVITY.md` & `CHANGELOG.md`** | Hook tự ghi `SESSION_START`, `READ`/`WRITE`/`EDIT`/`MOVE`/`DELETE` (kể cả qua MCP `obsidian-vault`) và `SESSION_STOP` vào `ACTIVITY.md` ở gốc vault (hiển thị ngay trên Obsidian); lịch sử phát triển skill lưu tại [CHANGELOG.md](./CHANGELOG.md). |
| **Always-On Global Rule (`GEMINI.md`)** | `brain-hub init --global` tự ghi block `<!-- OEB:BEGIN -->` vào `~/.gemini/config/GEMINI.md` giúp OEB luôn tự kích hoạt và báo trạng thái `[OEB]` trong mọi phiên kỹ thuật. |
| **An toàn ghi & tiết kiệm token** | SHA-256 precondition (fallback `mtime`+`size`+so nguyên văn khi không có shell), tách quyền sở hữu file agent vs hook, ngân sách đọc đầu phiên ~800–1500 token (progressive disclosure, 14 file `references/`). |

> Chi tiết **cách xử lý và cơ chế hoạt động** của từng chức năng: xem [docs/USER-GUIDE.md](./docs/USER-GUIDE.md).

---

## 2. Yêu cầu hệ thống

- **Node.js ≥ 18** (chạy cả CLI `brain-hub` lẫn 3 script hook — không cần Python).
- **Obsidian** (giao diện người dùng; bạn tự tạo vault để sinh `.obsidian/`).
- **MCP filesystem** (`@modelcontextprotocol/server-filesystem`) — không dùng Local REST API, chưa cần Vector DB ở giai đoạn 1.

---

## 3. Cài đặt nhanh

```bash
# 1. Cài CLI từ source (hoặc: npm install -g @dokyanh/brain-hub)
git clone https://github.com/dokyanh220/brain-hub.git
cd brain-hub
npm install && npm link
brain-hub --version   # 2.4.0

# 2. Mở Obsidian → Create new vault (để sinh .obsidian/)

# 3. Khởi tạo cấu trúc OEB trong vault (+ global hooks/GEMINI.md + chế độ 2 máy oeb-mcp)
brain-hub init --vault "C:/Users/ten-ban/Obsidian/my-second-brain" --global --multi-machine

# 4. Cài skill global `oeb` cho Antigravity (~/.gemini/config/skills/oeb/)
brain-hub install-skill

# 5. Xác nhận vault hợp lệ
brain-hub validate
```

Sau đó cấu hình `@modelcontextprotocol/server-filesystem` trỏ duy nhất vào thư mục vault (xem JSON mẫu trong [docs/USER-GUIDE.md](./docs/USER-GUIDE.md#4-cấu-hình-mcp-filesystem--vault_path)).

---

## 4. Tham chiếu lệnh CLI `brain-hub`

| Lệnh | Tác dụng |
| :--- | :--- |
| `brain-hub --version` | Xem phiên bản (`2.4.0`). |
| `brain-hub init-project [repoPath]` | Khởi tạo Project Brain siêu gọn (`<repo>/.brain/`) không cần `.obsidian/`. |
| `brain-hub init --vault <path>` | Khởi tạo cấu trúc OEB trong vault đã có `.obsidian/` (không ghi đè dữ liệu cũ). |
| `brain-hub init --vault <path> --global --multi-machine` | Kèm merge `~/.gemini/config/hooks.json`, ghi `~/.gemini/config/GEMINI.md`, ghi vault `.gitignore` và thay MCP bằng `oeb-mcp` (5 tool). |
| `brain-hub mcp [--vault <path>]` | Khởi chạy Local Slim MCP Server (stdio JSON-RPC 2.0). |
| `brain-hub drafts [vaultPath]` | Liệt kê các draft đang chờ duyệt trong `raw/drafts/`. |
| `brain-hub init --vault <path> --claude` | Kèm merge `<vault>/.claude/settings.json` cho Claude Code. |
| `brain-hub init --vault <path> --project-skill <repo>` | Cài thêm skill cấp dự án vào `<repo>/.agents/skills/oeb/`. |
| `brain-hub install-skill [--dir <path>]` | Cài skill global `oeb` vào `~/.gemini/config/skills/oeb/`. |
| `brain-hub validate [vaultPath] [--allow-no-obsidian]` | Kiểm tra cấu trúc, `.obsidian/`, `INDEX.md` ≤ 300 dòng, `pending/_index.md` ≤ 20 dòng, JSON/JSONL/canvas, `current_project`, link `[[...]]` chết. |
| `brain-hub pending reindex [vaultPath]` | Tái tạo tất định `.agent/pending/_index.md` từ 7 file `*.jsonl`. |

---

## 5. Tài liệu & Ví dụ

- [Hướng dẫn cài đặt, cơ chế hoạt động & cách xử lý (`docs/USER-GUIDE.md`)](./docs/USER-GUIDE.md)
- [Hướng dẫn quản lý Vault 2 máy, SSH/PAT & kết nối MCP (`docs/MULTI-MACHINE-SETUP.md`)](./docs/MULTI-MACHINE-SETUP.md)
- [Checklist bảo trì định kỳ (`docs/MAINTENANCE-CHECKLIST.md`)](./docs/MAINTENANCE-CHECKLIST.md)
- [Báo cáo tự kiểm tra (`docs/SELF-CHECK.md`)](./docs/SELF-CHECK.md)
- [Hướng dẫn publish GitHub / npm / zip (`docs/PUBLISH.md`)](./docs/PUBLISH.md)
- [Lịch sử phát triển skill (`CHANGELOG.md`)](./CHANGELOG.md)
- [Kho tài liệu theo từng version (`docs/versions/`)](./docs/versions/README.md) — gồm snapshot **v2.2** & nghiên cứu/RFC kiến trúc 2 máy **v2.3**
- [Ví dụ dự án mẫu `url-shortener`](./examples/url-shortener/INDEX.md)

---

**Tác giả:** dokyanh
