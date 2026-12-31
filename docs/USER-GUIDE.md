# Hướng dẫn sử dụng & Cơ chế hoạt động — OEB v2.2.0

Tài liệu này mô tả đầy đủ: (1) cài đặt & cấu hình, (2) **cách hoạt động và cách xử lý** của từng tính năng trong OEB v2.2.0, và (3) khắc phục sự cố.

> **Nguyên tắc nền tảng:** Bạn tự tạo vault bằng Obsidian (sinh `.obsidian/`). CLI và AI Agent chỉ dựng cấu trúc bên trong, **không** tự tạo hay sửa `.obsidian/`. Agent tự động **ghi chép**, user là người **phán xét**.

---

## 1. Tạo vault thủ công trong Obsidian

1. Mở Obsidian → **Create new vault** (ví dụ `C:\Users\ten-ban\Obsidian\my-second-brain`).
2. Xác nhận bên trong đã có thư mục ẩn `.obsidian/`.

## 2. Khởi tạo bằng CLI `brain-hub`

```bash
# Cơ bản (dựng cấu trúc v2.2 + vault/.agents/hooks.json)
brain-hub init --vault "C:/Users/ten-ban/Obsidian/my-second-brain"

# Khuyên dùng: kèm hook global + always-on GEMINI.md + Claude Code
brain-hub init --vault "C:/Users/ten-ban/Obsidian/my-second-brain" --global --claude

# Tùy chọn: cài thêm skill cấp dự án cho 1 repo cụ thể
brain-hub init --vault "C:/Users/ten-ban/Obsidian/my-second-brain" --project-skill "C:/workspace/my-app"
```

CLI chỉ tạo các file seed (`INDEX.md`, `MAP.md`, `ACTIVITY.md`, `raw/_manifest.md`, `wiki/_conflicts.md`, `wiki/_bug-index.md`, `wiki/_bug-context-map.md`, `.agent/state.json`, `.agent/task-seen.json`, 7 file `pending/*.jsonl`) **khi chưa tồn tại** — an toàn chạy lại để nâng cấp skill/hooks trên vault cũ.

## 3. Cài skill global `oeb` (Antigravity)

```bash
brain-hub install-skill
```

Copy `skill/` vào `~/.gemini/config/skills/oeb/` (tự gỡ bản cũ `obsidian-second-brain` nếu còn). Kết hợp với block `<!-- OEB:BEGIN -->` trong `~/.gemini/config/GEMINI.md` (do `init --global` tạo), agent sẽ **luôn chủ động kích hoạt OEB** và báo trạng thái `[OEB]` 1–2 dòng ở mọi phiên làm việc kỹ thuật.

## 4. Cấu hình MCP filesystem & `VAULT_PATH`

Dùng `@modelcontextprotocol/server-filesystem`, **chỉ cấp quyền thư mục vault** (không dùng Local REST API):

- **Antigravity:** `~/.gemini/config/mcp_config.json`
- **Claude Code / Cursor:** mục `mcpServers` trong cấu hình client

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

Nạp `VAULT_PATH` (chọn 1 trong 3):
- PowerShell: `[Environment]::SetEnvironmentVariable("VAULT_PATH", "C:\Users\ten-ban\Obsidian\my-second-brain", "User")`
- bash/zsh: `export VAULT_PATH="$HOME/Obsidian/my-second-brain"`
- Hoặc ghi vào `AGENTS.md` / `CLAUDE.md` ở gốc repo:
  ```markdown
  - `VAULT_PATH`: `C:/Users/ten-ban/Obsidian/my-second-brain`
  - Đầu mỗi phiên: đọc `<VAULT_PATH>/.agent/rules.md` và tuân thủ quy trình 20 bước.
  ```

---

## 5. Cách hoạt động & cách xử lý từng chức năng

