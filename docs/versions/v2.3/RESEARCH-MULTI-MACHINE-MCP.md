# OEB v2.3 (RFC / Nghiên cứu) — Kiến trúc Đa máy & Local Slim MCP (`oeb-mcp.js`)

- **Trạng thái:** Đã triển khai (Stable — `@dokyanh/brain-hub@2.3.0`)
- **Ngày lập:** `2026-12-31`
- **Kế thừa từ:** [OEB v2.2.0](../v2.2/OVERVIEW.md)
- **Phạm vi:** Sử dụng cá nhân song song trên **2 máy**: **Windows ở nhà** và **server Linux Debian công ty** (Remote Desktop, **không có `sudo`**).
- **Mục tiêu:** AI Coding Agent tự động gợi nhớ, liên tưởng (1–2 hop `[[wikilink]]`) và tích lũy kinh nghiệm xuyên 2 máy mà **không dính Git merge conflict**, **giảm mạnh Tool Schema Overhead**, không phụ thuộc mở port máy nhà và chống *memory poisoning*.

---

## 1. Sự thật kỹ thuật & Kinh tế học Token đã xác lập

1. **Deploy Vault = đồng bộ file `.md` thuần:** Obsidian chỉ là giao diện người dùng, không phải runtime. Thứ cần đồng bộ giữa 2 máy là kho Markdown kèm lớp giao tiếp cục bộ (Git + Local MCP).
2. **Bản chất "Second Brain":**
   - Còn là **Second Brain (Cloud-backed)** khi chỉ mình bạn sở hữu và vẫn trực tiếp duyệt/biên tập tri thức.
   - Biến thành **External Agent Memory** nếu giao toàn quyền cho AI tự ghi thẳng vào `wiki/` không kiểm duyệt (dễ sinh *memory poisoning*).
3. **Chi phí Token khi gọi qua mạng / MCP:**
   - Đọc nội dung từ ổ cứng local hay tải từ internet tốn **cùng lượng token nội dung** trong Context Window.
   - **Tool Schema Overhead:** `@modelcontextprotocol/server-filesystem` (~14 tool) tốn thêm ~1.200–2.000 token schema ở **mọi lượt chat**. Thay bằng **1 Local MCP Server chỉ 5 tool siêu gọn (`oeb-mcp.js`)** cắt giảm đáng kể chi phí nền; nếu giúp tránh được chỉ 1 lần sửa bug sai hướng (tốn vài nghìn token) thì **lãi token ròng**.
   - **MCP chỉ là ống dẫn (transport layer):** sự thông minh và khả năng liên tưởng nằm 100% ở **logic lọc/duyệt bên trong server** (YAML frontmatter, SQLite FTS5, đồ thị `[[wikilink]]`), không nằm ở bản thân giao thức MCP.
4. **Các mâu thuẫn kiến trúc đã loại bỏ:**
   - *Remote GitHub MCP + Local Vector DB:* không khả thi vì Remote API không tạo bản sao file trên đĩa để duyệt graph/FTS5 nhanh → **bắt buộc clone local** về từng máy.
   - *Push/pull liên tục theo giây:* dễ rate-limit và merge conflict → **chỉ đồng bộ theo sự kiện/phiên** (`pull` đầu phiên, `commit & push` sau khi tạo draft/duyệt).
   - *LLM vốn stateless:* cảm giác "AI tự liên tưởng như người" đạt được bằng cách **ẩn bước truy vấn graph xuống tool `recall`** và ép thành phản xạ bắt buộc trong `SKILL.md` / `GEMINI.md`.

---

## 2. Kiến trúc mục tiêu v2.3

```mermaid
flowchart LR
  subgraph Remote["Private GitHub Repo (Single Source of Truth)"]
    Repo["wiki/ · projects/ · raw/drafts/ · templates/ · .agent/rules.md"]
  end

  subgraph Home["Máy Windows (ở nhà)"]
    Obs["Obsidian UI + Obsidian Git"]
    HClone["Local Vault Clone"]
    HMCP["oeb-mcp.js (Node.js + node:sqlite FTS5)"]
    HAgent["AI Agent (Antigravity / IDE)"]
    Obs <--> HClone
    HClone <--> HMCP <--> HAgent
  end

  subgraph Work["Server Debian Công ty (no-sudo)"]
    WClone["~/second-brain (Local Clone)"]
    WMCP["oeb-mcp.js (Node.js + node:sqlite FTS5)"]
    WAgent["AI Agent (CLI / IDE)"]
    WClone <--> WMCP <--> WAgent
  end

  HClone <-->|"git pull --rebase / push"| Repo
  WClone <-->|"SSH Deploy Key / PAT 1 repo"| Repo
```

