# Tự kiểm tra OEB v2.2 (`SELF-CHECK.md`)

Ngày kiểm tra: `2026-12-22`

## 1. 12 Anti-Hallucination Rules

| # | Quy tắc | Nơi thể hiện | Trạng thái |
| :--- | :--- | :--- | :--- |
| 1 | Không bịa API, tên file, đường dẫn, link `[[...]]` | `skill/SKILL.md` §1.1, §3; `validate` báo `0` link chết | Đạt |
| 2 | Không đoán màu/typography/UX — tra `ui-ux-pro-max` | `skill/SKILL.md` §1.2, §2 (bước 14); `references/self-correction-checklist.md` §3 | Đạt |
| 3 | Không code trước khi có test thất bại — TDD sắt đá | `skill/SKILL.md` §1.3, §2 (bước 13); `references/dev-loop.md` §3 | Đạt |
| 4 | Không thêm abstraction "để sau dùng" — YAGNI | `skill/SKILL.md` §1.4; `references/self-correction-checklist.md` §3 (Lite/Full/Ultra) | Đạt |
| 5 | Không áp fix cũ khi chưa kiểm tra Tầng 3 (Context) | `skill/SKILL.md` §1.5, §3; `references/bug-recall-3tier.md` §3 | Đạt |
| 6 | Không tuyên bố xong khi chưa chạy Application Checklist | `skill/SKILL.md` §1.6, §2 (bước 16); `references/self-correction-checklist.md` §2 (17 mục) | Đạt |
| 7 | Không tự suy diễn khi thiếu thông tin — HỎI USER | `skill/SKILL.md` §1.7, §2 (bước 12) | Đạt |
| 8 | Không đọc file ngoài `INDEX.md` (trừ phạm vi điều phối) | `skill/SKILL.md` §1.8, §4 | Đạt |
| 9 | Không ghi đè file khi hash không khớp | `skill/SKILL.md` §1.9, §4; `references/write-safety.md` | Đạt |
| 10 | Không tự ghi `wiki/` từ `pending/` khi chưa có duyệt | `skill/SKILL.md` §1.10, §3; `references/pending-queue.md` | Đạt |
| 11 | Không tiếp tục thử fix khi chạm ngưỡng Loop Detection | `skill/SKILL.md` §1.11, §3; `references/loop-detection.md` §2 | Đạt |
| 12 | Không thử lại giả thuyết đã có trong `eliminated` | `skill/SKILL.md` §1.12, §3; `references/loop-detection.md` §2–3 | Đạt |

## 2. Quy tắc Cấm tuyệt đối (15) & Bắt buộc (14)

- **Cấm tuyệt đối (15/15):** đủ trong `skill/SKILL.md` §3 — mỗi mục kèm lý do *"Vì sao"*.
- **Bắt buộc (14/14):** đủ trong `skill/SKILL.md` §3 — mỗi mục kèm lý do *"Vì sao"*.

## 3. Tính năng cốt lõi OEB v2.0

| Tính năng | Nơi thể hiện | Trạng thái |
| :--- | :--- | :--- |
| 3 tầng gợi nhớ lỗi (Symptom / Fix / Context) | `skill/references/bug-recall-3tier.md`; `wiki/_bug-index.md`, `wiki/_bug-context-map.md`, `wiki/bugs/*.md` | Đạt |
| Hard Bug Protocol 5 giai đoạn | `skill/references/bug-recall-3tier.md` §2; `examples/url-shortener/.agent/pending/bugs.jsonl` | Đạt |
| Loop Detection 3 lớp, 5 loại, xuyên phiên | `skill/references/loop-detection.md`; `hooks/on_session_start.js`, `hooks/on_stop.js`, `.agent/sessions/` | Đạt |
| Self-Correction 4 loại | `skill/references/self-correction-checklist.md` §1; `pending/self-corrections.jsonl` | Đạt |
| 8+ templates mới (`bug-note`, `self-correction`, `session-summary`, `loop-report`, `bug-index`, `bug-context-map`) | `templates/` | Đạt |
| CLI v2.0 (`--vault`, `--global`, `--claude`, `--project-skill`) | `bin/brain-hub.js`, `lib/*.js`, `package.json` (`2.0.0`) | Đạt |
| Ví dụ đầy đủ 2 bug giống signature khác root cause + loop xuyên phiên | `examples/url-shortener/` | Đạt |

## 4. Kết quả kiểm tra tự động thực tế

