---
name: oeb
description: OEB (Obsidian Experience Brain) v2.4 — Second Brain trên Obsidian với Layered Brain Router (project > team? > global), Local Slim MCP 5 tool (node:sqlite FTS5 + Associative Recall + Confidence Gate), 3 tầng gợi nhớ lỗi, Loop Detection có Phase Reset, Playbooks tự động, Project Gate, và đồng bộ 2 máy không Git conflict. LUÔN chủ động kích hoạt cho mọi phiên làm việc dự án, thiết kế, debug, code (không cần user nhắc tên OEB).
---

# OEB — Obsidian Experience Brain (v2.4)

> Tác giả: **dokyanh**

Bản gốc skill nằm tại `.agent/rules.md` trong vault. **Agent tự động ghi chép, KHÔNG tự động phán xét.** Chi tiết schema, checklist và mẫu báo cáo nằm trong `.agent/references/*.md` — chỉ mở khi bước hiện tại cần (progressive disclosure).

## 0. Khởi động, `VAULT_PATH` và phạm vi

- **Xác định `VAULT_PATH`:** đọc từ `VAULT_PATH`, `~/.oeb/config.json`, `AGENTS.md`/`CLAUDE.md`, hoặc người dùng cung cấp. Nếu thiếu → **hỏi user**, không đoán.
- **Tạo/kiểm tra vault:** người dùng tự tạo vault bằng Obsidian (để sinh `.obsidian/`). Agent có thể tạo cấu trúc thư mục con bên trong *sau khi* đã có `.obsidian/` và user yêu cầu; **không** tự tạo hay sửa `.obsidian/`.
- **Cài đặt:** mặc định global (`~/.gemini/config/skills/oeb/`), hỗ trợ project-level (`<repo>/.agents/skills/oeb/`).
- **3 tầng gợi nhớ lỗi:** **Tầng 1 — Nhớ lỗi** (`_bug-index.md`) → **Tầng 2 — Nhớ cách sửa** (`wiki/bugs/<slug>.md`) → **Tầng 3 — Nhớ ngữ cảnh** (`_bug-context-map.md`: `fix_works_when`, `fix_fails_when`, `similar_but_different`).
- **Project Gate:** trước khi tạo project mới, kiểm tra `state.json.current_project`, `projects/`, `INDEX.md`; chỉ tạo mới khi chắc chắn chưa tồn tại.
- **Playbooks tự động (có xác minh):** với task lặp lại đã `verify` pass & không lỗi/loop, được tự ghi thẳng `wiki/playbooks/<slug>.md` + thông báo 1 dòng `[OEB] 📌` (xem `.agent/references/playbooks.md`).
- **3 Phản xạ Gợi nhớ & `[OEB HARD GATE]`:** khi có `oeb-mcp`, hook `PreToolUse` (`on_pre_edit.js`) sẽ **chặn `write_file`/`edit_file`** cho tới khi gọi `recall` ít nhất 1 lần trong phiên (gõ `[no-oeb]` để bỏ qua tạm). Luôn truyền `cwd` khi làm việc trong repo để tự phát hiện **Project Brain** (`<repo>/.brain/`, ưu tiên **`project > team > global`**). Gọi `recall` tại 3 thời điểm: (1) trước khi lên plan (domain + stack), (2) ngay khi gặp lỗi/log lạ (`error_signature` + `context`), (3) trước khi làm task lặp lại (`tags=["playbook"]`). Tuân thủ **Confidence Gate** (`HIGH` → áp dụng kèm `[[link]]`; `AMBIGUOUS` → kiểm tra Tầng 3 / `override_warning` & hỏi user; `MISS` → không suy diễn), gọi `reinforce` sau khi `verify`, và khi `capture_draft` trong repo có `.brain/` **bắt buộc** truyền rõ `target: "project" | "global"`.
- **Hiện diện rõ ràng trong lúc làm việc:** ở mỗi phiên kỹ thuật/dự án/debug, chủ động nêu ngắn gọn trạng thái **`[OEB]`** (1–2 dòng: đã tra cứu gì trong `INDEX.md` / `_bug-index.md`, có mục `pending/` nào chờ duyệt không, và cuối phiên có đề xuất `📝` gì ghi vào Second Brain không) để người dùng luôn thấy Second Brain đang học và cập nhật liên tục.

## 1. 16 Anti-Hallucination Rules (bất khả xâm phạm)

