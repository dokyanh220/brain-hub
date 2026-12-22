# Hệ thống Hook v2 (Antigravity & Claude Code)

> Chạy **ngoài agent (0 tốn token)**, nhanh (timeout `5–10s`), idempotent và **không bao giờ throw exception**.

## 1. Tách quyền sở hữu file (chống xung đột hash)

| Tác nhân | File ĐƯỢC ghi | File CHỈ đọc |
| :--- | :--- | :--- |
| **Hook** (`on_*.js`) | `.agent/hook-log.md`, `.agent/hook-state.json`, `.agent/pending/_index.md`, `.agent/sessions/*.md` | `INDEX.md`, `.agent/state.json`, `.agent/pending/*.jsonl` |
| **Agent** (OEB) | `.agent/log.md`, `.agent/state.json`, `.agent/pending/*.jsonl` (append-only), `INDEX.md`, `MAP.md`, `wiki/`, `projects/`, `raw/_manifest.md` | `.agent/hook-state.json`, `.agent/pending/_index.md`, `.agent/sessions/*.md` (file mới nhất) |

## 2. Chức năng 3 script hook (Node.js CommonJS stdlib)

*(Lưu ý: được viết bằng Node.js stdlib thay cho Python vì CLI `@dokyanh/brain-hub` đã yêu cầu Node.js, đảm bảo chạy ổn định trên mọi máy Windows/macOS/Linux không phụ thuộc cài Python.)*

| Script | Sự kiện | Việc làm |
| :--- | :--- | :--- |
| `on_session_start.js` | `SessionStart` | Đọc `state.json`, đếm 7 file `pending/*.jsonl`, đọc **session mới nhất** trong `.agent/sessions/`. Nếu có bug `investigating`/`loop-detected`/`paused` → lưu `recovered_bug` (giữ `phase`, `attempts_total`, `attempts_this_phase`, `eliminated`, tăng `sessions_spanned++`) vào `hook-state.json`. Đồng thời kiểm tra `project_warnings` (thiếu thư mục `current_project` hoặc trùng slug) và inject 1 `systemMessage` ngắn. Tự phân biệt format Antigravity & Claude Code. |
| `on_edit.js` | `PostToolUse` | Khi tool ghi/sửa chạm file trong vault (trừ file hook sở hữu) → append 1 dòng audit vào `.agent/hook-log.md`, tăng bộ đếm `recent_edited_files[rel]` trong `hook-state.json` (hỗ trợ phát hiện ngưỡng sửa cùng file ≥ 3 lần), và đặt `index_stale: true` nếu note mới trong `wiki/` hoặc `projects/` chưa có trong `INDEX.md`. |
| `on_stop.js` | `Stop` | Tái tạo `.agent/pending/_index.md` (≤ 20 dòng) từ **7 file** `*.jsonl`; ghi file tóm tắt phiên `.agent/sessions/YYYYMMDD-HHMM.md` (gồm `bug_id`, `phase`, `attempts_total`, `attempts_this_phase`, `hypotheses_tried`, `eliminated`, `status`); **kiểm tra `current_project` có thư mục trong `projects/` không và kiểm tra trùng slug** (ghi `[WARN]` vào `hook-log.md` + `project_warnings` vào `hook-state.json`); ghi nhắc bảo trì vào `hook-log.md` nếu đến chu kỳ. Luôn in `{}`. |

## 3. Cấu hình hai tầng

- **Cấp vault:** `brain-hub init` ghi `vault/.agents/hooks.json` (Antigravity).
- **Cấp global (tùy chọn):** `brain-hub init --global` merge hook `"oeb"` vào `~/.gemini/config/hooks.json` để mọi repo code khác đều có nhắc OEB đầu phiên.
- **Claude Code (tùy chọn):** `brain-hub init --claude` merge vào `vault/.claude/settings.json`.
- **Agent không gọi hook trực tiếp** — runtime tự kích hoạt. Khi không có hook (Cursor/Codex), chạy `brain-hub pending reindex`.