- `node bin/brain-hub.js validate examples/url-shortener --allow-no-obsidian`: **exit 0** — `INDEX: 31/300 dòng | pending: 3 | approved: 5 | rejected: 1 | link chết: 0`
- `node bin/brain-hub.js init` + `validate` trên vault tạm có `.obsidian/`: **exit 0** — `INDEX: 18/300 dòng | pending: 0 | link chết: 0` *(đã sửa 2 template `bug-index.md` / `bug-context-map.md` bỏ `[[...]]` trong comment mẫu)*
- Test `on_edit.js`: ghi nhận `recent_edited_files["wiki/bugs/test-bug.md"] = 2`, `index_stale: true`, exit `0`
- Test `on_stop.js`: tạo `.agent/sessions/YYYYMMDD-HHMM.md`, tái tạo `pending/_index.md` từ đủ 7 file `.jsonl`, exit `0`
- Test `on_session_start.js` (xuyên phiên, đã xóa `current_bug` khỏi `state.json` để kiểm tra nạp từ file session): **khôi phục thành công** `bug-20261222-001`, giữ `attempts=2`, `eliminated=H1`, tăng `sessions_spanned=2` *(đã bổ sung cắt UTF-8 BOM `\uFEFF` trong `readJsonSafe` của cả 3 hook)*
- Test cả 3 hook với stdin rác `"NOT JSON"`: **100% exit 0, stdout JSON hợp lệ**
- Test **Thử nghiệm có kiểm soát & Phase Reset** (`status: "paused"`, `phase: 2`, `attempts_total: 4`, `attempts_this_phase: 1`, `eliminated: [{"h":"H1","evidence":"E1","phase_eliminated":1}]`): `on_stop.js` → xóa `current_bug` → `on_session_start.js` khôi phục chính xác `status=paused`, `phase=2`, `attempts_total=4`, `attempts_this_phase=1`, `sessions_spanned=2`, `elim=H1 (phase 1)`
- `skill/SKILL.md`: **118 dòng** (< 220), frontmatter chỉ có `name`, `description`
- `.obsidian/` trong repo `c:\workspace\brain-hub`: **0**

## 5. Thử nghiệm có kiểm soát & Phase Reset (0→7)

- Đầy đủ mục 0→7 (5 kiểm tra trước mỗi lần thử, mẫu `⚠️ CHẠM NGƯỠNG THỬ NGHIỆM — CHUYỂN SANG HỢP TÁC`, Phase Reset giữ `attempts_total` & `eliminated`, ngoại lệ `retried_in_phase`, `status: "paused"`, 8 Nguyên tắc vàng): `skill/references/loop-detection.md`, `templates/loop-report.md`, `templates/session-summary.md`, `skill/references/state-schema.md`, `skill/SKILL.md`, `hooks/on_{session_start,stop}.js`.

## 6. Project Check/Create Gate & Hỏi cuối phiên (v2.1)

- **16 Anti-Hallucination Rules**, **18 Cấm tuyệt đối**, **15 Bắt buộc**, **quy trình 20 bước**, **Application Checklist 22 mục**: đầy đủ tại `skill/SKILL.md`, `skill/references/project-lifecycle.md`, `skill/references/self-correction-checklist.md`.
- **Hỏi user cuối phiên (`📝`) + duyệt đầu phiên sau:** `skill/references/pending-queue.md` §3.
- **Hook kiểm tra project tự động (`on_stop.js` + `on_session_start.js`) & `lib/validate.js`:** kiểm tra thiếu thư mục `projects/<slug>/` và nghi trùng slug, ghi `[WARN]` vào `hook-log.md` + `project_warnings` vào `hook-state.json` (tách quyền sở hữu file, không xung đột hash).

## 7. Always-On, `ACTIVITY.md` & Auto-Save Playbooks (v2.2)

- **Global Always-On Rule (`GEMINI.md`):** `lib/fsutil.js` (`upsertGlobalOebRule`) + `lib/init.js` (`--global`), đánh dấu `[OEB]` gọn trong phiên.
- **Lịch sử hoạt động `ACTIVITY.md` & `CHANGELOG.md`:** 3 hook tự ghi `SESSION_START`, `READ`/`WRITE`/`EDIT`/`MOVE`/`DELETE` (gồm cả `call_mcp_tool` cho MCP `obsidian-vault`), `SESSION_STOP`; self-check PASS.
- **Playbooks tự động có xác minh (`wiki/playbooks/`):** `skill/references/playbooks.md`, `templates/playbook.md`, `.agent/task-seen.json`, xác minh 2 chiều với Loop Detection (`verified` / `needs-review` / `broken`), ví dụ `examples/url-shortener/wiki/playbooks/node-sqlite-tdd-setup.md`; `validate` PASS (`0` lỗi, `0` link chết).
