<p align="center">
  <img src="./assets/logo.webp" alt="OEB brain-hub logo" width="180" />
</p>

<h1 align="center">OEB — Obsidian Experience Brain (v2.1)</h1>

<p align="center">
  <strong>@dokyanh/brain-hub</strong> — CLI, skill, templates và hooks vận hành <strong>Second Brain</strong> cá nhân trên <strong>Obsidian</strong> cho AI Agent (Antigravity, Claude Code, Cursor, Codex…).
</p>

<p align="center">
  Tác giả: <strong>dokyanh</strong>
</p>

---

## Mục lục

1. [OEB làm được gì?](#1-oeb-làm-được-gì)
2. [Yêu cầu hệ thống](#2-yêu-cầu-hệ-thống)
3. [Hướng dẫn cài đặt từng bước](#3-hướng-dẫn-cài-đặt-từng-bước)
4. [Hướng dẫn sử dụng hằng ngày](#4-hướng-dẫn-sử-dụng-hằng-ngày)
5. [Tham chiếu lệnh CLI `brain-hub`](#5-tham-chiếu-lệnh-cli-brain-hub)
6. [Cấu trúc vault & phân quyền file](#6-cấu-trúc-vault--phân-quyền-file)
7. [Khắc phục sự cố thường gặp](#7-khắc-phục-sự-cố-thường-gặp)
8. [Tài liệu tham khảo](#8-tài-liệu-tham-khảo)

---

## 1. OEB làm được gì?

> **Triết lý cốt lõi:** Agent tự động **"ghi chép"**, KHÔNG tự động **"phán xét"**. Người dùng luôn giữ quyền duyệt trước khi tri thức được đưa vào `wiki/`.

| Thành phần | Tác dụng thực tế |
| :--- | :--- |
| **3 tầng gợi nhớ lỗi** | **Tầng 1 — Nhớ lỗi** (`_bug-index.md`) → **Tầng 2 — Nhớ cách sửa** (`wiki/bugs/`) → **Tầng 3 — Nhớ ngữ cảnh** (`_bug-context-map.md`: `fix_works_when`, `fix_fails_when`, `similar_but_different`) để không áp fix cũ sai ngữ cảnh. |
| **Loop Detection & Phase Reset** | Phát hiện 5 loại vòng lặp sửa lỗi (xuyên phiên qua `.agent/sessions/`), chạm ngưỡng → **DỪNG** báo cáo và đề xuất hướng chưa thử; chỉ reset `attempts_this_phase` khi bạn cung cấp thông tin mới, không bao giờ xóa `attempts_total` hay `eliminated`. |
| **Project Check/Create Gate** | Tự kiểm tra `state.json`, `projects/`, `INDEX.md` trước khi tạo dự án mới (cấm tạo trùng, cấm code production khi chưa có project); hook `on_stop` & `on_session_start` tự cảnh báo nếu thiếu thư mục hoặc nghi trùng slug. |
| **Pending Queue (7 file `.jsonl`)** | Agent append ứng viên (`lessons`, `decisions`, `patterns`, `bugs`, `loops`, `self-corrections`, `conflicts`) ngay khi phát hiện; **hỏi cuối phiên** (`📝`) và **duyệt đầu phiên sau**. |
| **Tiết kiệm token (~800–1500/phiên)** | Đọc `INDEX.md` + `state.json` + `pending/_index.md` + session mới nhất; chỉ mở tài liệu tham chiếu khi cần (progressive disclosure). |
| **Hooks chạy ngoài agent (0 token)** | 3 script Node.js stdlib (`on_session_start.js`, `on_edit.js`, `on_stop.js`) tự nhắc pending, khôi phục bug xuyên phiên, kiểm tra lệch `INDEX.md`, ghi session summary. |
| **An toàn ghi file** | Kiểm tra SHA-256 precondition (có fallback `mtime` + `size` + so nguyên văn khi không có shell) và tách quyền sở hữu file giữa hook và agent. |

---

## 2. Yêu cầu hệ thống

- **Node.js ≥ 18** (dùng cho cả CLI `brain-hub` và 3 script hook — **không** cần cài Python).
- **Obsidian** (chỉ là giao diện xem/sửa ghi chú của bạn, không phải runtime của agent; không cần cài plugin đặc biệt).
- **MCP filesystem server** (`@modelcontextprotocol/server-filesystem`) — không dùng Obsidian Local REST API.
- **Chưa cần Vector Database** ở giai đoạn 1 (chỉ cân nhắc khi vault > 1.000 ghi chú).

---

## 3. Hướng dẫn cài đặt từng bước

### Bước 1 — Cài đặt CLI `brain-hub`

**Cách A — Cài từ source GitHub (khuyên dùng ngay lúc này):**

```bash
git clone https://github.com/dokyanh220/brain-hub.git
cd brain-hub
npm install
npm link
```

**Cách B — Cài từ npm (sau khi đã publish):**

```bash
npm install -g @dokyanh/brain-hub
```

Kiểm tra cài đặt thành công:

```bash
brain-hub --version
# Kết quả mong đợi: 2.1.0
```

---

### Bước 2 — Tự tạo vault thủ công trong Obsidian

1. Mở ứng dụng **Obsidian** → chọn **Create new vault**.
2. Đặt tên vault (ví dụ `my-second-brain`) và chọn vị trí lưu, ví dụ:
   - Windows: `C:\Users\ten-ban\Obsidian\my-second-brain`
   - macOS/Linux: `~/Obsidian/my-second-brain`
3. Xác nhận trong thư mục vừa tạo đã có thư mục ẩn **`.obsidian/`**.

> **Lưu ý:** OEB và AI Agent **không bao giờ** tự tạo vault hay tạo/sửa `.obsidian/`.

---

### Bước 3 — Khởi tạo cấu trúc OEB trong vault

Chạy lệnh `brain-hub init` trỏ tới thư mục vault bạn vừa tạo ở Bước 2:

```bash
# 1) Cài cơ bản (chỉ ghi cấu trúc OEB + vault/.agents/hooks.json cho Antigravity)
brain-hub init --vault "C:/Users/ten-ban/Obsidian/my-second-brain"

# 2) Khuyên dùng: thêm --global (nhắc OEB ở mọi repo Antigravity) và --claude (cho Claude Code)
brain-hub init --vault "C:/Users/ten-ban/Obsidian/my-second-brain" --global --claude

# 3) Tùy chọn: cài thêm skill cấp dự án cho 1 repo cụ thể
brain-hub init --vault "C:/Users/ten-ban/Obsidian/my-second-brain" --project-skill "C:/workspace/my-app"
```

*(Nếu bỏ qua `--vault`, CLI sẽ mở dấu nhắc để bạn nhập đường dẫn trực tiếp.)*

**Lệnh `init` làm gì?**
- Kiểm tra tồn tại `.obsidian/` (nếu thiếu → dừng ngay và báo lỗi).
- Tạo đầy đủ cây thư mục (`raw/`, `wiki/bugs/`, `projects/`, `canvases/`, `.agent/sessions/`, `.agent/pending/`, `.agent/hooks/`, `.agents/`, `templates/`).
- Copy `skill/SKILL.md` → `.agent/rules.md`, 12 file `skill/references/*` → `.agent/references/*`, 3 script hook → `.agent/hooks/*`, và toàn bộ `templates/*`.
- Tạo file seed (`INDEX.md`, `MAP.md`, `raw/_manifest.md`, `wiki/_conflicts.md`, `wiki/_bug-index.md`, `wiki/_bug-context-map.md`, `.agent/state.json`, `.agent/log.md`, 7 file `pending/*.jsonl` + `_index.md`) **chỉ khi chưa tồn tại** — an toàn chạy lại trên vault đã có ghi chú.
- Ghi đường dẫn vault mặc định vào `~/.oeb/config.json`.
- Ghi/merge `vault/.agents/hooks.json` (và merge `~/.gemini/config/hooks.json` nếu có `--global`; merge `vault/.claude/settings.json` nếu có `--claude`).

---

### Bước 4 — Cài đặt skill `oeb` cho AI Agent

**Với Antigravity (cài global — mặc định, khuyên dùng):**

```bash
brain-hub install-skill
```

Lệnh này copy toàn bộ `skill/` vào `~/.gemini/config/skills/oeb/` (và tự động gỡ bản cũ `obsidian-second-brain` nếu tồn tại). Mọi workspace mở bằng Antigravity đều sẽ nhận diện được skill `oeb`.

**Với Antigravity (cấp dự án riêng lẻ):** dùng cờ `--project-skill "<đường-dẫn-repo>"` ở Bước 3, hoặc copy `skill/` vào `<repo>/.agents/skills/oeb/`.

**Với Claude Code / Cursor / Codex:** xem Bước 6 bên dưới để thêm 2 dòng vào `CLAUDE.md` hoặc `AGENTS.md`.

---

### Bước 5 — Cấu hình MCP filesystem

Cấu hình `@modelcontextprotocol/server-filesystem` và **chỉ cấp quyền duy nhất thư mục vault** (không mở cả ổ đĩa, không dùng Local REST API):

- **Antigravity:** file `~/.gemini/config/mcp_config.json`
- **Claude Code / Cursor:** mục `mcpServers` trong cấu hình MCP của client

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

---

### Bước 6 — Nạp `VAULT_PATH`

Chọn **1 trong 3 cách** (khuyên dùng cách 3 cho các repo dự án quan trọng):

1. **Windows (PowerShell — lưu lâu dài cho user):**
   ```powershell
   [Environment]::SetEnvironmentVariable("VAULT_PATH", "C:\Users\ten-ban\Obsidian\my-second-brain", "User")
   ```
2. **macOS / Linux (`~/.bashrc` hoặc `~/.zshrc`):**
   ```bash
   export VAULT_PATH="$HOME/Obsidian/my-second-brain"
   ```
3. **Trong `AGENTS.md` / `CLAUDE.md` ở gốc repo dự án** (giúp agent tự động nạp OEB ngay từ đầu mỗi phiên):
   ```markdown
   ## OEB (Second Brain)
   - `VAULT_PATH`: `C:/Users/ten-ban/Obsidian/my-second-brain`
   - Đầu mỗi phiên: đọc `<VAULT_PATH>/.agent/rules.md` và tuân thủ quy trình 18 bước.
   ```

---

### Bước 7 — Xác nhận cài đặt hoàn chỉnh

```bash
brain-hub validate
```

Kết quả mong đợi:

```text
🔍 Kiểm tra vault: C:\Users\ten-ban\Obsidian\my-second-brain
   INDEX: 18/300 dòng | pending: 0 | approved: 0 | rejected: 0 | link chết: 0

✅ Vault hợp lệ, không phát hiện lỗi.
```

---

## 4. Hướng dẫn sử dụng hằng ngày

### 4.1. Luồng 1 phiên làm việc chuẩn (20 bước)

1. **Hook `on_session_start.js` tự chạy** (0 token agent): nhắc `VAULT_PATH`, số mục `pending` chưa duyệt, cờ `RECOVERED_BUG` (nếu phiên trước đang dở bug hoặc `paused`), cờ bảo trì và `index_stale`.
2. **Agent đọc đầu phiên (~800–1500 token):** `INDEX.md` → `.agent/state.json` → `.agent/pending/_index.md` → file mới nhất trong `.agent/sessions/`.
3. **Cổng duyệt `pending/`:** nếu có mục đang chờ duyệt, agent **dừng lại hỏi bạn** trước khi làm việc khác. Bạn trả lời cho từng mục:
   - `duyệt` → agent tạo note trong `wiki/`, cập nhật `INDEX.md`, append dòng `approved`.
   - `từ chối` → agent append dòng `rejected` kèm lý do (không xóa dòng cũ).
   - `để sau` → giữ nguyên `pending`.
4. **Trước khi code:** agent đọc `wiki/_bug-index.md` + `wiki/decisions/` + `wiki/patterns/`, viết **Brainstorm block** (kèm Proactive Recall & Loop Prevention) vào `projects/<current>/journal.md`, hỏi bạn nếu có giả định chưa rõ (**Grilling**), rồi mới viết test (TDD) và code (YAGNI).
5. **Trong & cuối phiên:** khi phát hiện bài học, quyết định, bug khó, loop hoặc sai suy luận → agent **append ngay** vào `.agent/pending/*.jsonl`, chạy **Application Checklist 22 mục**, **hỏi user cuối phiên** theo mẫu `📝 Phiên này có N đề xuất ghi vào brain:` (`1 / 2 / all / none / xem chi tiết`), cập nhật `INDEX.md`, `MAP.md` và `state.json`.
6. **Hook `on_stop.js` tự chạy** (0 token agent): tái tạo `.agent/pending/_index.md` (≤ 20 dòng) từ 7 file `.jsonl` và ghi tóm tắt phiên vào `.agent/sessions/YYYYMMDD-HHMM.md`.

---

### 4.2. Quét dự án có sẵn để lấy kinh nghiệm ban đầu (Bootstrap)

Khi lần đầu dùng OEB với một repo code cũ, chạy 1 phiên `không-code` bằng prompt sau (quét nông → sâu để không đốt token):

```text
Dùng skill oeb (loại task: không-code — bootstrap dự án có sẵn).
Quét nhanh repo hiện tại theo 3 tầng:
1) Cây thư mục cấp 1–2 + README + dependency/config
2) git log -n 30 --oneline
3) Tối đa 5 file lõi (entry point, schema, test mẫu)

KHÔNG đọc toàn bộ repo. KHÔNG bịa lý do nếu code/git không thể hiện.
Sau đó tạo projects/YYYY-MM-<slug>/ (artifacts.md, GLOSSARY.md, decisions.md dạng ADR hồi tố)
và append tối đa 5 ứng viên lessons/patterns vào .agent/pending/ để tôi duyệt.
```

---

### 4.3. Debug lỗi khó, Loop Detection & Phase Reset

- **Khi gặp lỗi:** agent tự tra `wiki/_bug-index.md` (Tầng 1) → mở `wiki/bugs/<slug>.md` (Tầng 2) → đối chiếu `wiki/_bug-context-map.md` (Tầng 3: `fix_works_when`, `fix_fails_when`, `how_to_distinguish`). Nếu ≥ 2 bug khớp hoặc không chắc ngữ cảnh → agent sẽ **hỏi bạn**.
- **Trước mỗi lần thử fix:** agent kiểm tra 5 điều (trùng giả thuyết, trùng error signature, sửa cùng file ≥ 2 lần, phạm vi phình dần, `attempts_this_phase >= 3`).
- **Khi chạm ngưỡng:** agent **DỪNG ngay** và gửi báo cáo:
  ```text
  ⚠️ CHẠM NGƯỠNG THỬ NGHIỆM — CHUYỂN SANG HỢP TÁC
  ```
  kèm những gì đã chắc chắn, giả thuyết đã loại và **các hướng CHƯA thử**.
- **Phase Reset:** khi bạn cung cấp thêm thông tin mới (stack trace đầy đủ, manh mối env/config, sửa giả định sai…), agent tăng `phase++`, đặt `attempts_this_phase = 0`, nhưng **giữ nguyên `attempts_total` và `eliminated`**.
- **Tạm dừng (`Pause`):** bạn chọn tạm dừng → agent lưu `status: "paused"`. Phiên sau `on_session_start.js` tự khôi phục đúng `phase`, `attempts_total` và `eliminated`.

---

### 4.4. Chưng cất ghi chú thô (`raw/` → `wiki/`)

1. Bất cứ lúc nào có ý tưởng hoặc đoạn trích web, bạn thả file `.md` vào `raw/inbox/`, `raw/ideas/` hoặc `raw/web/`.
2. Nhắn agent: *"Chưng cất các ghi chú mới trong `raw/`"*.
3. Agent trả lời 3 câu hỏi bắt buộc (liên kết `[[...]]`, giải quyết vấn đề gì, có mâu thuẫn không), tạo note `wiki/` (nếu đủ giá trị), chuyển file raw sang `raw/_archived/` (để link `source:` không gãy) và cập nhật `raw/_manifest.md` + `INDEX.md`.

---

### 4.5. Bảo trì định kỳ (mỗi 5 phiên)

- Mặc định sau mỗi **5 phiên** (`maintenance_every: 5` trong `.agent/state.json`), đầu phiên agent sẽ nhắc chạy checklist 7 mục ([docs/MAINTENANCE-CHECKLIST.md](./docs/MAINTENANCE-CHECKLIST.md)): raw > 7 ngày, wiki orphan, conflict chưa giải quyết, lệch `INDEX.md`, dự án thiếu lessons/decisions, `pending/` > 50 mục, cập nhật `last_cleanup`.
- Muốn đổi chu kỳ (ví dụ mỗi 3 hoặc 10 phiên): sửa trường `maintenance_every` trong `.agent/state.json`.
- Muốn gọi bảo trì ngay lập tức: nhắn *"Chạy bảo trì vault"* hoặc chạy `brain-hub validate`.

---

## 5. Tham chiếu lệnh CLI `brain-hub`

| Lệnh | Tác dụng |
| :--- | :--- |
| `brain-hub --version` | Hiển thị phiên bản CLI (`2.0.0`). |
| `brain-hub init --vault <path>` | Khởi tạo cấu trúc OEB trong vault Obsidian đã có `.obsidian/`. |
| `brain-hub init --vault <path> --global` | Kèm merge hook `"oeb"` vào `~/.gemini/config/hooks.json` (dùng cho mọi repo Antigravity). |
| `brain-hub init --vault <path> --claude` | Kèm merge hook vào `<vault>/.claude/settings.json` cho Claude Code. |
| `brain-hub init --vault <path> --project-skill <repo>` | Cài thêm skill cấp dự án vào `<repo>/.agents/skills/oeb/`. |
| `brain-hub install-skill [--dir <path>]` | Cài skill global `oeb` vào `~/.gemini/config/skills/oeb/` (tự gỡ bản cũ `obsidian-second-brain`). |
| `brain-hub validate [vaultPath]` | Kiểm tra cấu trúc, `.obsidian/`, `INDEX.md` ≤ 300 dòng, `pending/_index.md` ≤ 20 dòng, JSON/JSONL/canvas, link `[[...]]` chết. |
| `brain-hub validate <path> --allow-no-obsidian` | Kiểm tra vault mẫu (ví dụ `examples/url-shortener`) không có `.obsidian/`. |
| `brain-hub pending reindex [vaultPath]` | Tái tạo tất định `.agent/pending/_index.md` từ 7 file `*.jsonl` (hữu ích khi dùng Cursor/Codex không có hook). |

*(Nếu không truyền `[vaultPath]`, CLI tự tìm theo thứ tự: `VAULT_PATH` → `~/.oeb/config.json`.)*

---

## 6. Cấu trúc vault & phân quyền file

```text
vault/
├── INDEX.md                    # Bản đồ tổng (≤ 300 dòng), có mục ## Tags kiểm soát
├── MAP.md                      # Đồ thị project ↔ wiki ↔ raw
├── raw/                        # Kho đầu vào (chỉ ghi, KHÔNG sửa nội dung gốc)
│   ├── ideas/ · web/ · inbox/ · _archived/
│   └── _manifest.md            # Trạng thái pending / distilled / archived
├── wiki/                       # Kho tri thức đã duyệt
│   ├── patterns/ · decisions/ · lessons/ · tech/
│   ├── bugs/<bug-slug>.md      # Bug note đầy đủ 3 tầng (Symptom / Fix / Context)
│   ├── _bug-index.md           # Symptom Index (Tầng 1)
│   ├── _bug-context-map.md     # Context Map (Tầng 3)
│   └── _conflicts.md           # Xung đột tri thức
├── projects/
│   ├── _template.md
│   └── YYYY-MM-<slug>/         # journal.md, decisions.md, lessons.md, artifacts.md, GLOSSARY.md
├── canvases/                   # Sơ đồ trực quan (không thay INDEX.md)
├── .agent/
│   ├── rules.md                # Bản copy của skill/SKILL.md
│   ├── references/             # 12 tài liệu chi tiết (progressive disclosure)
│   ├── state.json              # Trạng thái phiên & current_bug (agent ghi)
│   ├── log.md                  # Audit trail, CONFLICT, Phase Reset (agent ghi)
│   ├── hook-state.json         # index_stale, recent_edited_files, recovered_bug (hook ghi)
│   ├── hook-log.md             # Audit edit & nhắc bảo trì (hook ghi)
│   ├── sessions/               # Tóm tắt phiên YYYYMMDD-HHMM.md (hook ghi)
│   ├── pending/                # 7 file *.jsonl (agent append) + _index.md (hook ghi)
│   └── hooks/                  # on_session_start.js, on_edit.js, on_stop.js
├── .agents/hooks.json          # Đăng ký hook Antigravity
└── templates/                  # Bộ mẫu ghi chú
```

**Tách quyền sở hữu để không bao giờ xung đột hash giữa hook và agent:**
- **Hook CHỈ ghi:** `.agent/hook-log.md`, `.agent/hook-state.json`, `.agent/pending/_index.md`, `.agent/sessions/*.md`.
- **Agent ghi:** `.agent/log.md`, `.agent/state.json`, `.agent/pending/*.jsonl` (append-only), `INDEX.md`, `MAP.md`, `wiki/`, `projects/`, `raw/_manifest.md`.

---

## 7. Khắc phục sự cố thường gặp

- **`brain-hub init` báo `Không tìm thấy thư mục .obsidian/`:** bạn chưa mở thư mục đó bằng Obsidian. Mở Obsidian → **Create new vault** vào đúng thư mục đó rồi chạy lại `brain-hub init`.
- **Agent báo `CONFLICT` khi ghi file:** file vừa bị bạn sửa trong Obsidian (hoặc tiến trình khác) trong lúc agent đang làm. Agent sẽ tự đọc lại, hợp nhất và thử lại tối đa 2 lần; bạn không bị mất dữ liệu.
- **`INDEX.md` vượt 300 dòng:** agent sẽ xin xác nhận để tách thành `INDEX.md` (tổng quan) + `wiki/_index.md` + `projects/_index.md`.
- **Dùng Cursor / Codex không có hook tự động:** chạy `brain-hub pending reindex` sau khi duyệt `pending/` hoặc nhờ agent tự tái tạo `_index.md`.
- **Muốn tạm tắt hoặc gỡ hook global Antigravity:** mở `~/.gemini/config/hooks.json`, đặt `"enabled": false` trong mục `"oeb"` hoặc xóa khóa `"oeb"`.

---

## 8. Tài liệu tham khảo

- [Hướng dẫn chi tiết (`docs/USER-GUIDE.md`)](./docs/USER-GUIDE.md)
- [Checklist bảo trì 7 mục (`docs/MAINTENANCE-CHECKLIST.md`)](./docs/MAINTENANCE-CHECKLIST.md)
- [Báo cáo tự kiểm tra (`docs/SELF-CHECK.md`)](./docs/SELF-CHECK.md)
- [Hướng dẫn publish GitHub & npm (`docs/PUBLISH.md`)](./docs/PUBLISH.md)
- [Ví dụ dự án mẫu `url-shortener` (2 bug giống signature khác root cause + loop xuyên phiên + Phase Reset)](./examples/url-shortener/INDEX.md)

---

**Tác giả:** dokyanh
