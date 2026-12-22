---
name: obsidian-second-brain
description: Vận hành "Second Brain" cá nhân trên vault Obsidian qua MCP filesystem để tích lũy kinh nghiệm, tra cứu tri thức trước khi code, ghi nhận ADR/bài học và giữ an toàn dữ liệu với kiểm tra hash trước khi ghi. Dùng khi người dùng làm việc với kho tri thức, dự án phần mềm hoặc chưng cất ghi chú.
---

# Second Brain trên Obsidian — Quy tắc vận hành

> Tác giả: **dokyanh**

Bản gốc skill này nằm tại `.agent/rules.md` trong vault. Chỉ chứa quy tắc cốt lõi để tiết kiệm token; chỉ mở `.agent/references/*.md` khi bước hiện tại cần (progressive disclosure).

## 0. Khởi động, `VAULT_PATH` và phân loại task

- **Khi nào dùng:** mọi phiên có tra cứu tri thức, viết/sửa code có gắn dự án, chưng cất `raw/` → `wiki/`, hoặc bảo trì vault.
- **Xác định `VAULT_PATH`:** đọc từ biến môi trường `VAULT_PATH`, file `AGENTS.md`/`CLAUDE.md` của repo code, hoặc do người dùng cung cấp trong prompt. Nếu không có → hỏi người dùng; **không** tự đoán đường dẫn.
- **Kiểm tra vault tồn tại:** dùng MCP filesystem kiểm tra có `INDEX.md` và thư mục `.agent/`. Nếu thiếu → **dừng ngay**, hướng dẫn người dùng tự tạo vault theo `docs/USER-GUIDE.md` và không tự tạo.
- **Phân loại task trước khi làm:**
  - `code`: viết hoặc sửa code production → **bắt buộc** brainstorm (bước 6) và TDD (bước 7).
  - `không-code`: chưng cất `raw/`, bảo trì, tra cứu hỏi đáp → bỏ qua bước 6–7, vẫn ghi `.agent/log.md` và cập nhật `state.json`.
  - `spike`: thử nghiệm nhanh chỉ khi người dùng **cho phép rõ ràng**; code spike phải xóa sau khi kết thúc rồi mới làm lại bằng TDD.

## 1. Quy trình 10 bước mỗi phiên (ngân sách ~800–1500 token, không tính code)

| Bước | Việc cần làm | Ngân sách | Vì sao |
| :--- | :--- | :--- | :--- |
| 0 | Khi có `state.json`, kiểm tra `sessions_count - last_cleanup_session >= maintenance_every` (mặc định `5`). Nếu đạt (hoặc user gọi thủ công) → chạy bảo trì theo `.agent/references/maintenance.md`. | ~50 | Phát hiện sớm note mồ côi, raw tồn đọng, xung đột và lệch INDEX trước khi bồi thêm tri thức. |
| 1 | Đọc `INDEX.md` (tối đa 300 dòng). Không mở `wiki/` hay `projects/` trước bước này. | ≤400 | `INDEX.md` là nguồn chân lý duy nhất giúp định vị nhanh mà không quét cả vault. |
| 2 | Đọc `.agent/state.json` để biết phiên trước, `current_project` và khởi tạo `read_set` mới cho phiên. | ≤150 | Tiếp nối đúng ngữ cảnh mà không phải đọc lại lịch sử hội thoại cũ. |
| 3 | Nếu task liên quan dự án cũ → tìm (grep) trong `projects/` và `wiki/` theo tag trong từ điển hoặc từ khóa. Chỉ đọc kết quả khớp, chưa mở file. | ≤200 | Thu hẹp phạm vi ứng viên trước khi tốn token mở nội dung đầy đủ. |
| 4 | Chỉ mở file cụ thể khi `INDEX.md` (hoặc sub-index, hoặc `raw/_manifest.md`) trỏ tới. Tối đa 2–3 file mỗi lượt. | ≤300/file | Giữ ngữ cảnh sắc gọn, ngăn hiện tượng "đọc cả vault cho chắc". |
| 5 | Với task `code`: đọc `wiki/decisions/` và `wiki/patterns/` liên quan trước khi đề xuất giải pháp. | ≤300 | Kế thừa quyết định và mẫu đã kiểm chứng, tránh lặp lại sai lầm cũ. |
| 6 | Với task `code`: ghi brainstorm block vào `projects/<current>/journal.md` (xem `.agent/references/dev-loop.md`) và hỏi người dùng nếu còn điểm chưa rõ. | ~150 (ghi) | Cắt sai lệch thiết kế trước khi tốn công viết code và test. |
| 7 | Với task `code`: thực hiện code + test theo vòng TDD đỏ → xanh → refactor, giữ YAGNI. | ngoài budget | Đảm bảo không có code production nào chạy mà thiếu bài kiểm tra thất bại trước đó. |
| 8 | Ghi kết quả phiên vào `journal.md`, tạo bài học mới tại `wiki/lessons/`, ghi ADR mới tại `projects/<current>/decisions.md` (và promote sang `wiki/decisions/` nếu tái sử dụng được). | ~200 (ghi) | Biến trải nghiệm phiên hiện tại thành tri thức tái sử dụng cho phiên sau. |
| 9 | Cập nhật `INDEX.md` (nếu thêm/sửa mục), `MAP.md` (nếu có liên kết mới), `.agent/log.md`, và `.agent/state.json`: tăng `sessions_count` thêm `1`, xóa `read_set` về `[]`. | ~150 (ghi) | Đồng bộ bản đồ và kết thúc phiên gọn nhẹ (1 phiên = 1 lần chạy bước 9). |
| 10 | Bảo trì định kỳ theo chu kỳ `maintenance_every` (được kiểm tra ở bước 0 mỗi đầu phiên, và có thể chạy cuối phiên khi người dùng yêu cầu). | theo tác vụ | Giữ vault sạch, đáng tin và không phình token theo thời gian. |