### 5.1. Quy trình 20 bước mỗi phiên (~800–1500 token đọc đầu phiên)
1. **Đầu phiên (Bước 1–5):** đọc `INDEX.md` (≤300 dòng) → `.agent/state.json` & `.agent/hook-state.json` → `.agent/pending/_index.md` (≤20 dòng) → file session mới nhất trong `.agent/sessions/` (≤200 token). Nếu có mục `pending` → **dừng chờ user duyệt** trước khi làm việc khác.
2. **Tra cứu & thiết kế (Bước 6–13):** đọc `wiki/_bug-index.md`, lọc tag `playbook` trong `INDEX.md`, mở tối đa 2–3 file liên quan → ghi **Brainstorm block** (kèm Proactive Recall + Loop Prevention) → **Grilling** nếu yêu cầu mơ hồ → **Project Check/Create Gate** (kiểm tra project cũ trước khi tạo mới).
3. **Thực thi & xác minh (Bước 14–17):** TDD sắt đá + YAGNI (Ponytail) + tra `ui-ux-pro-max` khi làm UI + kiểm tra **Loop Detection** trước mỗi lần thử fix → chạy **Application Checklist 22 mục**.
4. **Kết thúc phiên (Bước 18–20):** ghi `journal.md`, tự lưu playbook nếu đạt chuẩn `verified`, append ứng viên khác vào `pending/*.jsonl` → **hỏi user cuối phiên (`📝`)** → cập nhật `INDEX.md`, `MAP.md`, `state.json` (dọn `read_set: []`).

### 5.2. 3 tầng gợi nhớ lỗi & Hard Bug Protocol (5 giai đoạn)
- **Tầng 1 (`wiki/_bug-index.md`):** chuẩn hóa error message (bỏ path/line/ID) → grep theo signature hoặc domain.
- **Tầng 2 (`wiki/bugs/<slug>.md`):** đọc `root_cause`, `fix`, `prevention`, và **`eliminated`** (tuyệt đối không thử lại giả thuyết đã loại).
- **Tầng 3 (`wiki/_bug-context-map.md`):** **bắt buộc** kiểm tra `fix_works_when`, `fix_fails_when`, `similar_but_different` (`how_to_distinguish`) trước khi áp fix cũ; nếu ≥ 2 bug khớp mà không chắc → **HỎI USER**.
- **Lỗi khó (≥ 2/6 tiêu chí):** ghi đủ 5 giai đoạn vào `.agent/pending/bugs.jsonl` (triệu chứng → giả thuyết & loại trừ → root cause → phòng ngừa bằng regression test/guard + 3 tầng → chưng cất wiki khi user duyệt).

### 5.3. Loop Detection, Phase Reset & Pause xuyên phiên
- **5 loại loop:** `retry`, `oscillation`, `hypothesis`, `escalation`, `blind-patch`.
- **Trước mỗi lần thử fix**, kiểm tra 5 điều: trùng `hypotheses_tried`/`eliminated`, trùng `error_signatures_seen`, sửa cùng file ≥ 2 lần, phạm vi file mở rộng, hoặc `attempts_this_phase >= 3`.
- **Khi chạm ngưỡng:** DỪNG ngay, ghi `.agent/pending/loops.jsonl`, gửi báo cáo `⚠️ CHẠM NGƯỠNG THỬ NGHIỆM — CHUYỂN SANG HỢP TÁC` kèm **hướng CHƯA thử** và câu hỏi cụ thể.
- **Phase Reset:** khi user cung cấp thông tin mới thực sự → `phase++`, `attempts_this_phase = 0`, **giữ nguyên `attempts_total` và `eliminated`** (chỉ thử lại giả thuyết cũ khi khai báo rõ `retried_in_phase`).
- **Pause xuyên phiên:** user chọn tạm dừng → `status: "paused"`. Hook `on_stop.js` lưu vào `.agent/sessions/YYYYMMDD-HHMM.md`; đầu phiên sau `on_session_start.js` tự nạp `recovered_bug` và tăng `sessions_spanned++`.

### 5.4. Playbooks tự động có xác minh (`wiki/playbooks/`)
- **Ngoại lệ auto-save:** riêng `wiki/playbooks/<slug>.md` được phép tự ghi thẳng + cập nhật `INDEX.md` (chỉ thông báo 1 dòng `[OEB] 📌`) khi `verify` **pass** và **không** đang lỗi/loop.
- **Nhận biết task lặp lại:** task ≥ 3 bước đã `verify` → lưu ngay lần 1; task 2 bước → đếm qua `.agent/task-seen.json`, chạm `count >= 2` → tự lưu. Lệnh đơn 1 dòng không lưu; lệnh đặc thù 1 repo ghi ở `projects/<slug>/artifacts.md`.
- **Xác minh 2 chiều với Loop Detection:**
  - Chạy lại pass → `success_count++`, cập nhật `last_verified`.
  - Chạy lại lỗi hoặc kích hoạt Loop Detection → `fail_count++`, hạ `status: needs-review` (`broken` nếu `fail_count >= 2`) + link `bug_id` → **cấm chạy mù lần sau** cho tới khi sửa xong và cập nhật lại playbook (`[OEB] 🔄`).