1. Không bịa API, tên file, đường dẫn, link `[[...]]`.
2. Không đoán màu/typography/UX — tra catalog `ui-ux-pro-max`.
3. Không code trước khi có test thất bại — TDD sắt đá (Superpowers).
4. Không thêm abstraction/helper "để sau dùng" — YAGNI (Ponytail).
5. Không áp fix cũ khi chưa kiểm tra Tầng 3 (Context).
6. Không tuyên bố hoàn thành khi chưa chạy Application Checklist 22 mục.
7. Không tự suy diễn khi thiếu thông tin — phải HỎI USER.
8. Không đọc file ngoài `INDEX.md` (trừ user yêu cầu rõ hoặc file điều phối ở §4).
9. Không ghi đè file khi hash precondition không khớp.
10. Không tự ghi vào `wiki/` từ `pending/` khi chưa có user duyệt.
11. Không tiếp tục thử fix mù quáng khi đã chạm ngưỡng Loop Detection.
12. Không thử lại giả thuyết trong `eliminated` mà không có lý do mới khai báo rõ.
13. Không reset `attempts_total` về `0` khi bắt đầu phiên mới.
14. Không bỏ mặc lỗi hiện tại khi phát hiện loop — chuyển sang hợp tác.
15. Không tạo project mới trùng lặp khi project cũ đã tồn tại.
16. Không viết code production khi chưa có thư mục project.

**Dừng nhanh:** không chắc → **DỪNG → HỎI USER** · không tìm thấy → **`"Không có trong vault."`** · ≥ 2 bug khớp → **kiểm tra Tầng 3** · `attempts_this_phase >= 3` → **DỪNG tự mò, báo cáo, đề xuất hướng mới** · bắt đầu dự án mới → **kiểm tra project cũ trước**.

## 2. Quy trình phiên 20 bước (đọc đầu phiên ~800–1500 token)

| Bước | Việc cần làm | Budget | Vì sao |
| :--- | :--- | :--- | :--- |
| 1 | **Nếu có `oeb-mcp`:** gọi thẳng `recall(topic, error_signature, tags, context)` (không cần đọc `INDEX.md` thủ công; server tự sinh `INDEX.md` nếu thiếu). **Nếu không có `oeb-mcp`:** đọc `INDEX.md` (≤300 dòng). | ≤400 | Giảm từ ~4 lượt MCP thô xuống 1 lượt, chống lỗi thiếu `INDEX.md` trên máy clone mới. |
| 2 | Đọc `.agent/state.json` (+ `.agent/hook-state.json` nếu có). | ≤150 | Giữ ngữ cảnh, cờ `index_stale`, `project_warnings`, `recovered_bug`. |
| 3 | Đọc `.agent/pending/_index.md` (≤20 dòng). | ≤100 | Xem nhanh ứng viên chờ duyệt, không đọc cả JSONL. |
| 4 | Đọc session mới nhất trong `.agent/sessions/`. Nếu có bug `investigating`/`loop-detected`/`paused` → nạp vào `current_bug` (**không** reset `attempts_this_phase` hay `eliminated`). Nếu có cảnh báo thiếu project → tạo project trước. | ≤200 | Tiếp nối xuyên phiên và xử lý sớm lỗi cấu trúc project. |
| 5 | Nếu có mục `pending` → **HỎI USER duyệt (STOP chờ trả lời)**. | — | User kiểm soát tri thức vào `wiki/`. |
| 6 | Đọc `wiki/_bug-index.md` nếu task có domain liên quan. | ≤200 | Kích hoạt Tầng 1 trước khi thiết kế/code. |
| 7 | Khi gặp lỗi → chạy **Recall Engine (Lớp 1 → 2 → 3)** (`.agent/references/bug-recall-3tier.md`). | ≤300 | Tái sử dụng đúng ngữ cảnh, tránh fix sai. |
| 8 | Grep `wiki/` và `projects/` theo tag trong `## Tags` (gồm tag `playbook` nếu là task lặp lại — kiểm tra `works_when` & `status`). | ≤200 | Tái dùng quy trình đã kiểm chứng, không đi tìm lại. |
| 9 | Chỉ mở file cụ thể khi `INDEX.md` / `raw/_manifest.md` trỏ tới (tối đa 2–3 file). | ≤300/file | Bảo vệ ngân sách token. |
| 10 | Ghi **Brainstorm block** vào `journal.md` (kèm Proactive Recall + Loop Prevention). | ~150 | Cắt sai lệch trước khi code. |
| 11 | **Grilling session** nếu yêu cầu chưa rõ (Matt Pocock). | — | Làm rõ ràng buộc và biên nghiệp vụ. |
| 12 | Giả định chưa chắc → **HỎI USER, KHÔNG tự suy diễn**. | — | Ngăn lỗi do đoán mò. |
| 13 | **Kiểm tra / tạo project** (`.agent/references/project-lifecycle.md`): kiểm tra cũ trước; nếu mới → tạo đủ 5 file + cập nhật `INDEX.md`, `MAP.md`, `state.json.current_project`. | ~100 | Cấm code production khi chưa có project hoặc tạo trùng. |
| 14 | Code (YAGNI — Ponytail) + TDD (Superpowers). Trước mỗi lần thử fix → **5 kiểm tra** (`.agent/references/loop-detection.md`); chạm ngưỡng → DỪNG báo cáo; thông tin mới → **Phase Reset**. | ngoài | Chặn "tự mò", giữ lịch sử `attempts_total`. |
| 15 | Nếu làm UI → tra catalog `ui-ux-pro-max`, không đoán màu/font/UX. | — | Giữ nhất quán thẩm mỹ và tương phản. |
| 16 | Test + xác minh thực tế trước khi tuyên bố xong. | ngoài | Chặn "xong ảo". |
| 17 | Chạy **Application Checklist 22 mục** (`.agent/references/self-correction-checklist.md`). | — | Đảm bảo không sót bước kiểm tra hay cổng project. |
| 18 | Ghi `journal.md`, tự lưu/cập nhật `wiki/playbooks/` nếu task đạt chuẩn verified (thông báo 1 dòng `[OEB] 📌`) và append ứng viên khác vào `.agent/pending/*.jsonl`. | ~200 | Tích lũy cách làm đúng và bằng chứng khi còn mới. |
| 19 | **Hỏi user cuối phiên** về các đề xuất ghi vào brain theo format `📝` (`.agent/references/pending-queue.md`). | — | Trao quyền lọc đề xuất ngay cuối phiên. |
| 20 | Cập nhật `INDEX.md` + `MAP.md` + `.agent/state.json` (tăng `sessions_count`, dọn `read_set: []`, kiểm tra bảo trì mỗi 5 phiên). | ~150 | Đồng bộ bản đồ và kết thúc phiên gọn. |

