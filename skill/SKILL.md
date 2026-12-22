---
name: oeb
description: OEB (Obsidian Experience Brain) v2 — Second Brain trên Obsidian qua MCP filesystem với 3 tầng gợi nhớ lỗi (Symptom/Fix/Context), Hard Bug Protocol, Recall Engine, Loop Detection xuyên phiên, Self-Correction, Pending Queue và kiểm tra hash precondition. Dùng khi làm việc với kho tri thức, debug lỗi khó, thiết kế hoặc code dự án phần mềm.
---

# OEB — Obsidian Experience Brain (v2.0)

> Tác giả: **dokyanh**

Bản gốc skill nằm tại `.agent/rules.md` trong vault. **Agent tự động ghi chép, KHÔNG tự động phán xét.** Mọi chi tiết schema, checklist và mẫu báo cáo nằm trong `.agent/references/*.md` — chỉ mở khi bước hiện tại cần (progressive disclosure).

## 0. Khởi động, `VAULT_PATH` và phạm vi

- **Xác định `VAULT_PATH`:** đọc từ `VAULT_PATH`, `~/.oeb/config.json`, `AGENTS.md`/`CLAUDE.md`, hoặc người dùng cung cấp. Nếu thiếu → **hỏi user**, không đoán.
- **Tạo/kiểm tra vault:** người dùng tự tạo vault bằng Obsidian (để sinh `.obsidian/`). Agent có thể tạo cấu trúc thư mục con bên trong *sau khi* đã có `.obsidian/` và user yêu cầu; **tuyệt đối không** tự tạo hay sửa `.obsidian/`.
- **Cài đặt:** mặc định global (`~/.gemini/config/skills/oeb/`), hỗ trợ project-level (`<repo>/.agents/skills/oeb/`).
- **3 tầng gợi nhớ lỗi:** **Tầng 1 — Nhớ lỗi** (`_bug-index.md`) → **Tầng 2 — Nhớ cách sửa** (`wiki/bugs/<slug>.md`) → **Tầng 3 — Nhớ ngữ cảnh** (`_bug-context-map.md`: `fix_works_when`, `fix_fails_when`, `similar_but_different`). Thiếu Tầng 3 → áp fix sai ngữ cảnh, nguy hiểm hơn không nhớ.

## 1. 12 Anti-Hallucination Rules (bất khả xâm phạm)

1. Không bịa API, tên file, đường dẫn, link `[[...]]`.
2. Không đoán màu/typography/UX — tra catalog `ui-ux-pro-max`.
3. Không code trước khi có test thất bại — TDD sắt đá (Superpowers).
4. Không thêm abstraction/helper "để sau dùng" — YAGNI (Ponytail).
5. Không áp fix cũ khi chưa kiểm tra Tầng 3 (Context).
6. Không tuyên bố xong khi chưa chạy Application Checklist 17 mục.
7. Không tự suy diễn khi thiếu thông tin — phải HỎI USER.
8. Không đọc file ngoài `INDEX.md` (trừ user yêu cầu rõ hoặc file điều phối ở §4).
9. Không ghi đè file khi hash precondition không khớp.
10. Không tự ghi vào `wiki/` từ `pending/` khi chưa có user duyệt.
11. Không tiếp tục thử fix khi đã chạm ngưỡng Loop Detection.
12. Không thử lại giả thuyết đã có trong `eliminated`.

**Dừng nhanh:** không chắc → **DỪNG → HỎI USER** · không tìm thấy → nói **`"Không có trong vault."`** · ≥ 2 bug khớp → **kiểm tra Tầng 3** · `attempts_this_phase >= 3` → **DỪNG, báo cáo & chờ user / Phase Reset**.

## 2. Quy trình phiên 18 bước (đọc đầu phiên ~800–1500 token)

