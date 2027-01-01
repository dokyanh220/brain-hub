# Changelog — OEB (`@dokyanh/brain-hub`)

Lịch sử phát triển và thay đổi của skill/CLI OEB (xem thêm `git log`).

## [2.6.0] - 2027-01-01
- **Siết Confidence Gate & `AUTO_RECALL` (`mcp/indexer.js`, `hooks/on_prompt.js`):** thêm `COMMON_STOPWORDS`, giới hạn boost FTS5 tối đa `2.5`, yêu cầu cue đơn không nằm trong stopword (hoặc khớp ≥ 2 token), nâng ngưỡng `MISS` lên `match_score < 4.0`, và chỉ tự bơm tối đa **top-2** note khi `HIGH` hoặc `match_score >= 5.0`.
- **Sửa `SESSION_STOP` & theo dõi file theo phiên (`hooks/on_edit.js`, `hooks/on_stop.js`):** lưu `session_edited_files` theo `conversationId`, ghi `ws=<basename(cwd)>` khi khác thư mục vault, đếm đúng `touched` trong phiên và thêm cảnh báo `SCOPE_WARN(files>5)`.
- **Cold start & Git sync không chặn (`mcp/indexer.js`):** `maybeGitPull()` chạy nền (`detached: true`, `unref()`) mặc định và cache `last_git_pull_ts` trong `hook-state.json` để giảm cold start của `oeb-mcp/recall`.
- **Thêm lệnh `brain-hub update [--latest | --tag <tag> | --check]` (`lib/update.js`, `bin/brain-hub.js`):** hỗ trợ cả **git clone** (chặn working tree bẩn / nhánh custom, tự chạy `npm install` khi lockfile/package.json đổi) và **global npm** (lấy ref từ GitHub API & cài qua `npm install -g git+...`), sau đó tự re-spawn `--sync-only` để đồng bộ skill/rules/hooks/templates/config.
- **Tài liệu & kiểm thử:** cập nhật `skill/SKILL.md`, `skill/references/dev-loop.md`, `README.md`, thêm `scripts/bench-capture.mjs`, `docs/BENCHMARK-V2.6*.md`, báo cáo benchmark v2.5/v2.6, `test/update.test.mjs`, và **Test 9** trong `test/oeb-mcp.test.mjs`.

## [2.5.0] - 2027-01-01
- Thêm hook **`PreInvocation` (`hooks/on_prompt.js`)**: tự động chạy `oeb-mcp/recall` khi user đổi chủ đề giữa phiên (`invocationNum === 0`), tự bơm top-3 note liên quan (≤ 400 token), **chống lặp** theo `(conversationId, note_id)` trong `.agent/hook-state.json`, trả `{}` khi `MISS`.
- Dọn nhiễu **`hooks/on_stop.js`**: chỉ lưu 1 file session theo `conversationId` khi có `current_bug` mở, chỉ ghi `SESSION_STOP` vào `ACTIVITY.md` khi có thay đổi thật (`last_stop_sig`).
- Thêm **Test 8** kiểm chứng topic-shift auto-recall, dedupe, `invocationNum: 1` skip và clean `on_stop.js`.

## [2.4.0] - 2026-12-31
- Nâng cấp `mcp/oeb-mcp.js` thành **Layered Brain Router** (vẫn 1 server, 5 tool, 0 dependency mới): tự phát hiện `<repo>/.brain/` (hoặc `.oeb-project/`) qua `cwd`, hỗ trợ `teamVaults` tùy chọn trong `~/.oeb/config.json`, ưu tiên **`project > team > global`**.
- Tiền tố `note_id` rõ tầng (`project:`, `team:<name>:`, `global:`), tổng `recall` giữ nguyên top-3 (≤ 600 token), phát sinh `override_warning` khi Project ghi đè rule `high`/`loop_prone` của Global.
- Chống nhiễm chéo tri thức: bắt buộc chỉ định `target: "project" | "global"` trong `capture_draft` khi repo có `.brain/`.
- Thêm lệnh CLI `brain-hub init-project [repoPath]` tạo `<repo>/.brain/` siêu gọn (không cần `.obsidian/`).

## [2.3.0] - 2026-12-31
- Thêm Local Slim MCP Server `mcp/oeb-mcp.js` + `mcp/indexer.js` (**0 dependency mới**, `node:sqlite` FTS5 + JSON-RPC 2.0 stdio thuần) với 5 tool: `recall`, `inspect_detail`, `capture_draft`, `reinforce`, `sync_status`.
- Thêm **Associative Recall Engine** (`cues` song ngữ Việt+Anh, Spreading Activation theo trọng số kinh nghiệm, Confidence Gate `HIGH`/`AMBIGUOUS`/`MISS`), bộ lọc chặn secret/IP nội bộ, và tự sinh `INDEX.md` cục bộ.
- Thêm chế độ 2 máy (`brain-hub init --multi-machine`, `brain-hub mcp`, `brain-hub drafts`): tách `.gitignore` Sync vs Local, vùng đệm 1 file/draft (`raw/drafts/`) và tín hiệu `raw/signals/` đảm bảo 0% Git merge conflict.

## [2.2.0] - 2026-12-30
- Thêm **Playbooks tự động có xác minh** (`wiki/playbooks/`, `skill/references/playbooks.md`, `templates/playbook.md`, `.agent/task-seen.json`): tự nhận biết task lặp lại, auto-save khi `verify` pass & thoát loop, thông báo 1 dòng `[OEB] 📌`, tự hạ trạng thái `needs-review`/`broken` khi chạy lại gặp lỗi hoặc dính Loop Detection.

## [2.1.1] - 2026-12-29
- Thêm `ACTIVITY.md` ở gốc vault do 3 hook (`on_session_start`, `on_edit`, `on_stop`) tự động ghi (hiển thị trên Obsidian, không xung đột hash với agent).
- Mở rộng `PostToolUse` matcher bắt thêm `call_mcp_tool` cho MCP `obsidian-vault` (`READ`, `WRITE`, `EDIT`, `MOVE`, `DELETE`).
- Thêm global always-on rule `~/.gemini/config/GEMINI.md` khi chạy `brain-hub init --global`.

## [2.1.0] - 2026-12-22
- Thêm **Project Check/Create Gate** (`skill/references/project-lifecycle.md`), quy trình 20 bước, Application Checklist 22 mục, 16 Anti-Hallucination Rules.
- Thêm hỏi user cuối phiên (`📝 Phiên này có N đề xuất ghi vào brain:`) + duyệt đầu phiên sau.
- Hook `on_stop.js` & `on_session_start.js` tự kiểm tra thiếu thư mục `current_project` và nghi trùng slug.

## [2.0.0] - 2026-12-22
- Thêm 3 tầng gợi nhớ lỗi (`_bug-index.md`, `wiki/bugs/`, `_bug-context-map.md`), Hard Bug Protocol 5 giai đoạn, Recall Engine 3 lớp.
- Thêm Loop Detection 3 lớp + **Phase Reset** + khôi phục `paused` xuyên phiên qua `.agent/sessions/`.
- Thêm Self-Correction 4 loại, 7 file `.agent/pending/*.jsonl`, CLI `@dokyanh/brain-hub` và 3 hook Node.js.

## [1.0.0] - 2026-12-22
- Khởi tạo gói skill Obsidian Second Brain đầu tiên, templates, hướng dẫn sử dụng và ví dụ `url-shortener`.