### 5.5. Project Check/Create Gate
- Trước khi tạo project mới: kiểm tra `state.json.current_project`, liệt kê `projects/`, grep `INDEX.md`; tên gần giống → **HỎI USER**.
- Trigger (chốt tên mới / ADR đầu tiên / bắt đầu code production): tạo ngay đủ 5 file (`journal.md`, `decisions.md`, `lessons.md`, `artifacts.md`, `GLOSSARY.md`), cập nhật `INDEX.md`, `MAP.md`, `state.json.current_project`.
- Hook `on_stop.js` & `on_session_start.js` tự cảnh báo nếu `current_project` không có thư mục tương ứng hoặc nghi trùng slug.

### 5.6. Pending Queue (7 file `.jsonl` append-only) & Hỏi cuối phiên
- 7 file: `lessons`, `decisions`, `patterns`, `bugs`, `loops`, `self-corrections`, `conflicts`.
- **Không xóa dòng cũ, không ghi đè mục đã `approved`/`rejected`.** Trạng thái gập theo thứ tự dòng; khi đã `approved`/`rejected` mọi dòng sau cùng `id` bị bỏ qua.
- Cuối phiên: agent hỏi theo format `📝 Phiên này có N đề xuất ghi vào brain:` (`1 / 2 / all / none / xem chi tiết`). Đầu phiên sau: đọc `_index.md` và hỏi duyệt vào `wiki/`.

### 5.7. Hooks (0 token), `ACTIVITY.md` & Tách quyền sở hữu file
Để tránh xung đột hash giữa hook và agent, quyền ghi được tách tuyệt đối:

| Tác nhân | File ĐƯỢC ghi | Mục đích |
| :--- | :--- | :--- |
| **Hook** (`on_session_start.js`, `on_edit.js`, `on_stop.js`) | `ACTIVITY.md`, `.agent/hook-log.md`, `.agent/hook-state.json`, `.agent/pending/_index.md`, `.agent/sessions/*.md` | Ghi lịch sử hoạt động hiển thị ngay trên Obsidian (`SESSION_START`, `READ`/`WRITE`/`EDIT`/`MOVE`/`DELETE` gồm cả MCP `obsidian-vault`, `SESSION_STOP`), khôi phục `recovered_bug`, cảnh báo `project_warnings` & `index_stale`. |
| **Agent** (OEB) | `.agent/log.md`, `.agent/state.json`, `.agent/task-seen.json`, `.agent/pending/*.jsonl`, `INDEX.md`, `MAP.md`, `wiki/`, `projects/`, `raw/_manifest.md` | Ghi chép tri thức có kiểm tra SHA-256 precondition (shell `Get-FileHash`/`sha256sum`, fallback `mtime`+`size`+so nguyên văn khi không có shell). |

### 5.8. Chưng cất `raw/` → `wiki/` & Bảo trì định kỳ
- `raw/` là **chỉ ghi, không sửa nội dung gốc**; trạng thái (`pending` / `distilled` / `archived`) lưu ở `raw/_manifest.md`. Chưng cất xong chuyển sang `raw/_archived/` để link `source:` không gãy.
- Bảo trì mỗi 5 phiên (tùy chỉnh `maintenance_every` trong `.agent/state.json`): xem [MAINTENANCE-CHECKLIST.md](./MAINTENANCE-CHECKLIST.md).
- Vector DB: chưa dùng giai đoạn 1; chỉ cân nhắc khi vault > 1.000 note.

---

## 6. Khắc phục sự cố nhanh

- **Thiếu `.obsidian/` khi chạy `brain-hub init`:** mở thư mục đó bằng Obsidian (**Create new vault**) trước rồi chạy lại.
- **`CONFLICT` khi ghi file:** file bị sửa song song ngoài phiên; agent tự đọc lại, hợp nhất và thử lại tối đa 2 lần rồi hỏi user.
- **`INDEX.md` > 300 dòng:** xác nhận cho agent tách thành `INDEX.md` + `wiki/_index.md` + `projects/_index.md`.
- **Dùng Cursor / Codex không có hook:** chạy `brain-hub pending reindex` sau khi duyệt `pending/`.
- **Gỡ hook / rule global Antigravity:** xóa khóa `"oeb"` trong `~/.gemini/config/hooks.json` và block `<!-- OEB:BEGIN -->...<!-- OEB:END -->` trong `~/.gemini/config/GEMINI.md`.