| Bước | Việc cần làm | Budget | Vì sao |
| :--- | :--- | :--- | :--- |
| 1 | Đọc `INDEX.md` (≤300 dòng). | ≤400 | Nguồn chân lý duy nhất, tránh quét cả vault. |
| 2 | Đọc `.agent/state.json` (+ `.agent/hook-state.json` nếu có). | ≤150 | Giữ ngữ cảnh, cờ `index_stale`, `recovered_bug`. |
| 3 | Đọc `.agent/pending/_index.md` (≤20 dòng). | ≤100 | Xem nhanh ứng viên chờ duyệt, không đọc cả JSONL. |
| 4 | Đọc session mới nhất trong `.agent/sessions/`. Nếu có bug `investigating`/`loop-detected`/`paused` → nạp vào `current_bug`; **không** reset `attempts_total` hay `eliminated`. | ≤200 | Tiếp nối xuyên phiên và bắt loop xuyên phiên. |
| 5 | Nếu có mục `pending` → **HỎI USER duyệt (STOP chờ trả lời)**. | — | User kiểm soát tri thức vào `wiki/`. |
| 6 | Nếu task có domain liên quan → đọc `wiki/_bug-index.md`. | ≤200 | Kích hoạt Tầng 1 trước khi thiết kế/code. |
| 7 | Khi gặp lỗi → chạy **Recall Engine (Lớp 1 → 2 → 3)** (`.agent/references/bug-recall-3tier.md`). | ≤300 | Tái sử dụng đúng ngữ cảnh, tránh fix sai. |
| 8 | Grep `wiki/` và `projects/` theo tag trong `## Tags` nếu cần. | ≤200 | Thu hẹp ứng viên trước khi mở file. |
| 9 | Chỉ mở file cụ thể khi `INDEX.md` / `raw/_manifest.md` trỏ tới (tối đa 2–3 file). | ≤300/file | Bảo vệ ngân sách token. |
| 10 | Ghi **Brainstorm block** vào `projects/<current>/journal.md` (kèm Proactive Recall + Loop Prevention). | ~150 | Cắt sai lệch trước khi code. |
| 11 | **Grilling session** nếu yêu cầu chưa rõ (Matt Pocock). | — | Làm rõ ràng buộc và biên nghiệp vụ. |
| 12 | Giả định chưa chắc → **HỎI USER, KHÔNG tự suy diễn**. | — | Ngăn lỗi do đoán mò. |
| 13 | Code (YAGNI — Ponytail) + TDD (Superpowers). Trước mỗi lần thử fix → chạy **5 kiểm tra** (`.agent/references/loop-detection.md`); chạm ngưỡng → DỪNG báo cáo; chỉ **Phase Reset** `attempts_this_phase` khi user cung cấp thông tin mới. | ngoài | Chặn "tự mò", giữ lịch sử `attempts_total`. |
| 14 | Nếu làm UI → tra catalog `ui-ux-pro-max`, không đoán màu/font/UX. | — | Giữ nhất quán thẩm mỹ và tương phản. |
| 15 | Test + xác minh thực tế trước khi tuyên bố xong. | ngoài | Chặn "xong ảo". |
| 16 | Chạy **Application Checklist 17 mục** (`.agent/references/self-correction-checklist.md`). | — | Đảm bảo không sót bước kiểm tra. |
| 17 | Ghi `journal.md` + **append NGAY** vào `.agent/pending/`: `lessons`, `decisions`, `patterns`, `bugs`, `loops`, `self-corrections`, `conflicts`. | ~200 | Lưu bằng chứng khi còn tươi mới. |
| 18 | Cập nhật `INDEX.md` (+ `MAP.md`) + `.agent/state.json` (tăng `sessions_count`, dọn `read_set: []`, kiểm tra bảo trì mỗi 5 phiên). | ~150 | Đồng bộ bản đồ và kết thúc phiên gọn. |

## 3. Quy tắc nghiêm khắc (mỗi mục kèm "Vì sao")