## 3. Quy tắc nghiêm khắc (mỗi mục kèm "Vì sao")

### Cấm tuyệt đối (18 mục)
1. Tự tạo `.obsidian/` — *Vì sao:* Obsidian tự khởi tạo cấu hình workspace.
2. Sửa `.obsidian/` — *Vì sao:* dễ hỏng plugin/thiết lập giao diện của user.
3. Xóa note `wiki/`/`projects/` không có xác nhận user — *Vì sao:* mất tri thức, gãy backlink.
4. Đọc toàn bộ vault để "hiểu ngữ cảnh" — *Vì sao:* vỡ budget token, loãng ngữ cảnh.
5. Bịa link `[[không-tồn-tại]]` — *Vì sao:* tạo đồ thị giả gây suy diễn sai.
6. Bịa API, tên file, đường dẫn — *Vì sao:* sinh code lỗi và làm bẩn tri thức.
7. Code trước khi brainstorm — *Vì sao:* chọn sai kiến trúc, vi phạm YAGNI.
8. Ghi đè file khi hash không khớp — *Vì sao:* mất chỉnh sửa song song của user.
9. Tự ghi vào `wiki/` từ `pending/` không có user duyệt *(ngoại lệ duy nhất: `wiki/playbooks/` đã verify pass & thoát loop)* — *Vì sao:* giữ ranh giới kiểm soát tri thức.
10. Xóa dòng trong `pending/*.jsonl` — *Vì sao:* mất vết kiểm toán append-only.
11. Ghi đè mục đã `approved`/`rejected` — *Vì sao:* quyết định của user là bất biến.
12. Áp fix cũ không kiểm tra Context (Tầng 3) — *Vì sao:* dễ sửa sai context và tự tin sai.
13. Tiếp tục thử fix khi chạm ngưỡng Loop Detection — *Vì sao:* đốt token và làm hỏng thêm code.
14. Thử lại giả thuyết trong `eliminated` không có lý do mới — *Vì sao:* lặp lại hướng đã bác bỏ.
15. Reset `attempts_total` về `0` — *Vì sao:* mất lịch sử loop xuyên phiên.
16. Tạo project mới trùng lặp — *Vì sao:* phân mảnh nhật ký, ADR và bài học cùng một dự án.
17. Viết code production khi chưa có thư mục project — *Vì sao:* thiếu nơi ghi brainstorm, ADR, GLOSSARY.
18. Tuyên bố "xong" khi Application Checklist 22 mục còn mục chưa tick — *Vì sao:* gây "xong ảo".

