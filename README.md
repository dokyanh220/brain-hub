<p align="center">
  <img src="./assets/logo.webp" alt="OEB brain-hub logo" width="180" />
</p>

<h1 align="center">OEB — Obsidian Experience Brain (v2.5.0)</h1>

<p align="center">
  <strong>@dokyanh/brain-hub</strong> — CLI, skill, templates, hooks và Local Slim MCP Server (5 tool, <code>node:sqlite</code> FTS5) giúp AI Agent tích lũy kinh nghiệm, gợi nhớ liên tưởng 3 tầng và vận hành đa máy / đa tầng (<code>project &gt; team? &gt; global</code>) trên <strong>Obsidian</strong>.
</p>

<p align="center">
  Tác giả: <strong>dokyanh</strong> · 0 dependency nặng · Không cần Python · Không cần Vector DB giai đoạn 1
</p>

<p align="center">
  🔗 Trang sản phẩm trên Agensi.io: <a href="https://www.agensi.io/skills/obsidian-experience-brain"><strong>Obsidian Experience Brain: AI Agent Skill | Agensi</strong></a>
</p>

---

## Mục lục

1. [Tổng quan chức năng (v2.4.0)](#1-tổng-quan-chức-năng-v240)
2. [Yêu cầu hệ thống](#2-yêu-cầu-hệ-thống)
3. [Cài đặt Obsidian & thiết lập Vault](#3-cài-đặt-obsidian--thiết-lập-vault)
4. [Các cách cài đặt CLI `brain-hub` và Skill `oeb`](#4-các-cách-cài-đặt-cli-brain-hub-và-skill-oeb)
5. [Các chế độ `init` (Cá nhân, 2 máy, Dự án, Team)](#5-các-chế-độ-init-cá-nhân-2-máy-dự-án-team)
6. [Cấu hình MCP `oeb-mcp` (5 tool) & `VAULT_PATH`](#6-cấu-hình-mcp-oeb-mcp-5-tool--vault_path)
7. [Cách sử dụng hằng ngày & tham chiếu lệnh CLI](#7-cách-sử-dụng-hằng-ngày--tham-chiếu-lệnh-cli)
8. [Cách AI Agent hoạt động bên trong OEB](#8-cách-ai-agent-hoạt-động-bên-trong-oeb)
9. [Cấu trúc Vault, phân quyền file & `.gitignore`](#9-cấu-trúc-vault-phân-quyền-file--gitignore)
10. [Khắc phục sự cố thường gặp](#10-khắc-phục-sự-cố-thường-gặp)
11. [Tài liệu chi tiết & lịch sử phiên bản](#11-tài-liệu-chi-tiết--lịch-sự-phiên-bản)

---

## 1. Tổng quan chức năng (v2.5.0)

> **Triết lý cốt lõi:** Agent tự động **"ghi chép"**, KHÔNG tự động **"phán xét"**. Mọi thay đổi tri thức chuẩn đều đi qua vùng đệm chờ bạn duyệt (trừ playbook đã `verify` pass & thoát loop).

| Nhóm chức năng | Mô tả ngắn |
| :--- | :--- |
| **Auto-Recall Harness (`PreInvocation`)** | Hook `on_prompt.js` tự gọi `recall` đầu mỗi tin nhắn (`invocationNum === 0`) — tự bắt **đổi chủ đề giữa phiên**, bơm top-3 note liên quan (chống lặp theo `(conversationId, note_id)`), trả `{}` (0 token) khi `MISS`. |
| **Layered Brain Router (`project > team? > global`)** | 1 server `oeb-mcp` duy nhất (5 tool) tự leo ngược từ `cwd` phát hiện `<repo>/.brain/`, hỗ trợ `teamVaults` trong `~/.oeb/config.json`, trả tổng **top-3** (≤ 600 token) kèm `override_warning` khi Project ghi đè rule `high`/`loop_prone` của Global. |
| **Local Slim MCP 5 tool (`oeb-mcp.js`)** | Thay thế `@modelcontextprotocol/server-filesystem` (~14 tool) bằng 5 tool (`recall`, `inspect_detail`, `capture_draft`, `reinforce`, `sync_status`) dùng `node:sqlite` FTS5 (0 dependency npm mới, fallback in-memory nếu Node < 22.5). |
| **Associative Recall & Confidence Gate** | Khớp `cues` song ngữ Việt+Anh + `tags` + FTS5 + đồ thị `[[wikilink]]` 1–2 hop + trọng số kinh nghiệm (`loop_prone`, `severity`, `success_count`). Lọc 3 mức: `HIGH` / `AMBIGUOUS` / `MISS`. |
| **OEB Hard Gate (`PreToolUse`)** | Chặn `write_file`/`edit_file` ở tầng runtime nếu agent chưa gọi `oeb-mcp/recall` trong phiên; tự mở khóa khi `recall` chạy xong; bypass tạm bằng `[no-oeb]` hoặc `bỏ qua oeb`. |
| **3 tầng gợi nhớ lỗi & Hard Bug Protocol** | Tầng 1 Symptom (`_bug-index.md`) → Tầng 2 Fix (`wiki/bugs/`) → Tầng 3 Context (`_bug-context-map.md`: `fix_works_when`, `fix_fails_when`, `similar_but_different`) + 5 giai đoạn ghi cả giả thuyết *sai*. |
| **Loop Detection & Phase Reset** | Phát hiện 5 loại vòng lặp xuyên phiên qua `.agent/sessions/`. Chạm ngưỡng → DỪNG báo cáo + đề xuất hướng chưa thử; chỉ reset `attempts_this_phase` khi có thông tin mới, giữ nguyên `attempts_total` & `eliminated`. |
| **Playbooks tự động có xác minh** | Task ≥ 3 bước đã `verify` pass → tự lưu thẳng vào `wiki/playbooks/` (báo 1 dòng `[OEB] 📌`); task 2 bước đếm qua `.agent/task-seen.json`; chạy lại lỗi/dính loop → hạ `needs-review`/`broken`. |
| **Đồng bộ 2 máy 0% Git conflict** | Chế độ `--multi-machine`: vùng đệm 1 file/draft (`raw/drafts/`), tín hiệu 1 file/sự kiện (`raw/signals/`), `.gitignore` tách Sync vs Local, tự sinh `INDEX.md` cục bộ, chặn secret/IP nội bộ trước khi ghi. |
| **Audit & lịch sử minh bạch** | `ACTIVITY.md` ở gốc vault do hook tự ghi (0 token, hiện ngay trên Obsidian) + [CHANGELOG.md](./CHANGELOG.md) theo dõi lịch sử phát triển skill. |

---

## 2. Yêu cầu hệ thống

- **Node.js ≥ 18** (khuyên dùng **Node ≥ 22.5 / 24** để bật `node:sqlite` FTS5 gốc; trên Node 18–21 server tự fallback quét JS in-memory).
- **Git** (cần nếu đồng bộ vault giữa 2 máy hoặc dùng Project Brain chung trong team).
- **Obsidian** (chỉ là giao diện xem/duyệt/biên tập ghi chú, không phải runtime của agent).
- **Không cần:** Python, `pip`, `sudo` (trên server Linux Debian công ty), Docker, Vector DB, hay Obsidian Local REST API.

---

## 3. Cài đặt Obsidian & thiết lập Vault

### 3.1. Cài đặt ứng dụng Obsidian
- **Windows:** tải bộ cài từ https://obsidian.md/download (hoặc `winget install Obsidian.Obsidian`).
- **macOS:** tải `.dmg` từ https://obsidian.md/download (hoặc `brew install --cask obsidian`).
- **Linux (desktop):** tải `.AppImage` / `.deb` / Flatpak từ https://obsidian.md/download.
- **Server Linux Debian không có GUI (no-sudo):** **không cần cài Obsidian** trên server — chỉ cần `git clone` repo vault về `~/second-brain` và chạy `oeb-mcp`!

### 3.2. Tự tạo Vault thủ công (bắt buộc làm 1 lần)
1. Mở **Obsidian** → chọn **Create new vault**.
2. Đặt tên (ví dụ `kupin-brain`) và chọn thư mục lưu:
   - Windows: `C:\Users\<ten-ban>\kupin-brain\kupin-brain`
   - macOS/Linux: `~/kupin-brain`
3. Xác nhận bên trong thư mục đã có thư mục ẩn **`.obsidian/`**.

> **Lưu ý:** CLI `brain-hub` và AI Agent **không bao giờ** tự tạo vault hay tạo/sửa `.obsidian/`.

### 3.3. (Khuyên dùng) Cài & cấu hình plugin Obsidian Git (trên máy Windows / macOS)
1. Mở Obsidian → **Settings → Community plugins → Browse** → tìm **Git** (Obsidian Git) → **Install → Enable**.
2. Vào mục **Automatic** và chỉnh:
   - **Use separate commit and push intervals:** `OFF`
   - **Auto commit-and-sync interval (minutes):** `30` (hoặc `0` nếu muốn tự bấm commit tay)
   - **Auto commit-and-sync after stopping file edits:** `ON`
   - **Start the automatic commit-and-sync timer from the latest commit:** `ON`
   - **Auto push interval (minutes):** `0`
   - **Auto pull interval (minutes):** `15`
   - **Auto commit-and-sync glob mode:** `Exclude matches`
3. Kéo xuống chỉnh thêm:
   - **Pull on startup:** `ON`
   - **Pull/Merge strategy:** `Rebase`

---

## 4. Các cách cài đặt CLI `brain-hub` và Skill `oeb`

### 4.1. Cài CLI `brain-hub`

**Cách A — Cài từ source GitHub (Windows / macOS / Linux — khuyên dùng):**
```bash
git clone https://github.com/dokyanh220/brain-hub.git
cd brain-hub
npm install
npm link
brain-hub --version   # Kết quả mong đợi: 2.5.0
```

**Cách B — Cài trên Server Linux Debian công ty (không có `sudo`):**
```bash
# Cài Node 24 user-space qua nvm (không cần sudo)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
source ~/.bashrc
nvm install 24

# Cài brain-hub
git clone https://github.com/dokyanh220/brain-hub.git ~/brain-hub
cd ~/brain-hub && npm install && npm link
brain-hub --version   # 2.4.0
```

**Cách C — Cài từ npm (sau khi publish lên npmjs):**
```bash
npm install -g @dokyanh/brain-hub
```

### 4.2. Cài đặt Skill `oeb`

| Cách cài | Lệnh | Khi nào dùng |
| :--- | :--- | :--- |
| **Global cho Antigravity (mặc định, khuyên dùng)** | `brain-hub install-skill` | Cài vào `~/.gemini/config/skills/oeb/` (tự gỡ bản cũ `obsidian-second-brain`). Mọi workspace đều thấy skill `oeb`. |
| **Cấp dự án (commit kèm repo cho team)** | `brain-hub install-skill --dir <repo>/.agents/skills/oeb` | Khi muốn teammate clone repo về là có sẵn skill `oeb` trong dự án. |
| **Tùy chỉnh đường dẫn bất kỳ** | `brain-hub install-skill --dir /duong-dan/tuy-chinh` | Dùng cho client/IDE khác. |

### 4.3. Cài đặt & sử dụng từ [Agensi.io](https://www.agensi.io/skills/obsidian-experience-brain)

**[Obsidian Experience Brain: AI Agent Skill | Agensi](https://www.agensi.io/skills/obsidian-experience-brain)** là trang phân phối chính thức của skill trên chợ **Agensi.io** (nền tảng phát hành và chia sẻ AI agent skill chuẩn `SKILL.md` & MCP).

Có 2 cách sử dụng skill từ Agensi.io:

1. **Kết nối qua Agensi MCP Connector (tiện nhất cho Claude / client hỗ trợ MCP từ xa):**
   - Mở trang skill trên Agensi.io: https://www.agensi.io/skills/obsidian-experience-brain
   - Đăng nhập / chọn lấy skill và làm theo hướng dẫn kết nối MCP của client bạn đang dùng.
   - Với client hỗ trợ Custom MCP Connector (ví dụ Claude), thêm endpoint MCP của Agensi: `https://mcp.agensi.io/mcp/auth` và xác thực tài khoản Agensi.
2. **Tải gói `SKILL.md` và cài thủ công vào Agent:**
   - Tải gói skill từ trang [Obsidian Experience Brain trên Agensi.io](https://www.agensi.io/skills/obsidian-experience-brain) (gồm `SKILL.md` và các thư mục tham chiếu đi kèm).
   - Đặt thư mục `oeb/` vào thư mục skills của AI Agent bạn dùng:
     - **Antigravity (global):** `~/.gemini/config/skills/oeb/`
     - **Cấp dự án (chia sẻ cho team):** `<repo>/.agents/skills/oeb/`
   - Khi mở cuộc chat mới, agent sẽ tự nhận diện `SKILL.md`; bạn có thể gọi trực tiếp bằng tên skill hoặc dùng kèm CLI `brain-hub` (§5–§6) để có thêm `oeb-mcp` 5 tool và hooks tự động.

---

## 5. Các chế độ `init` (Cá nhân, 2 máy, Dự án, Team)

### Kịch bản 1 — Cá nhân 1 máy (cơ bản)
```bash
brain-hub init --vault "C:/Users/<ten-ban>/kupin-brain/kupin-brain"
brain-hub install-skill
```
- Kiểm tra `.obsidian/` (thiếu → báo lỗi dừng ngay).
- Dựng cấu trúc thư mục (`raw/`, `wiki/bugs/`, `wiki/playbooks/`, `projects/`, `canvases/`, `.agent/`, `.agents/`, `templates/`).
- Copy `SKILL.md` → `.agent/rules.md`, 14 `references/`, 4 script hook (`on_session_start.js`, `on_pre_edit.js`, `on_edit.js`, `on_stop.js`), bộ templates.
- Tạo các file seed **chỉ khi chưa tồn tại** (an toàn chạy lại trên vault cũ).
- Ghi `vault/.agents/hooks.json` và lưu đường dẫn mặc định vào `~/.oeb/config.json`.

### Kịch bản 2 — Cá nhân 2 máy + Always-On + `oeb-mcp` (Khuyên dùng)
```bash
brain-hub init --vault "C:/Users/<ten-ban>/kupin-brain/kupin-brain" --global --multi-machine
brain-hub install-skill
```
Thêm vào so với Kịch bản 1:
- Ghi block `# OEB-IGNORE:BEGIN ... # OEB-IGNORE:END` vào `<vault>/.gitignore` (tách Sync vs Local → 0% Git conflict).
- Merge hook OEB (gồm cả `PreToolUse` Hard Gate) vào `~/.gemini/config/hooks.json`.
- Ghi always-on rule `<!-- OEB:BEGIN -->` vào `~/.gemini/config/GEMINI.md`.
- Thay MCP filesystem cũ (`obsidian-vault` / `obsidian-filesystem`) bằng **`oeb-mcp` (5 tool)** trong `~/.gemini/config/mcp_config.json`.

### Kịch bản 3 — Bật Claude Code hook trong vault
```bash
brain-hub init --vault "<path-to-vault>" --global --multi-machine --claude
```
Merge thêm cấu hình hook vào `<vault>/.claude/settings.json`.

### Kịch bản 4 — Bật Project Brain siêu gọn trong 1 repo code (`<repo>/.brain/`)
```bash
cd /duong-dan/toi/repo-du-an
brain-hub init-project .
# (Tùy chọn) cài kèm skill cấp dự án để commit cho team:
brain-hub install-skill --dir ./.agents/skills/oeb
```
- Tạo `.brain/{wiki/bugs, wiki/decisions, wiki/patterns, raw/drafts, raw/signals, .gitignore}` — **không cần `.obsidian/`**.
- Khi `oeb-mcp` nhận `cwd` nằm trong repo này: tự động phát hiện `.brain/` và xếp ưu tiên **`project > team? > global`**.

### Kịch bản 5 — Teammate mới join dự án (CHỈ dùng Project Brain, không có Global Brain)
1. Cài CLI `brain-hub` (§4.1) và `brain-hub install-skill` (nếu repo chưa commit sẵn `.agents/skills/oeb/`).
2. Trỏ `oeb-mcp` thẳng vào `<repo>/.brain` trong `mcp_config.json` (xem §6). Dùng như 1 brain duy nhất của dự án.

### Kịch bản 6 — Dùng đủ 3 tầng (`project > team > global`)
1. Bạn vẫn có Global Brain (`vaultPath` trong `~/.oeb/config.json`) và repo có `.brain/`.
2. Khai báo thêm mảng `teamVaults` (tùy chọn) trong `~/.oeb/config.json`:
   ```json
   {
     "vaultPath": "C:/Users/kyanh/kupin-brain/kupin-brain",
     "teamVaults": [
       { "name": "backend", "path": "C:/workspace/team-backend-brain" }
     ]
   }
   ```

---

## 6. Cấu hình MCP `oeb-mcp` (5 tool) & `VAULT_PATH`

### 6.1. Cấu hình `mcp_config.json` (Antigravity / Claude Code / Cursor)
Chạy `brain-hub init --global --multi-machine` sẽ tự ghi block này vào `~/.gemini/config/mcp_config.json`:

```json
{
  "mcpServers": {
    "oeb-mcp": {
      "command": "node",
      "args": [
        "C:/workspace/brain-hub/bin/brain-hub.js",
        "mcp",
        "--vault",
        "C:/Users/kyanh/kupin-brain/kupin-brain"
      ]
    }
  }
}
```

- Trên **Debian:** đổi sang `/home/<user>/brain-hub/bin/brain-hub.js` và `/home/<user>/second-brain`.
- Với **Claude Code / Cursor:** dán nguyên `"oeb-mcp"` vào mục `"mcpServers"` trong file cấu hình MCP của client.
- **Bắt buộc sau khi đổi cấu hình:** tải lại IDE / mở cuộc hội thoại mới để `oeb-mcp` có hiệu lực.

### 6.2. Test nhanh MCP không cần mở IDE
```bash
printf '{"jsonrpc":"2.0","id":1,"method":"tools/list"}\n' | brain-hub mcp --vault ~/second-brain
```
Thấy JSON liệt kê đủ 5 tool (`recall`, `inspect_detail`, `capture_draft`, `reinforce`, `sync_status`) là thành công.

### 6.3. Nạp `VAULT_PATH` (tùy chọn cho agent không dùng `GEMINI.md`)
- **PowerShell (lâu dài):** `[Environment]::SetEnvironmentVariable("VAULT_PATH", "C:\Users\ten-ban\kupin-brain\kupin-brain", "User")`
- **bash/zsh:** `export VAULT_PATH="$HOME/second-brain"`
- **Trong `AGENTS.md` / `CLAUDE.md` của repo:**
  ```markdown
  - `VAULT_PATH`: `<đường-dẫn-tới-vault>`
  - Đầu mỗi phiên: gọi `oeb-mcp/recall` trước khi thiết kế/code.
  ```

---

## 7. Cách sử dụng hằng ngày & tham chiếu lệnh CLI

### 7.1. Tham chiếu đầy đủ lệnh `brain-hub`

| Lệnh | Chức năng |
| :--- | :--- |
| `brain-hub --version` | In phiên bản CLI (`2.5.0`). |
| `brain-hub init --vault <path>` | Khởi tạo OEB cơ bản trong vault đã có `.obsidian/`. |
| `brain-hub init --vault <path> --global` | Thêm global `hooks.json` (`PreToolUse`/`SessionStart`/`PostToolUse`/`Stop`) + always-on `GEMINI.md`. |
| `brain-hub init --vault <path> --multi-machine` | Ghi vault `.gitignore` 2 máy + thay MCP bằng `oeb-mcp` 5 tool (khi kèm `--global`). |
| `brain-hub init --vault <path> --claude` | Merge hook vào `<vault>/.claude/settings.json`. |
| `brain-hub init --vault <path> --project-skill <repo>` | Cài thêm skill vào `<repo>/.agents/skills/oeb/`. |
| `brain-hub init-project [repoPath]` | Khởi tạo `<repo>/.brain/` siêu gọn (không cần `.obsidian/`). |
| `brain-hub install-skill [--dir <path>]` | Cài/cập nhật skill `oeb` (mặc định `~/.gemini/config/skills/oeb/`). |
| `brain-hub update [--latest \| --tag <tag> \| --check]` | Tự kéo bản mới từ GitHub (git clone hoặc npm global) và đồng bộ lại skill, rules, hooks, templates & global config đã bật. |
| `brain-hub mcp [--vault <path>]` | Chạy Local Slim MCP Server (stdio JSON-RPC 2.0). |
| `brain-hub drafts [vaultPath]` | Liệt kê các file draft đang chờ duyệt trong `raw/drafts/`. |
| `brain-hub validate [vaultPath] [--allow-no-obsidian]` | Kiểm tra cấu trúc, `INDEX.md` ≤ 300 dòng, JSON/JSONL/canvas, `current_project`, link `[[...]]` chết. |
| `brain-hub pending reindex [vaultPath]` | Tái tạo `.agent/pending/_index.md` từ 7 file `*.jsonl` (tương thích v2.2 / Cursor / Codex). |

### 7.2. Tự động cập nhật (`brain-hub update`)
```bash
brain-hub update --check        # Chỉ kiểm tra phiên bản hiện tại vs mới nhất
brain-hub update                # Cập nhật tới release tag semver mới nhất (vd: v2.5.0)
brain-hub update --latest       # Kéo HEAD mới nhất của nhánh main
brain-hub update --tag v2.5.0   # Chuyển tới đúng release tag chỉ định
```
- **Tự nhận diện chế độ:** nếu là repo `git clone` thì dùng `git` (chặn nếu working tree bẩn hoặc đang ở nhánh custom); chỉ tự chạy `npm install` khi `package.json`/`package-lock.json` đổi. Nếu cài qua `npm i -g` thì cài lại từ GitHub qua `npm install -g git+https://github.com/dokyanh220/brain-hub.git#<ref>`.
- **Đồng bộ an toàn:** tự re-spawn `brain-hub` mới sau khi cập nhật để đồng bộ `~/.gemini/config/skills/oeb/`, vault (`.agent/rules.md`, `references/`, `hooks/`, `templates/`, `.agents/hooks.json`), và các config đã bật sẵn (`GEMINI.md`, global `hooks.json`, `mcp_config.json`, `.claude/settings.json`). Không đụng tới dữ liệu user (`raw/`, `wiki/`, `state.json`, `.obsidian/`). Nếu chưa có vault thì bỏ qua phần vault nhẹ nhàng.
- **Lưu ý:** sau khi hooks hoặc `oeb-mcp` được cập nhật, hãy reload Antigravity/IDE để áp dụng.

### 7.3. Thao tác thường ngày của bạn
- **Code / debug bình thường:** cứ chat bình thường, **không cần gõ `/oeb`**. Rule `GEMINI.md` + Hard Gate sẽ tự buộc agent chạy qua `oeb-mcp/recall`.
- **Tạm bỏ qua Hard Gate cho 1 tin nhắn lặt vặt:** thêm `[no-oeb]` hoặc `bỏ qua oeb` vào prompt.
- **Duyệt kinh nghiệm mới:** chạy `brain-hub drafts`, mở `raw/drafts/` trong Obsidian; note nào ổn thì chuyển/chưng cất vào `wiki/` (giữ `cues:` Việt+Anh) rồi chuyển draft sang `raw/_archived/`.
- **Kiểm tra AI có dùng OEB không:** mở `ACTIVITY.md` ngay ở gốc vault trong Obsidian (thấy rõ `SESSION_START`, `RECALL`, `CAPTURE`, `REINFORCE`, `WRITE`, `DELETE`, `SESSION_STOP`).
- **Đồng bộ Git giữa 2 máy:** `oeb-mcp` tự `git pull --rebase --autostash` trước `recall` (mỗi 5 phút); trên Windows plugin Obsidian Git tự pull/sync nền. Xem hướng dẫn SSH Deploy Key / Fine-grained PAT chi tiết tại [docs/MULTI-MACHINE-SETUP.md](./docs/MULTI-MACHINE-SETUP.md).
- **Bảo trì định kỳ:** mỗi 5 phiên (tùy chỉnh `maintenance_every` trong `.agent/state.json`), làm theo [docs/MAINTENANCE-CHECKLIST.md](./docs/MAINTENANCE-CHECKLIST.md).

---

## 8. Cách AI Agent hoạt động bên trong OEB

```mermaid
flowchart TD
  Start["1. Hook SessionStart (0 token)\nNạp recovered_bug, pending, project_warnings\nGhi SESSION_START vào ACTIVITY.md"] --> Prompt["2. User gửi task kỹ thuật\n(không cần gõ /oeb)"]
  Prompt --> Gate{"3. Agent thử write_file/edit_file?\nHook PreToolUse (on_pre_edit.js)"}
  Gate -->|"Chưa recall & không có [no-oeb]"| Deny["DENY: [OEB HARD GATE]\nBắt gọi oeb-mcp/recall"]
  Deny --> Recall["4. Agent gọi oeb-mcp/recall(topic, error_signature, tags, cwd)"]
  Prompt --> Recall
  Recall --> Router["5. Layered Router + FTS5\n(git pull? → auto-gen INDEX.md? → cache.sqlite)\nƯu tiên: project > team? > global"]
  Router --> Conf{"Confidence Gate"}
  Conf -->|"HIGH"| Apply["Áp dụng kèm [[link]]\n(top-3, ≤ 600 token)"]
  Conf -->|"AMBIGUOUS"| Ask["Kiểm tra Tầng 3 / override_warning\n& HỎI USER"]
  Conf -->|"MISS"| Fresh["Nói 'Chưa có kinh nghiệm trong brain'\nKhông suy diễn bừa"]
  Apply --> Unlock["Hook PostToolUse (on_edit.js)\nMở khóa conversationId & ghi ACTIVITY.md"]
  Ask --> Unlock
  Fresh --> Unlock
  Unlock --> Work["6. Brainstorm → Project Gate → TDD/YAGNI\n(Loop Detection 5 kiểm tra + Phase Reset)"]
  Work --> Learn["7. Sau khi verify:\n• reinforce(worked/failed, new_cue?)\n• capture_draft(target: project|global) — chặn secret\n• Auto-save wiki/playbooks/ nếu pass & thoát loop"]
  Learn --> Stop["8. Hook Stop (0 token)\nLưu .agent/sessions/YYYYMMDD-HHMM.md\nKiểm tra current_project & ghi SESSION_STOP"]
```

### 5 điểm mấu chốt agent luôn tuân thủ
1. **3 Phản xạ Gợi nhớ:** gọi `recall` (a) trước khi lên plan, (b) ngay khi gặp lỗi/log lạ, (c) trước khi chạy task lặp lại (`tags=["playbook"]`).
2. **Không tự ghi đè tri thức chuẩn khi chưa duyệt:**
   - Khi có Project Brain (`.brain/`), `capture_draft` **chặn** nếu thiếu `target: "project" | "global"` — **không** tự ghi trùng vào cả 2 brain.
   - Mọi draft đi qua bộ lọc chặn token, private key, mật khẩu gán cứng và IP nội bộ (`10.x`, `192.168.x`).
3. **Chống sửa lỗi quay vòng (Loop Detection & Phase Reset):**
   - Trước mỗi lần thử fix kiểm tra 5 điều (trùng giả thuyết, trùng `error_signature`, sửa cùng file ≥ 2 lần, phạm vi mở rộng, `attempts_this_phase >= 3`).
   - Chạm ngưỡng → DỪNG báo cáo + đề xuất hướng chưa thử; chỉ reset `attempts_this_phase` khi bạn cung cấp thông tin mới (`phase++`), **không bao giờ** xóa `attempts_total` hay `eliminated`.
4. **Học lại cả sau khi dùng (`reinforce`):**
   - Ghi 1 file JSON riêng trong `raw/signals/` (0% Git conflict): `worked` → tăng `success_count` + học thêm `new_cue`; `failed` → tăng `fail_count` + hạ `needs-review` (`broken` nếu fail ≥ 2) để lần sau cấm chạy mù.
5. **Tốn 0 token cho tác vụ cơ học:** `INDEX.md`, `.agent/cache.sqlite` (FTS5), `ACTIVITY.md`, `.agent/sessions/`, `pending/_index.md` đều do code Node.js (`oeb-mcp` & hooks) tự sinh và tự cập nhật.

---

## 9. Cấu trúc Vault, phân quyền file & `.gitignore`

### 9.1. Global Vault (đầy đủ)
```text
vault/
├── INDEX.md                 # Tự sinh cục bộ bởi oeb-mcp (gitignored, ≤ 300 dòng)
├── ACTIVITY.md              # Audit log do hook ghi (gitignored, hiển thị trên Obsidian)
├── MAP.md                   # Đồ thị project ↔ wiki ↔ raw
├── raw/
│   ├── drafts/              # 1 file/draft (sync Git, 0% conflict)
│   ├── signals/             # 1 file JSON/sự kiện reinforce (sync Git, 0% conflict)
│   ├── ideas/ · web/ · inbox/ · _archived/
│   └── _manifest.md
├── wiki/
│   ├── patterns/ · decisions/ · lessons/ · tech/
│   ├── bugs/<slug>.md       # Bug note 3 tầng
│   ├── playbooks/<slug>.md  # Auto-save khi verify pass & thoát loop
│   ├── _bug-index.md        # Tầng 1 Symptom Index
│   ├── _bug-context-map.md  # Tầng 3 Context Map
│   └── _conflicts.md
├── projects/YYYY-MM-<slug>/ # journal, decisions (ADR), lessons, artifacts, GLOSSARY
├── canvases/                # Sơ đồ trực quan (không thay INDEX.md)
├── .agent/
│   ├── rules.md             # Bản copy skill/SKILL.md
│   ├── references/          # 14 tài liệu progressive disclosure
│   ├── hooks/               # on_session_start.js, on_pre_edit.js, on_edit.js, on_stop.js
│   ├── cache.sqlite         # FTS5 index cục bộ (gitignored, tái tạo < 200ms)
│   ├── state.json · hook-state.json · hook-log.md · log.md · task-seen.json
│   ├── sessions/            # Tóm tắt phiên YYYYMMDD-HHMM.md (gitignored)
│   └── pending/             # Tương thích v2.2 (7 file *.jsonl + _index.md)
├── .agents/hooks.json       # Đăng ký hook Antigravity
└── templates/               # Bộ mẫu ghi chú
```

### 9.2. Project Brain (`<repo>/.brain/` — siêu gọn, commit kèm repo)
```text
<repo>/.brain/
├── wiki/bugs/ · wiki/decisions/ · wiki/patterns/
├── raw/drafts/ · raw/signals/
└── .gitignore               # Bỏ qua .agent/cache.sqlite & INDEX.md
```

### 9.3. Tách quyền sở hữu file (chống xung đột hash)
- **Hook sở hữu độc quyền:** `ACTIVITY.md`, `.agent/hook-log.md`, `.agent/hook-state.json`, `.agent/pending/_index.md`, `.agent/sessions/*.md`.
- **`oeb-mcp` sở hữu:** `.agent/cache.sqlite`, `INDEX.md` (auto-gen), tạo file mới trong `raw/drafts/` & `raw/signals/`.
- **Agent ghi:** `wiki/` (khi user duyệt hoặc playbook verified), `projects/`, `.agent/state.json`, `.agent/log.md`, `.agent/task-seen.json`, `.agent/pending/*.jsonl`.

---

## 10. Khắc phục sự cố thường gặp

| Tình huống | Nguyên nhân & cách xử lý |
| :--- | :--- |
| `brain-hub init` báo thiếu `.obsidian/` | Bạn chưa mở thư mục đó bằng Obsidian. Mở Obsidian → **Create new vault** vào đúng thư mục (trên Debian không GUI thì chạy `mkdir -p ~/second-brain/.obsidian`). |
| Agent bị chặn `[OEB HARD GATE]` | Bình thường — hook ép agent gọi `oeb-mcp/recall` trước khi viết/sửa code. Thêm `[no-oeb]` vào prompt nếu muốn bỏ qua tạm 1 lượt. |
| `oeb-mcp` không hiện trong IDE | Đảm bảo đã tải lại IDE / mở hội thoại mới sau khi sửa `~/.gemini/config/mcp_config.json`, và thử lệnh test stdio ở §6.2. |
| `capture_draft` báo `blocked: true` (thiếu `target`) | Repo đang có `.brain/`. Hãy chọn rõ `target: "project"` (riêng repo) hoặc `target: "global"` (dùng chung). |
| `capture_draft` báo phát hiện dữ liệu nhạy cảm | Xóa/ẩn danh token, mật khẩu hoặc IP nội bộ (`10.x` / `192.168.x`) rồi gọi lại. |
| `git push -u origin main` báo `'origin' does not appear to be a git repository` | Chưa gắn remote GitHub. Chạy `git remote add origin <url-repo-private>` rồi `git push -u origin main`. |
| Muốn gỡ tạm Hard Gate / rule global | Xóa block `<!-- OEB:BEGIN -->...<!-- OEB:END -->` trong `~/.gemini/config/GEMINI.md` và xóa khóa `"oeb"` trong `~/.gemini/config/hooks.json`. |

---

## 11. Tài liệu chi tiết & lịch sử phiên bản

- [Hướng dẫn chi tiết (`docs/USER-GUIDE.md`)](./docs/USER-GUIDE.md)
- [Quản lý Vault 2 máy, SSH Deploy Key / PAT & MCP (`docs/MULTI-MACHINE-SETUP.md`)](./docs/MULTI-MACHINE-SETUP.md)
- [Checklist bảo trì định kỳ (`docs/MAINTENANCE-CHECKLIST.md`)](./docs/MAINTENANCE-CHECKLIST.md)
- [Báo cáo tự kiểm tra (`docs/SELF-CHECK.md`)](./docs/SELF-CHECK.md)
- [Hướng dẫn publish GitHub / npm / zip (`docs/PUBLISH.md`)](./docs/PUBLISH.md)
- [Lịch sử phát triển skill (`CHANGELOG.md`)](./CHANGELOG.md)
- [Kho tài liệu theo phiên bản (`docs/versions/`)](./docs/versions/README.md) — gồm snapshot **v2.2**, nghiên cứu **v2.3**, và thiết kế Layered Brain **v2.4**
- [Ví dụ dự án mẫu `url-shortener`](./examples/url-shortener/INDEX.md)

---

**Tác giả:** dokyanh