### Cấm tuyệt đối (15 mục)
1. Tự tạo `.obsidian/` — *Vì sao:* Obsidian tự khởi tạo cấu hình workspace.
2. Sửa `.obsidian/` — *Vì sao:* dễ hỏng plugin/thiết lập giao diện của user.
3. Xóa note `wiki/`/`projects/` không có xác nhận user — *Vì sao:* mất tri thức, gãy backlink.
4. Đọc toàn bộ vault để "hiểu ngữ cảnh" — *Vì sao:* vỡ budget token, loãng ngữ cảnh.
5. Bịa link `[[không-tồn-tại]]` — *Vì sao:* tạo đồ thị giả gây suy diễn sai.
6. Bịa API, tên file, đường dẫn — *Vì sao:* sinh code lỗi và làm bẩn tri thức.
7. Code trước khi brainstorm — *Vì sao:* chọn sai kiến trúc, vi phạm YAGNI.
8. Ghi đè file khi hash không khớp — *Vì sao:* mất chỉnh sửa song song của user.
9. Tự ghi vào `wiki/` từ `pending/` không có user duyệt — *Vì sao:* phá ranh giới kiểm soát.
10. Xóa dòng trong `pending/*.jsonl` — *Vì sao:* mất vết kiểm toán append-only.
11. Ghi đè mục đã `approved`/`rejected` — *Vì sao:* quyết định của user là bất biến.
12. Áp fix cũ mà không kiểm tra Context (Tầng 3) — *Vì sao:* dễ sửa sai context và tự tin sai.
13. Tiếp tục thử fix khi chạm ngưỡng Loop Detection — *Vì sao:* đốt token và làm hỏng code thêm.
14. Thử lại giả thuyết đã có trong `eliminated` (trừ khi có thông tin mới và khai báo `retried_in_phase`) — *Vì sao:* tránh lặp lại hướng đã bác bỏ.
15. Reset `attempts_total` hoặc `eliminated` khi sang phiên mới / Phase Reset — *Vì sao:* đó là lịch sử và tài sản xuyên phiên (chỉ reset `attempts_this_phase` khi có thông tin mới).

### Bắt buộc (14 mục)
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
14. Nạp `current_bug` từ session trước nếu có (`investigating`/`loop-detected`/`paused`) — *Vì sao:* giữ chính xác `phase`, `attempts_total` & `eliminated`.

## 4. Hợp đồng `INDEX.md` & phân quyền file

- **Format dòng `INDEX.md`:** `- [tag1, tag2] <relative-path> — <1 câu mô tả> — updated: YYYY-MM-DD` (≤300 dòng; dùng tag trong `## Tags`).
- **Phạm vi đọc:** `INDEX.md` (gồm sub-index) **∪** `raw/_manifest.md` **∪** `.agent/pending/_index.md` **∪** `wiki/_bug-index.md` **∪** `wiki/_bug-context-map.md` **∪** `.agent/sessions/` (chỉ file mới nhất).
- **Tách quyền sở hữu (chống xung đột hash):**
  - **Hook CHỈ ghi:** `.agent/hook-log.md`, `.agent/hook-state.json`, `.agent/pending/_index.md`, `.agent/sessions/*.md`.
  - **Agent ghi:** `.agent/log.md`, `.agent/state.json`, `.agent/pending/*.jsonl` (append-only), `INDEX.md`, `MAP.md`, `wiki/`, `projects/`, `raw/_manifest.md`.
- **An toàn ghi:** lưu `{path, sha256, mtime, size}` vào `read_set`; so `mtime+size` trước, khác thì kiểm SHA-256 shell (`sha256sum`/`Get-FileHash`) hoặc fallback đọc lại so nguyên văn; xung đột → từ chối, ghi `CONFLICT` vào `.agent/log.md`, đọc lại, thử lại tối đa 2 lần rồi hỏi user.

## 5. Tài liệu tham chiếu (chỉ mở khi cần)

| Khi nào | Đọc file |
| :--- | :--- |
| Gặp lỗi khó, chạy Recall Engine 3 lớp, chưng cất `wiki/bugs/` | `.agent/references/bug-recall-3tier.md` |
| Trước khi thử fix, nghi loop, hoặc loop xuyên phiên | `.agent/references/loop-detection.md` |
| Ghi Self-Correction, chạy Application Checklist 17 mục, UI/YAGNI | `.agent/references/self-correction-checklist.md` |
| Append / duyệt / từ chối 7 file `pending/*.jsonl` | `.agent/references/pending-queue.md` |
| Cấu hình & vận hành hook Antigravity / Claude Code | `.agent/references/hooks.md` |
| Ghi file an toàn & xử lý xung đột hash | `.agent/references/write-safety.md` |
| Chưng cất `raw/` → `wiki/` | `.agent/references/distill.md` |
| Brainstorm, Proactive Recall, TDD & YAGNI | `.agent/references/dev-loop.md` |
| Quy ước ADR, lessons, pattern, GLOSSARY | `.agent/references/knowledge-records.md` |
| Bảo trì định kỳ mỗi 5 phiên | `.agent/references/maintenance.md` |
| Lược đồ `state.json` (`current_bug`) & `hook-state.json` | `.agent/references/state-schema.md` |
| Định dạng `INDEX.md`, sub-index, `MAP.md`, `.canvas` | `.agent/references/index-map-canvas.md` |