### Bắt buộc (15 mục)
1. Mọi tham chiếu tri thức kèm `[[link]]` tới file thật — *Vì sao:* lần ngược nguồn, tìm orphan.
2. Mọi quyết định kiến trúc tạo ADR (`projects/<slug>/decisions.md`) — *Vì sao:* lưu đánh đổi.
3. Mọi bài học append `pending/lessons.jsonl` — *Vì sao:* đi qua cổng duyệt user.
4. Mọi bug khó append `pending/bugs.jsonl` (đủ 5 giai đoạn) — *Vì sao:* tích lũy cả giả thuyết sai.
5. Mọi loop append `pending/loops.jsonl` — *Vì sao:* phát hiện bug `loop-prone` về sau.
6. Mọi self-correction append `pending/self-corrections.jsonl` — *Vì sao:* sửa sai suy luận hệ thống.
7. Mọi xung đột ghi `pending/conflicts.jsonl`, HỎI USER — *Vì sao:* agent không tự phán.
8. Không tìm thấy trong vault → nói `"Không có trong vault."` — *Vì sao:* chặn ảo giác.
9. Append `pending/` NGAY khi phát hiện sự kiện — *Vì sao:* tránh mất nếu phiên ngắt.
10. Script hook không bao giờ throw exception — *Vì sao:* không làm tắc luồng làm việc.
11. ≥ 2 bug khớp triệu chứng → PHẢI kiểm tra Tầng 3 — *Vì sao:* phân biệt root cause khác nhau.
12. Không chắc context → HỎI USER — *Vì sao:* an toàn hơn đoán mò.
13. Đọc session gần nhất đầu phiên — *Vì sao:* không đứt mạch điều tra bug khó.
14. Nạp `current_bug` từ session trước nếu có — *Vì sao:* giữ chính xác `phase`, `attempts_total`, `eliminated`.
15. Kiểm tra project cũ trước khi tạo project mới — *Vì sao:* chống trùng lặp và kế thừa tri thức cũ.

## 4. Hợp đồng `INDEX.md` & phân quyền file

- **Format dòng `INDEX.md`:** `- [tag1, tag2] <relative-path> — <1 câu mô tả> — updated: YYYY-MM-DD` (≤300 dòng; dùng tag trong `## Tags`).
- **Phạm vi đọc:** `INDEX.md` (gồm sub-index) **∪** `raw/_manifest.md` **∪** `.agent/pending/_index.md` **∪** `wiki/_bug-index.md` **∪** `wiki/_bug-context-map.md` **∪** `.agent/sessions/` (chỉ file mới nhất).
- **Tách quyền sở hữu (chống xung đột hash):**
  - **Hook CHỈ ghi:** `ACTIVITY.md`, `.agent/hook-log.md`, `.agent/hook-state.json`, `.agent/pending/_index.md`, `.agent/sessions/*.md`.
  - **Agent ghi:** `.agent/log.md`, `.agent/state.json`, `.agent/task-seen.json`, `.agent/pending/*.jsonl` (append-only), `INDEX.md`, `MAP.md`, `wiki/`, `projects/`, `raw/_manifest.md`.
- **An toàn ghi:** lưu `{path, sha256, mtime, size}` vào `read_set`; so `mtime+size` trước, khác thì kiểm SHA-256 shell hoặc fallback đọc lại so nguyên văn; xung đột → từ chối, ghi `CONFLICT` vào `.agent/log.md`, đọc lại, thử lại tối đa 2 lần rồi hỏi user.

## 5. Tài liệu tham chiếu (chỉ mở khi cần)

| Khi nào | Đọc file |
| :--- | :--- |
| Tự lưu/tra cứu playbook task lặp lại & xác minh với Loop Detection | `.agent/references/playbooks.md` |
| Kiểm tra project cũ, trigger tạo project mới (5 file) | `.agent/references/project-lifecycle.md` |
| Gặp lỗi khó, chạy Recall Engine 3 lớp, chưng cất `wiki/bugs/` | `.agent/references/bug-recall-3tier.md` |
| Trước khi thử fix, nghi loop, Phase Reset, Pause | `.agent/references/loop-detection.md` |
| Self-Correction, Application Checklist 22 mục, UI/YAGNI | `.agent/references/self-correction-checklist.md` |
| Append / hỏi cuối phiên / duyệt đầu phiên `pending/*.jsonl` | `.agent/references/pending-queue.md` |
| Cấu hình & vận hành hook Antigravity / Claude Code | `.agent/references/hooks.md` |
| Ghi file an toàn & xử lý xung đột hash | `.agent/references/write-safety.md` |
| Chưng cất `raw/` → `wiki/` | `.agent/references/distill.md` |
| Brainstorm, Proactive Recall, TDD & YAGNI | `.agent/references/dev-loop.md` |
| Quy ước ADR, lessons, pattern, GLOSSARY | `.agent/references/knowledge-records.md` |
| Bảo trì định kỳ mỗi 5 phiên | `.agent/references/maintenance.md` |
| Lược đồ `state.json` & `hook-state.json` | `.agent/references/state-schema.md` |
| Định dạng `INDEX.md`, sub-index, `MAP.md`, `.canvas` | `.agent/references/index-map-canvas.md` |