*Ghi chú ngân sách:* tổng đọc đầu phiên điển hình (bước 1–5) giữ trong khoảng 800–1500 token; nếu một file quá dài vượt ngưỡng, chỉ đọc phần cần thiết hoặc đề xuất tách note.

## 2. Cấm tuyệt đối

1. **Tự tạo vault Obsidian** — *Vì sao:* vault là tài sản cá nhân do người dùng tự khởi tạo và quản lý vị trí; agent tự tạo dễ ghi nhầm nơi và phá cấu trúc hiện có.
2. **Sửa `.obsidian/`** — *Vì sao:* thư mục cấu hình và plugin của giao diện Obsidian, sửa sai có thể làm hỏng workspace hoặc mất thiết lập người dùng.
3. **Xóa note trong `wiki/` hoặc `projects/` khi chưa có xác nhận người dùng** — *Vì sao:* làm mất tri thức tích lũy và gây gãy hàng loạt `[[link]]` ngược.
4. **Đọc toàn bộ vault để "hiểu ngữ cảnh"** — *Vì sao:* phá vỡ ngân sách token, làm loãng sự chú ý và gây bỏ sót quy tắc quan trọng.
5. **Bịa link `[[không-tồn-tại]]`** — *Vì sao:* tạo đồ thị giả, khiến agent phiên sau tìm sai hoặc suy diễn từ nguồn rỗng.
6. **Bịa API, tên file hoặc đường dẫn** — *Vì sao:* dẫn tới code lỗi và hỏng tính tin cậy của toàn bộ tri thức ghi lại.
7. **Code trước khi brainstorm (với task `code`)** — *Vì sao:* đi thẳng vào cài đặt dễ chọn sai kiến trúc, vi phạm YAGNI và làm lãng phí vòng TDD.
8. **Ghi đè file khi hash (hoặc fallback mtime+size+nguyên văn) không khớp** — *Vì sao:* có thể ghi đè lên chỉnh sửa song song của người dùng trong Obsidian hoặc agent khác, gây mất dữ liệu âm thầm.

## 3. Bắt buộc

1. **Mọi tham chiếu tri thức phải kèm `[[link]]` tới file thật** (dùng đường dẫn tương đối từ gốc vault, bỏ `.md`, ví dụ `[[wiki/tech/sqlite-wal]]`) — *Vì sao:* để người dùng và agent lần ngược nguồn gốc và phát hiện note mồ côi.
2. **Mọi quyết định kiến trúc phải tạo ADR** trong `projects/<slug>/decisions.md` — *Vì sao:* lưu lại bối cảnh và đánh đổi để phiên sau không lật ngược quyết định vô cớ.
3. **Mọi bài học phải tạo note riêng trong `wiki/lessons/`** (`projects/<slug>/lessons.md` chỉ giữ danh sách `[[link]]` + 1 dòng ngữ cảnh) — *Vì sao:* giúp bài học tìm kiếm và tái sử dụng được xuyên suốt nhiều dự án.
4. **Mọi xung đột tri thức phải ghi vào `wiki/_conflicts.md` và HỎI NGƯỜI DÙNG** — *Vì sao:* agent không được tự phán bên nào đúng khi hai nguồn đáng tin mâu thuẫn.
5. **Không tìm thấy trong vault thì nói đúng câu `"Không có trong vault."`** — *Vì sao:* ngăn ảo giác và buộc kiểm tra lại hoặc hỏi người dùng thay vì đoán mò.
6. **Chỉ dùng tag có trong mục `## Tags` của `INDEX.md`** (kebab-case); tag mới phải thêm vào từ điển trước khi dùng — *Vì sao:* tránh phân mảnh kiểu `sqlite`/`SQLite`/`sqlite3` làm grep sót kết quả.
7. **Kiểm tra hash precondition trước mọi lần ghi file** — *Vì sao:* bảo vệ dữ liệu khỏi ghi đè khi file bị đổi ngoài phiên.

## 4. Hợp đồng `INDEX.md`

