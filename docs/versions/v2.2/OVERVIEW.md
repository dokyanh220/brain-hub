# OEB v2.2.0 — Snapshot Kiến trúc & Tính năng (Stable)

- **Ngày chốt:** `2026-12-30`
- **Package:** `@dokyanh/brain-hub@2.2.0` (`bin: brain-hub`)
- **Phạm vi vận hành:** 1 máy cục bộ (Windows / macOS / Linux), truy cập vault qua `@modelcontextprotocol/server-filesystem`.

---

## 1. Tóm tắt kiến trúc v2.2.0

| Lớp | Cài đặt ở v2.2.0 |
| :--- | :--- |
| **Giao tiếp Vault** | MCP `@modelcontextprotocol/server-filesystem` (trỏ duy nhất vào thư mục vault). |
| **Bản đồ & Tra cứu** | `INDEX.md` (≤ 300 dòng, từ điển `## Tags`) + `wiki/_bug-index.md` + `wiki/_bug-context-map.md` + grep. |
| **Gợi nhớ lỗi 3 tầng** | Tầng 1 Symptom (`_bug-index.md`) → Tầng 2 Fix (`wiki/bugs/`) → Tầng 3 Context (`_bug-context-map.md`: `fix_works_when`, `fix_fails_when`, `similar_but_different`). |
| **Loop Detection** | 5 loại loop, 3 lớp phát hiện, **Phase Reset** (giữ `attempts_total` & `eliminated`), khôi phục `paused` xuyên phiên qua `.agent/sessions/YYYYMMDD-HHMM.md`. |
| **Playbooks tự động** | Auto-save có kiểm soát vào `wiki/playbooks/` khi `verify` pass & thoát loop (báo 1 dòng `[OEB] 📌`), đếm task 2 bước qua `.agent/task-seen.json`, hạ `needs-review`/`broken` khi chạy lại gặp lỗi. |
| **Project Check/Create Gate** | Kiểm tra `state.json`, `projects/`, `INDEX.md` trước khi tạo dự án; cấm code production khi chưa có project; hook cảnh báo thiếu thư mục / nghi trùng slug. |
| **Hàng đợi duyệt** | 7 file `.agent/pending/*.jsonl` append-only (`lessons`, `decisions`, `patterns`, `bugs`, `loops`, `self-corrections`, `conflicts`) + `_index.md` (≤ 20 dòng); hỏi cuối phiên (`📝`) + duyệt đầu phiên sau. |
| **Hooks & Audit** | 3 script Node.js (`on_session_start.js`, `on_edit.js`, `on_stop.js`) chạy ngoài agent (0 token), ghi độc quyền `ACTIVITY.md` (hiển thị trên Obsidian), `.agent/hook-log.md`, `.agent/hook-state.json`, `.agent/pending/_index.md`, `.agent/sessions/*.md`. |
| **Always-On** | `brain-hub init --global` tự ghi rule `<!-- OEB:BEGIN -->` vào `~/.gemini/config/GEMINI.md` và merge `~/.gemini/config/hooks.json`. |
| **An toàn ghi** | SHA-256 precondition (`Get-FileHash`/`sha256sum`, fallback `mtime`+`size`+so nguyên văn) + tách quyền sở hữu file giữa hook và agent. |

## 2. Giới hạn đã nhận diện (động lực lên v2.3)

1. **Tool Schema Overhead:** `@modelcontextprotocol/server-filesystem` nạp ~14 tool schema ở mọi lượt chat và buộc agent gọi nhiều lượt (đọc `INDEX.md` → grep → mở file).
2. **Đồng bộ đa máy (Windows nhà ↔ Debian công ty no-sudo):** v2.2.0 chưa có lớp Git sync và các file dùng chung (`INDEX.md`, `.agent/pending/*.jsonl`, `.agent/state.json`) dễ phát sinh Git merge conflict khi 2 máy cùng ghi.

> Xem thiết kế giải quyết triệt để hai giới hạn trên tại [v2.3 — RESEARCH-MULTI-MACHINE-MCP.md](../v2.3/RESEARCH-MULTI-MACHINE-MCP.md).
