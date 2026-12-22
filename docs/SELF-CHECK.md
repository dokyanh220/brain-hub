# Tự kiểm tra (SELF-CHECK)

Ngày kiểm tra: `2026-12-22`

## 1. Quy tắc "Cấm tuyệt đối"

| Mục cấm | Nơi thể hiện | Trạng thái |
| :--- | :--- | :--- |
| Không tự tạo vault Obsidian | `skill/SKILL.md` §0, §2.1; `docs/USER-GUIDE.md` §1; không tạo thư mục vault thật trong repo | Đạt |
| Không sửa `.obsidian/` | `skill/SKILL.md` §2.2; kiểm tra thực tế có `0` thư mục `.obsidian` | Đạt |
| Không xóa note trong `wiki/` hoặc `projects/` khi chưa xác nhận user | `skill/SKILL.md` §2.3, §5; `skill/references/maintenance.md` §2 | Đạt |
| Không đọc toàn bộ vault để "hiểu ngữ cảnh" | `skill/SKILL.md` §1 (bước 1–4, budget ≤1500), §2.4 | Đạt |
| Không bịa link `[[không-tồn-tại]]` | `skill/SKILL.md` §2.5; kiểm tra `examples/url-shortener/`: `0` link chết | Đạt |
| Không bịa API, tên file, đường dẫn | `skill/SKILL.md` §2.6; `skill/references/write-safety.md` §1 (chỉ nêu tool thật của MCP filesystem) | Đạt |
| Không code trước khi brainstorm (với task `code`) | `skill/SKILL.md` §0, §1 (bước 6), §2.7; `skill/references/dev-loop.md` §2 | Đạt |
| Không ghi đè file khi hash không khớp | `skill/SKILL.md` §2.8, §6; `skill/references/write-safety.md` §3–4 | Đạt |

## 2. Quy tắc "Bắt buộc"

| Mục bắt buộc | Nơi thể hiện | Trạng thái |
| :--- | :--- | :--- |
| Mọi tham chiếu tri thức kèm `[[link]]` tới file thật | `skill/SKILL.md` §3.1; `examples/url-shortener/` có `0` link chết, `0` orphan | Đạt |
| Mọi quyết định kiến trúc tạo ADR | `skill/SKILL.md` §3.2; `skill/references/knowledge-records.md` §2; `templates/adr.md`; `ADR-001` & `ADR-002` trong ví dụ | Đạt |
| Mọi bài học tạo note trong `wiki/lessons/` | `skill/SKILL.md` §3.3; `skill/references/knowledge-records.md` §3; 2 file lesson thật trong ví dụ | Đạt |
| Mọi xung đột ghi vào `wiki/_conflicts.md` và hỏi user | `skill/SKILL.md` §3.4, §5; `templates/conflicts.md`; `C-001` trong ví dụ | Đạt |
| Không tìm thấy → nói `"Không có trong vault."` | `skill/SKILL.md` §3.5, §6 | Đạt |
| Chỉ dùng tag trong mục `## Tags` của `INDEX.md` | `skill/SKILL.md` §3.6, §4; kiểm tra ví dụ có `0` tag sai | Đạt |
| Kiểm tra hash precondition trước mọi lần ghi | `skill/SKILL.md` §3.7, §6; `skill/references/write-safety.md` | Đạt |

## 3. Đối chiếu 15 quyết định đã chốt (Q1–Q15)

| Quyết định | Nội dung tóm tắt | Nơi thể hiện | Trạng thái |
| :--- | :--- | :--- | :--- |
| Q1 | Ưu tiên shell SHA-256 (`Get-FileHash`/`sha256sum`); fallback `mtime`+`size`+so nguyên văn | `skill/references/write-safety.md` §2 | Đạt |
| Q2 | Không sửa raw note; trạng thái ghi trong `raw/_manifest.md` | `skill/references/distill.md` §1–2; `templates/manifest.md` | Đạt |
| Q3 | Chưng cất xong chuyển sang `raw/_archived/`, giữ `source:` trỏ file thật | `skill/references/distill.md` §3.5; `examples/url-shortener/raw/_archived/` | Đạt |
| Q4 | Phạm vi đọc = `INDEX` (gồm sub-index) ∪ `raw/_manifest.md` | `skill/SKILL.md` §4 | Đạt |
| Q5 | `INDEX.md` ≤300 dòng; vượt → hỏi user tách `wiki/_index.md` & `projects/_index.md` | `skill/SKILL.md` §4–5; `skill/references/index-map-canvas.md` §2 | Đạt |
| Q6 | ADR đầy đủ trong `projects/<slug>/decisions.md`; promote sang `wiki/decisions/` khi tái sử dụng | `skill/references/knowledge-records.md` §1–2; `ADR-001` ví dụ | Đạt |
| Q7 | Mỗi lesson là 1 file `wiki/lessons/<slug>.md`; project giữ link + 1 dòng ngữ cảnh | `skill/references/knowledge-records.md` §3; `lessons.md` ví dụ | Đạt |
| Q8 | `state.json.read_set` chỉ lưu file đọc trong phiên hiện tại, dọn về `[]` ở bước 9 | `skill/references/state-schema.md` §1–2; `templates/state.json` | Đạt |
| Q9 | Brainstorm+TDD bắt buộc cho `code`; miễn cho `không-code`; `spike` cần user cho phép và phải xóa sau đó | `skill/SKILL.md` §0; `skill/references/dev-loop.md` §1, §3 | Đạt |
| Q10 | Xuất dạng skill package trong `c:\workspace\brain-hub\`, không tạo vault thật | Cấu trúc repo + `docs/USER-GUIDE.md` §3 | Đạt |
| Q11 | Toàn bộ nội dung viết tiếng Việt (tên file/khóa JSON giữ tiếng Anh) | Toàn bộ `skill/`, `templates/`, `docs/`, `examples/` | Đạt |
| Q12 | 1 phiên = 1 lần bước 9; bảo trì khi `sessions_count - last_cleanup_session >= maintenance_every` (mặc định 5, chỉnh được hoặc gọi thủ công) | `skill/SKILL.md` §1 (bước 0, 9); `skill/references/maintenance.md` §1 | Đạt |
| Q13 | Ranh giới tự quyết vs hỏi user đúng theo bảng phân quyền | `skill/SKILL.md` §5 | Đạt |
| Q14 | Từ điển tag kiểm soát kebab-case tại `## Tags` của `INDEX.md` | `skill/SKILL.md` §3.6, §4; `templates/INDEX.md`; ví dụ | Đạt |
| Q15 | Ví dụ dự án `url-shortener` (Node/TypeScript + SQLite) đầy đủ | `examples/url-shortener/` | Đạt |

## 4. Kết quả kiểm tra tự động (PowerShell)

- **Link chết trong `examples/url-shortener/`:** `0` *(đã sửa dòng mô tả định dạng `[[nguồn]]` → `<nguồn>` trong `MAP.md`)*
- **Độ phủ `INDEX.md` (`wiki/` & `projects/`):** thiếu `0` file
- **Độ phủ `raw/_manifest.md`:** thiếu `0` file
- **Số dòng `examples/url-shortener/INDEX.md`:** `26 / 300`
- **Kiểm tra JSON & `.canvas` (kể cả tham chiếu `file` trong node):** `4/4` hợp lệ, `0` lỗi
- **Kiểm tra từ điển tag ví dụ:** `0` tag sai
- **Kiểm tra `skill/SKILL.md`:** `103` dòng, frontmatter chỉ có `name`, `description`
- **Thư mục `.obsidian` trong workspace:** `0`
- **Wiki note mồ côi (orphan) trong ví dụ:** `0`