### 2.1. Tầng đồng bộ (Sync Layer — Private Git Repo)
- **Không phụ thuộc máy nhà:** tắt máy Windows ở nhà thì server Debian công ty vẫn có đủ 100% brain.
- **Đầu phiên / trước khi `recall`:**
  ```bash
  git -C ~/second-brain pull --rebase --autostash
  ```
- **Sau khi `capture_draft` hoặc duyệt vào `wiki/`:**
  ```bash
  git -C ~/second-brain add . && git -C ~/second-brain commit -m "oeb: capture draft" && git -C ~/second-brain push
  ```

### 2.2. Tầng truy xuất & Liên tưởng (Retrieval Layer — 2 cấp độ)
- **Cấp 1 (Mặc định, 0 dependency ngoài):** phân tích **YAML frontmatter + tiêu đề + SQLite FTS5 (`node:sqlite`)** kết hợp **duyệt đồ thị `[[wikilink]]` 1–2 hop**. Đáp ứng tức thì cho vault dưới ~1.000 file `.md`. *(Fallback quét JS thuần trong bộ nhớ nếu máy chạy Node < 22.5.)*
- **Cấp 2 (Tùy chọn sau này):** chỉ bật Vector DB nhẹ (ví dụ `sqlite-vec` + embedding) khi vault > 1.000 ghi chú hoặc có nhu cầu tìm ngữ nghĩa rõ ràng; **chỉ re-index file thay đổi** theo SHA-256 / `git diff`.

### 2.3. Vì sao chọn Node.js (`oeb-mcp.js`) thay vì Python (`oeb_mcp.py`)
- Trên **Windows nhà**, Python hiện chỉ là Microsoft Store alias (không thực thi được), trong khi Node.js v24 đã sẵn sàng và có **`node:sqlite` tích hợp FTS5**.
- Trên **Debian công ty không có `sudo`**, cài `python3-venv`/`pip` thường bị chặn quyền, còn Node.js (qua `nvm`/binary user-space) đã là yêu cầu sẵn của CLI `@dokyanh/brain-hub`.
- Một runtime duy nhất giúp dùng chung code parser, validator và CLI trên cả hai máy.

---

## 3. Đặc tả Local MCP Server `oeb-mcp.js` (5 tool siêu gọn, thay thế MCP filesystem)

Thay thế hoàn toàn `@modelcontextprotocol/server-filesystem` (~14 tool) bằng **`oeb-mcp.js` chỉ gồm 5 tool** (tối thiểu Tool Schema Overhead). Việc biên tập sâu hoặc duyệt draft sang `wiki/` thực hiện bằng **Obsidian UI** hoặc **CLI `brain-hub`**.

| Tool | Đầu vào chính | Hành vi bên trong server | Đầu ra (gọn token) |
| :--- | :--- | :--- | :--- |
| `recall` | `topic`, `tags[]`, `error_signature?`, `context?`, `hops=1..2` | Tự chạy `git pull` (nếu quá hạn), cập nhật FTS5 index cho file đổi hash, chạy **Associative Recall Engine** (§3.5): khớp `cues` + `tags` + FTS5 → xếp hạng theo trọng số kinh nghiệm → kéo tối đa 3 láng giềng 1–2 hop → lọc qua **Confidence Gate** (`HIGH` / `AMBIGUOUS` / `MISS`). | `confidence` + tóm tắt `Problem / Root Cause / Rule / Context` + tối đa 3 note liên đới (≤ 600 token), hoặc `[]` khi `MISS`. |
| `inspect_detail` | `note_id`, `section?` | Đọc sâu đúng section (hoặc toàn file) của 1 note đã được `recall` trả về. | Nội dung Markdown trích lọc. |
| `capture_draft` | `kind` (`lesson`\|`bug`\|`decision`\|`pattern`\|`playbook`\|`loop`\|`sc`), `title`, `cues[]`, `body`, `tags[]`, `related_notes[]` | Chạy bộ lọc **cảnh báo secret/dữ liệu nhạy cảm**, tạo **1 file riêng** trong `raw/drafts/YYYYMMDD-HHMM-<machine>-<kind>-<slug>.md` (`status: draft`, kèm `cues` Việt + Anh), tự nối `[[wikilink]]`, tùy chọn `git commit & push`. | Đường dẫn draft vừa tạo + trạng thái sync. |
| `reinforce` | `note_id`, `outcome` (`worked`\|`failed`), `new_cue?` | Củng cố ký ức sau khi áp dụng: `worked` → tăng `success_count`, cập nhật `last_verified`, bổ sung `new_cue` nếu có; `failed` → tăng `fail_count`, hạ `status: needs-review`/`broken`. Ghi vào file sự kiện riêng/cục bộ để 0% Git conflict. | Trạng thái tín nhiệm mới của `note_id`. |
| `sync_status` | *(rỗng)* | Kiểm tra `git status`, số draft đang chờ duyệt, thời điểm pull gần nhất, tình trạng FTS5 index. | JSON trạng thái gọn ~50 token. |