`INDEX.md` là nguồn chân lý duy nhất (single source of truth). Tối đa **300 dòng**.

- **Định dạng mỗi dòng mục:**
  `- [tag1, tag2] <relative-path> — <1 câu mô tả> — updated: YYYY-MM-DD`
- **Từ điển tag:** nằm ở mục `## Tags` đầu `INDEX.md` (khoảng 20–50 tag kebab-case).
- **Phạm vi agent được phép đọc:** chỉ file có trong `INDEX.md` (gồm sub-index nếu có) **∪** file có trong `raw/_manifest.md`, trừ khi người dùng nêu rõ đường dẫn khác. `INDEX.md` có 1 dòng ở mục `## Raw` trỏ tới `raw/_manifest.md`; từng raw note không liệt kê trong `INDEX.md`.
- **Khi nào phải cập nhật `INDEX.md`:** ngay khi tạo note mới trong `wiki/` hoặc `projects/`, khi sửa nội dung khiến `updated:` hoặc mô tả thay đổi, hoặc sau khi người dùng xác nhận xóa/đổi tên note.
- **Khi vượt 300 dòng:** đề xuất người dùng xác nhận tách thành `INDEX.md` (tổng quan) + `wiki/_index.md` + `projects/_index.md` (mỗi file ≤300 dòng).

## 5. Ranh giới tự quyết và hỏi người dùng

| Hành động | Agent tự quyết? | Ghi chú |
| :--- | :--- | :--- |
| Cập nhật `INDEX.md`, `MAP.md`, `*_index.md`, `raw/_manifest.md`, `wiki/_conflicts.md`, `.agent/log.md`, `.agent/state.json`, `canvases/*.canvas` | Có | Vẫn phải kiểm tra hash precondition trước khi ghi. |
| Tạo note mới trong `wiki/` hoặc `projects/` | Có | Precondition: file chưa tồn tại; cập nhật `INDEX.md` ngay sau đó. |
| Chỉnh sửa / bổ sung note `wiki/` đã có | Có | Chỉ append hoặc chỉnh gọn, bắt buộc cập nhật `updated:`. |
| Di chuyển raw note sang `raw/_archived/` sau khi chưng cất | Có | Cập nhật `raw/_manifest.md` và link `source:` trong wiki. |
| Xóa, đổi tên file trong `wiki/` hoặc `projects/` | **Không — hỏi user** | Liệt kê backlink bị ảnh hưởng trước khi hỏi. |
| Rebuild toàn bộ `INDEX.md` hoặc tách sub-index khi >300 dòng | **Không — hỏi user** | Đưa ra bản chênh lệch (diff) dự kiến. |
| Sửa `.agent/rules.md` | **Không — hỏi user** | Tránh agent tự làm yếu luật của chính mình. |
| Giải quyết mục đang `open` trong `wiki/_conflicts.md` | **Không — hỏi user** | Chỉ cập nhật `resolved` sau khi user chọn phương án. |

## 6. Tóm tắt an toàn ghi & phản hồi khi thiếu thông tin

1. Khi đọc file sẽ có thể sửa: ghi `{path, sha256, mtime, size}` vào `read_set` của `.agent/state.json`.
2. Trước khi ghi: so nhanh `mtime` + `size`; khác hoặc không chắc → tính lại SHA-256 (shell) hoặc đọc lại so nguyên văn (fallback không shell).
3. Nếu không khớp → **từ chối ghi**, ghi dòng `CONFLICT` vào `.agent/log.md`, đọc lại bản mới, hợp nhất thay đổi và thử lại (tối đa 2 lần rồi hỏi user).
4. Với file mới: precondition là file **chưa tồn tại**.
5. Sau khi ghi thành công: cập nhật `{sha256, mtime, size}` mới vào `read_set`.

Khi tra cứu không ra kết quả trong `INDEX.md`, `raw/_manifest.md` hoặc grep → trả lời: **"Không có trong vault."** (kèm gợi ý thêm vào `raw/inbox/` nếu người dùng muốn lưu).

## 7. Khi nào đọc file tham chiếu nào

| Tình huống | Đọc file |
| :--- | :--- |
| Chuẩn bị ghi file hoặc gặp xung đột hash | `.agent/references/write-safety.md` |
| Xử lý ghi chú trong `raw/` sang `wiki/` | `.agent/references/distill.md` |
| Bắt đầu task `code` hoặc được phép làm `spike` | `.agent/references/dev-loop.md` |
| Tạo ADR, promote quyết định, ghi bài học, pattern, GLOSSARY | `.agent/references/knowledge-records.md` |
| Tới chu kỳ bảo trì hoặc user gọi bảo trì thủ công | `.agent/references/maintenance.md` |
| Khởi tạo, kiểm tra hoặc sửa cấu trúc `.agent/state.json` | `.agent/references/state-schema.md` |
| Định dạng `INDEX.md`, sub-index, `MAP.md`, hoặc file `.canvas` | `.agent/references/index-map-canvas.md` |