### 3.5. Động cơ Gợi nhớ Liên tưởng kiểu Não người (Associative Recall Engine)

Thay vì search từ khóa máy móc hay để LLM tự suy diễn linh tinh, `recall` mô phỏng đúng 4 cơ chế của trí nhớ kỹ sư senior:

1. **Tín hiệu gợi nhớ song ngữ (`cues`):**
   - Mỗi note trong `wiki/` (bug, lesson, playbook, pattern) có trường frontmatter `cues:` chứa **3–8 cụm tín hiệu ngắn cả tiếng Việt lẫn tiếng Anh** (ví dụ: `["SQLITE_BUSY", "database is locked", "khóa DB", "test song song", "thiếu ROLLBACK"]`).
   - `recall` chấm điểm ưu tiên `cues` + `tags` trước FTS5 toàn văn → bắt trúng "trường hợp quen" dù khác cách diễn đạt mà **chưa cần Vector DB**.
2. **Spreading Activation có trọng số kinh nghiệm:**
   - Công thức xếp hạng ưu tiên ký ức đã kiểm chứng: **`loop_prone` / `severity: high`** (*ca đau thì nhớ lâu*) + **`success_count`** (*đã đúng nhiều lần*) + **`recency`** (*xác minh gần đây*).
   - Note có `status: needs-review` hoặc `broken` bị **hạ điểm mạnh và gắn cờ cảnh báo** (cấm áp dụng mù).
   - Kéo theo tối đa **3 láng giềng 1–2 hop** ưu tiên các cạnh `similar_but_different`, `gotchas`, `decisions`.
3. **Confidence Gate 3 mức (chống suy luận linh tinh):**
   - **`HIGH`:** khớp `cues` mạnh + ngữ cảnh khớp `works_when` → gợi ý áp dụng thẳng kèm trích dẫn `[[note]]`.
   - **`AMBIGUOUS`:** khớp ≥ 2 bug/note khác nhau hoặc thiếu thông tin ngữ cảnh → trả về `how_to_distinguish` và **ép hỏi user / kiểm tra phân biệt** trước khi sửa.
   - **`MISS`:** điểm dưới ngưỡng tối thiểu → trả rỗng `[]` kèm thông báo **`"Chưa có kinh nghiệm trong brain"`** — tuyệt đối không nhồi 3 note rác để AI suy diễn bừa.
4. **3 Phản xạ Gợi nhớ chuẩn hóa trong `SKILL.md`:**
   - **Phản xạ 1 — Trước khi lên plan / thiết kế:** gọi `recall(topic, tags)` theo domain + stack.
   - **Phản xạ 2 — Ngay khi gặp lỗi / log bất thường:** gọi `recall(error_signature, context)` để đối chiếu 3 tầng lỗi.
   - **Phản xạ 3 — Trước khi làm task lặp lại:** gọi `recall(topic, tags=["playbook"])` để chạy đúng quy trình đã kiểm chứng, rồi gọi `reinforce` sau khi `verify`.

---

## 4. Chống Git Merge Conflict & Chống Memory Poisoning

### 4.1. Vùng đệm: 1 file riêng mỗi draft (thay cho 7 file `.jsonl` dùng chung)
- **Vấn đề ở v2.2:** 2 máy cùng append vào 1 file `.agent/pending/lessons.jsonl` sẽ tạo **merge conflict** ở dòng cuối khi `git pull --rebase`.
- **Giải pháp v2.3:** mỗi ứng viên là **1 file Markdown độc lập** tại `raw/drafts/YYYYMMDD-HHMM-<machine>-<id>.md` với frontmatter `status: draft` (bán tự động — AI **không** ghi thẳng vào `wiki/` để chống *memory poisoning*).
- Tên file gắn timestamp + mã máy → **xác suất đụng tên giữa 2 máy = 0%**.
- Khi bạn duyệt (qua Obsidian hoặc `brain-hub approve`): di chuyển/chưng cất sang `wiki/` và chuyển draft sang `raw/_archived/` (hoặc đánh `status: rejected`).

### 4.2. Chính sách `.gitignore` trong Vault (Sync Git vs Local từng máy)

| Nhóm file | Đồng bộ Git? | Lý do |
| :--- | :---: | :--- |
| `wiki/`, `projects/`, `raw/drafts/`, `raw/_archived/`, `canvases/`, `templates/`, `.agent/rules.md`, `.agent/references/` | **Có (Sync)** | Tri thức cốt lõi và draft cần chia sẻ xuyên 2 máy. |
| `INDEX.md` | **Không (Local auto-gen)** | `oeb-mcp.js` tự sinh lại `INDEX.md` cục bộ từ YAML frontmatter sau mỗi lần `pull`/khởi động → **0% conflict trên `INDEX.md`**, vẫn giữ nguyên trải nghiệm đọc trong Obsidian. |
| `.agent/cache.sqlite` (FTS5 index) | **Không (Local)** | File nhị phân tái tạo tự động trong < 200 ms từ `.md`. |
| `.agent/state.json`, `.agent/hook-state.json`, `.agent/hook-log.md`, `.agent/sessions/`, `.agent/task-seen.json`, `ACTIVITY.md` | **Không (Local)** | Trạng thái phiên đặc thù từng máy; sync chung sẽ conflict ở mọi phiên. |
| `.obsidian/workspace*.json`, `.obsidian/cache` | **Không (Local)** | Bố cục cửa sổ cục bộ của Obsidian. |

---

## 5. Bảo mật 2 môi trường (Máy nhà ↔ Server Debian công ty)

1. **Nguyên tắc đặc quyền tối thiểu khi xác thực Git (Debian no-sudo):**
   - **Không** dùng Personal Access Token toàn tài khoản GitHub trên máy công ty.
   - Dùng **1 SSH Deploy Key (có quyền write)** hoặc **Fine-grained PAT giới hạn duy nhất 1 Private Repo vault**, lưu trong `~/.ssh/` với quyền `chmod 600`.
2. **Quy tắc ẩn danh bắt buộc trước khi `capture_draft`:**
   - **Cấm tuyệt đối** ghi API key, token, mật khẩu, IP/hostname nội bộ, tên khách hàng, hoặc đoạn code nghiệp vụ độc quyền công ty vào vault.
   - Chỉ lưu **nguyên lý kỹ thuật, error signature đã chuẩn hóa, và mẫu trừu tượng**.
   - `capture_draft` tích hợp bước quét regex cơ bản (API key, Bearer token, private key header, IP nội bộ `10.x`/`192.168.x`) — phát hiện nghi ngờ thì **từ chối ghi** và báo user.

---

## 6. Lộ trình nâng cấp v2.2.0 → v2.3.0 (khi bắt đầu triển khai)

1. **Giai đoạn 1 — Core `oeb-mcp.js`:** cài đặt giao thức MCP stdio bằng Node.js (5 tool: `recall`, `inspect_detail`, `capture_draft`, `reinforce`, `sync_status`), FTS5 index bằng `node:sqlite` + Associative Recall (`cues`, trọng số kinh nghiệm, Confidence Gate `HIGH`/`AMBIGUOUS`/`MISS`), tự sinh `INDEX.md` cục bộ.
2. **Giai đoạn 2 — Migration vùng đệm & `.gitignore`:** script `brain-hub migrate-v23` chuyển các mục chưa duyệt từ `.agent/pending/*.jsonl` sang `raw/drafts/*.md` và cập nhật `.gitignore` của vault.
3. **Giai đoạn 3 — CLI `brain-hub init --multi-machine`:** hỗ trợ khai báo Git remote, cài `oeb-mcp.js` vào `mcp_config.json` (thay thế `@modelcontextprotocol/server-filesystem`), kiểm tra kết nối SSH/Git trên cả Windows và Debian no-sudo.
4. **Tiêu chí nghiệm thu:**
   - Test mô phỏng 2 bản clone cùng `capture_draft` song song rồi `pull --rebase` & `push` → **0 merge conflict**.
   - `recall` trả về đúng Tầng 3 Context (`fix_works_when` / `fix_fails_when`) + liên kết 1–2 hop dưới **100 ms** và **≤ 600 token**.
   - Bộ lọc secret chặn được 100% mẫu token/private key thử nghiệm trước khi ghi file.
